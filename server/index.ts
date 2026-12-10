import { createServer } from 'node:http'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { randomUUID } from 'node:crypto'
import { getState, stateFile, updateState } from './store.ts'
import type { ContactRecord, EmailDraft, FollowUp, MeetingSuggestion } from '../src/domain/types.ts'
import { followUpKinds, followUpStatuses, handoffStages } from '../src/domain/types.ts'
import { isHandoff } from '../src/domain/handoffs.ts'
import { changeFollowUpStatus, importSuggestedActions } from './scheduled-review.ts'
import { codeWorkspace, queueCodeTests, saveCodeFocus, stopCodeProcesses } from './code-workspace.ts'

const port = Number(process.env.ORGANON_BE_API_PORT || 5179)
const json = (response: ServerResponse, status: number, body: unknown) => {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8' })
  response.end(JSON.stringify(body))
}

async function bodyOf(request: IncomingMessage): Promise<Record<string, unknown>> {
  let raw = ''
  for await (const chunk of request) {
    raw += chunk
    if (raw.length > 1_000_000) throw new Error('Request body is too large.')
  }
  return JSON.parse(raw || '{}') as Record<string, unknown>
}

function requiredString(body: Record<string, unknown>, field: string) {
  const value = body[field]
  if (typeof value !== 'string' || !value.trim()) throw new Error(`Please provide ${field}.`)
  return value.trim()
}

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url || '/', `http://${request.headers.host || '127.0.0.1'}`)
    if (url.pathname.startsWith('/api/code/')) {
      const localHost = /^(127\.0\.0\.1|localhost):(5178|5179)$/.test(url.host)
      if (!localHost || (request.method !== 'GET' &&
          (url.port !== '5178' || request.headers.origin !== url.origin ||
           request.headers['sec-fetch-site'] !== 'same-origin' ||
           request.headers['content-type'] !== 'application/json'))) {
        return json(response, 403, { error: 'Open the local Organon-be site to use code controls.' })
      }
      if (request.method === 'GET' && url.pathname === '/api/code/workspace') return json(response, 200, await codeWorkspace())
      if (request.method === 'POST' && url.pathname === '/api/code/run') {
        const body = await bodyOf(request)
        return json(response, 202, await queueCodeTests(body.target, body.message))
      }
      if (request.method === 'POST' && url.pathname === '/api/code/focus') {
        const body = await bodyOf(request)
        if (typeof body.focus !== 'string') throw new Error('Provide a feature summary.')
        await saveCodeFocus(requiredString(body, 'repo'), body.focus.trim())
        return json(response, 200, { saved: true })
      }
    }
    if (request.method === 'GET' && url.pathname === '/api/health') return json(response, 200, { status: 'ok', store: stateFile })
    if (request.method === 'GET' && url.pathname === '/api/state') {
      const { streams, followUps, contacts, emailDrafts, meetingSuggestions } = await getState()
      return json(response, 200, { streams, followUps, contacts, emailDrafts, meetingSuggestions })
    }

    if (request.method === 'POST' && url.pathname === '/api/stream-summary') {
      const body = await bodyOf(request)
      const streamId = requiredString(body, 'streamId')
      const summary = requiredString(body, 'summary')
      const result = await updateState((state) => {
        const match = state.streams.find((item) => item.id === streamId)
        if (!match) throw new Error(`Unknown scheduled stream: ${streamId}`)
        match.latestSummary = summary
        match.lastRunAt = new Date().toISOString()
        match.lastRunStatus = 'success'
        match.taskStatus = 'active'
        const actions = typeof body.numberedActions === 'string' ? body.numberedActions.trim() : ''
        const { found, added } = importSuggestedActions(state, streamId, actions || summary)
        if (actions && !found) throw new Error('Start each suggested action with a number followed by a period, for example 1. Call the care team.')
        return { ...match, added }
      })
      return json(response, 200, result)
    }

    if (request.method === 'POST' && url.pathname === '/api/follow-ups') {
      const body = await bodyOf(request)
      const kind = followUpKinds.find((kind) => kind === body.kind)
      if (!kind && body.kind !== undefined) throw new Error('Choose a valid action type.')
      const followUp: FollowUp = {
        id: randomUUID(), streamId: requiredString(body, 'streamId'), title: requiredString(body, 'title'),
        details: typeof body.details === 'string' ? body.details.trim() : '',
        kind: kind ?? 'task',
        owner: typeof body.owner === 'string' ? body.owner.trim() : '',
        due: typeof body.due === 'string' ? body.due : '', status: 'open', createdAt: new Date().toISOString(),
        ...(typeof body.contactId === 'string' && body.contactId ? { contactId: body.contactId } : {}),
      }
      if (isHandoff(followUp.kind)) {
        followUp.handoff = { destination: requiredString(body, 'destination'), brief: requiredString(body, 'brief') }
      }
      await updateState((state) => {
        if (!state.streams.some((stream) => stream.id === followUp.streamId)) throw new Error('Select a scheduled stream for this action.')
        state.followUps.unshift(followUp)
      })
      return json(response, 201, followUp)
    }

    const followUpMatch = url.pathname.match(/^\/api\/follow-ups\/([^/]+)$/)
    if (request.method === 'PATCH' && followUpMatch) {
      const body = await bodyOf(request)
      const status = followUpStatuses.find((value) => value === body.status)
      if (!status) throw new Error('Choose a valid follow-up status.')
      const followUp = await updateState((state) => changeFollowUpStatus(state, decodeURIComponent(followUpMatch[1]), status))
      return json(response, 200, followUp)
    }

    const handoffMatch = url.pathname.match(/^\/api\/follow-ups\/([^/]+)\/handoff$/)
    if (request.method === 'PATCH' && handoffMatch) {
      const body = await bodyOf(request)
      const stage = handoffStages.find((value) => value === body.stage)
      if (!stage) throw new Error('Choose a valid handoff status.')
      const update = typeof body.update === 'string' ? body.update.trim() : ''
      const id = decodeURIComponent(handoffMatch[1])
      const followUp = await updateState((state) => {
        const item = state.followUps.find((candidate) => candidate.id === id)
        if (!item?.handoff || !isHandoff(item.kind)) throw new Error('Handoff not found.')
        if (item.status !== 'open') throw new Error('Open the handoff before updating its progress.')
        item.handoff = { ...item.handoff, stage, update, updatedAt: new Date().toISOString() }
        return item
      })
      return json(response, 200, followUp)
    }

    if (request.method === 'POST' && url.pathname === '/api/contacts') {
      const body = await bodyOf(request)
      const contact: ContactRecord = {
        id: randomUUID(), name: requiredString(body, 'name'),
        organisation: typeof body.organisation === 'string' ? body.organisation.trim() : '',
        email: typeof body.email === 'string' ? body.email.trim() : '',
        notes: typeof body.notes === 'string' ? body.notes.trim() : '',
        sourceStreamId: typeof body.sourceStreamId === 'string' ? body.sourceStreamId : '',
      }
      await updateState((state) => { state.contacts.unshift(contact) })
      return json(response, 201, contact)
    }

    if (request.method === 'POST' && url.pathname === '/api/email-drafts') {
      const body = await bodyOf(request)
      const draft: EmailDraft = {
        id: randomUUID(), streamId: requiredString(body, 'streamId'), to: typeof body.to === 'string' ? body.to.trim() : '',
        subject: requiredString(body, 'subject'), body: requiredString(body, 'body'), status: 'draft', createdAt: new Date().toISOString(),
        ...(typeof body.contactId === 'string' && body.contactId ? { contactId: body.contactId } : {}),
      }
      await updateState((state) => { state.emailDrafts.unshift(draft) })
      return json(response, 201, draft)
    }

    const emailMatch = url.pathname.match(/^\/api\/email-drafts\/([^/]+)$/)
    if (request.method === 'PATCH' && emailMatch) {
      const { status } = await bodyOf(request)
      if (status !== 'draft' && status !== 'sent') throw new Error('Choose a valid email status.')
      const id = decodeURIComponent(emailMatch[1])
      const draft = await updateState((state) => {
        const item = state.emailDrafts.find((candidate) => candidate.id === id)
        if (!item) throw new Error('Email draft not found.')
        if (item.status !== status) {
          item.status = status
          if (status === 'sent') item.sentAt = new Date().toISOString()
          else delete item.sentAt
        }
        return item
      })
      return json(response, 200, draft)
    }

    if (request.method === 'POST' && url.pathname === '/api/meeting-suggestions') {
      const body = await bodyOf(request)
      const suggestion: MeetingSuggestion = {
        id: randomUUID(), streamId: requiredString(body, 'streamId'), title: requiredString(body, 'title'),
        suggestedTime: requiredString(body, 'suggestedTime'), attendees: typeof body.attendees === 'string' ? body.attendees.trim() : '',
        notes: typeof body.notes === 'string' ? body.notes.trim() : '', status: 'suggested', createdAt: new Date().toISOString(),
      }
      await updateState((state) => { state.meetingSuggestions.unshift(suggestion) })
      return json(response, 201, suggestion)
    }

    return json(response, 404, { error: 'Not found.' })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected server error.'
    json(response, message.startsWith('Unknown') || message.includes('not found') ? 404 : 400, { error: message })
  }
})

server.listen(port, '127.0.0.1', () => {
  console.log(`Organon-be local API listening on http://127.0.0.1:${port}`)
  console.log(`Shared local record store: ${stateFile}`)
})

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    stopCodeProcesses()
    server.close()
  })
}
