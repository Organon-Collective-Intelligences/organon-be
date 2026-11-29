import { createServer } from 'node:http'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { randomUUID } from 'node:crypto'
import { getState, stateFile, updateState } from './store.ts'
import type { ContactRecord, EmailDraft, FollowUp, MeetingSuggestion } from '../src/domain/types.ts'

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
    if (request.method === 'GET' && url.pathname === '/api/health') return json(response, 200, { status: 'ok', store: stateFile })
    if (request.method === 'GET' && url.pathname === '/api/state') return json(response, 200, await getState())

    if (request.method === 'POST' && url.pathname === '/api/stream-summary') {
      const body = await bodyOf(request)
      const streamId = requiredString(body, 'streamId')
      const summary = requiredString(body, 'summary')
      const stream = await updateState((state) => {
        const match = state.streams.find((item) => item.id === streamId)
        if (!match) throw new Error(`Unknown scheduled stream: ${streamId}`)
        match.latestSummary = summary
        match.lastRunAt = new Date().toISOString()
        match.lastRunStatus = 'success'
        match.taskStatus = 'active'
        return match
      })
      return json(response, 200, stream)
    }

    if (request.method === 'POST' && url.pathname === '/api/follow-ups') {
      const body = await bodyOf(request)
      const followUp: FollowUp = {
        id: randomUUID(), streamId: requiredString(body, 'streamId'), title: requiredString(body, 'title'),
        details: typeof body.details === 'string' ? body.details.trim() : '',
        kind: ['task', 'contact', 'email_draft', 'meeting'].includes(String(body.kind)) ? body.kind as FollowUp['kind'] : 'task',
        owner: typeof body.owner === 'string' ? body.owner.trim() : '',
        due: typeof body.due === 'string' ? body.due : '', status: 'open', createdAt: new Date().toISOString(),
        ...(typeof body.contactId === 'string' && body.contactId ? { contactId: body.contactId } : {}),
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
      const status = body.status === 'done' ? 'done' : 'open'
      const followUp = await updateState((state) => {
        const match = state.followUps.find((item) => item.id === followUpMatch[1])
        if (!match) throw new Error('Follow-up not found.')
        match.status = status
        return match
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
