#!/usr/bin/env node
import { randomUUID } from 'node:crypto'
import { getState, stateFile, updateState } from '../server/store.ts'
import type { FollowUp } from './domain/types.ts'
import { followUpKinds } from './domain/types.ts'
import { deriveBrief, handoffStageLabels, isHandoff } from './domain/handoffs.ts'
import { changeFollowUpStatus, importSuggestedActions } from '../server/scheduled-review.ts'
import { listRepositories } from '../server/repositories.ts'

const [command = 'help', ...args] = process.argv.slice(2)
const option = (name: string, fallback = '') => {
  const index = args.indexOf(`--${name}`)
  return index < 0 ? fallback : args[index + 1] ?? ''
}
const usage = 'Use --stream <stream-id> to identify the scheduled update.'

function help() {
  console.log(`Organon-be · RCI workspace CLI

Usage: npm run cli -- <command> [options]

Scheduled updates (same records as the website):
  repos                                    List local Git repositories
  streams                                  List scheduled streams and closing summaries
  show <stream-id>                         Show a stream and its follow-ups
  summary <stream-id> <text> [--numbered-actions TEXT]
                                            Save the summary and import numbered suggestions

Human follow-through:
  actions                                  List suggested and open actions
  action add --stream ID --title TEXT [--details TEXT --kind task --owner NAME --due DATE]
    For app_handoff or llm_request, add --destination NAME [--brief TEXT].
    Omitting --brief derives one from the action and scheduled update.
  action <agree|remove|restore|done> <follow-up-id>
  contact add --stream ID --name NAME [--organisation ORG --email EMAIL --notes TEXT]
  email-draft --stream ID --to EMAIL --subject TEXT --body TEXT
  meeting-suggest --stream ID --title TEXT --time DATETIME [--attendees NAMES --notes TEXT]

Workspace:
  overview                                 Show an RCI record count

All data is local in ${stateFile}. Email and meeting commands save drafts/proposals only; they do not send mail or create calendar events.`)
}

function textOption(name: string, required = false) {
  const value = option(name).trim()
  if (required && !value) throw new Error(`Missing --${name}.`)
  return value
}

try {
  if (command === 'help' || command === '--help' || command === '-h') {
    help()
  } else if (command === 'repos') {
    const { root, repositories } = await listRepositories()
    console.log(`${repositories.length} local Git repositories in ${root}`)
    for (const repository of repositories) console.log(`${repository.name}\t${repository.path}`)
  } else if (command === 'overview') {
    const state = await getState()
    const suggested = state.followUps.filter((item) => item.status === 'suggested').length
    const open = state.followUps.filter((item) => item.status === 'open').length
    const sent = state.emailDrafts.filter((email) => email.status === 'sent').length
    console.log(`Organon RCI overview\n${state.streams.length} scheduled streams · ${open} open follow-ups · ${state.contacts.length} contacts · ${state.emailDrafts.length - sent} emails to send · ${sent} sent · ${suggested} suggestions to review`)
  } else if (command === 'streams') {
    const state = await getState()
    for (const stream of state.streams) console.log(`${stream.id}\t[${stream.taskStatus}/${stream.lastRunStatus}]\t${stream.schedule}\n\t${stream.title}\n\t${stream.latestSummary}`)
  } else if (command === 'show') {
    const id = args[0]
    const state = await getState()
    const stream = state.streams.find((item) => item.id === id)
    if (!stream) throw new Error(`Unknown stream: ${id || '(missing id)'}`)
    console.log(`${stream.title}\n${stream.schedule} · next run ${stream.nextRun}\nSource: ${stream.chatUrl}\n\nClosing statement/question:\n${stream.latestSummary}\n\nCarry-forward question:\n${stream.summaryPrompt}\n\nFollow-ups:`)
    for (const item of state.followUps.filter((followUp) => followUp.streamId === stream.id)) {
      console.log(`  [${item.status}] ${item.id} · ${item.title} (${item.owner || 'unassigned'}; ${item.due || 'no due date'})`)
      if (item.handoff) {
        console.log(`\n  ${item.handoff.destination} · ${item.status === 'done' ? 'Done' : handoffStageLabels[item.handoff.stage ?? 'prepared']}\n\n${item.handoff.brief}\n`)
        if (item.handoff.update) console.log(`  Latest update: ${item.handoff.update}`)
      }
    }
    for (const email of state.emailDrafts.filter((item) => item.streamId === stream.id)) {
      console.log(`  [${email.status === 'sent' ? 'sent' : 'to send'}] Email: ${email.subject}`)
    }
  } else if (command === 'summary') {
    const id = args[0]
    const actionArg = args.indexOf('--numbered-actions')
    const summary = args.slice(1, actionArg < 0 ? undefined : actionArg).join(' ').trim()
    if (!id || !summary) throw new Error('Usage: summary <stream-id> <closing statement or question>')
    const { stream, added } = await updateState((state) => {
      const match = state.streams.find((item) => item.id === id)
      if (!match) throw new Error(`Unknown stream: ${id}`)
      match.latestSummary = summary
      match.lastRunAt = new Date().toISOString()
      match.lastRunStatus = 'success'
      match.taskStatus = 'active'
      const actions = actionArg < 0 ? '' : textOption('numbered-actions', true)
      const { found, added } = importSuggestedActions(state, id, actions || summary)
      if (actions && !found) throw new Error('Start each suggested action with a number followed by a period.')
      return { stream: match, added }
    })
    console.log(`Saved closing summary for ${stream.title}. Added ${added} suggested task(s).`)
  } else if (command === 'actions') {
    const state = await getState()
    for (const item of state.followUps.filter((followUp) => followUp.status === 'open' || followUp.status === 'suggested')) {
      console.log(`${item.id}\t[${item.status}/${item.kind}]\t${item.due || 'no due date'}\t${item.title} · ${item.owner || 'unassigned'}\n\tStream: ${item.streamId}${item.details ? `\n\t${item.details}` : ''}`)
      if (item.handoff) console.log(`\t${item.handoff.destination} · ${item.status === 'suggested' ? 'Needs review' : handoffStageLabels[item.handoff.stage ?? 'prepared']}`)
    }
  } else if (command === 'action' && args[0] === 'add') {
    const requestedKind = textOption('kind') || 'task'
    const kind = followUpKinds.find((kind) => kind === requestedKind)
    if (!kind) throw new Error(`--kind must be one of: ${followUpKinds.join(', ')}.`)
    const item = await updateState((state) => {
      const streamId = textOption('stream', true)
      const stream = state.streams.find((stream) => stream.id === streamId)
      if (!stream) throw new Error(`Unknown stream: ${streamId}`)
      const followUp: FollowUp = { id: randomUUID(), streamId, title: textOption('title', true), details: textOption('details'), kind, owner: textOption('owner'), due: textOption('due'), status: 'open', createdAt: new Date().toISOString() }
      if (isHandoff(kind)) {
        followUp.handoff = { destination: textOption('destination', true), brief: textOption('brief') || deriveBrief(stream, followUp) }
      }
      state.followUps.unshift(followUp)
      return followUp
    })
    console.log(`Saved ${item.handoff ? 'handoff draft' : 'follow-up'} ${item.id}: ${item.title}`)
  } else if (command === 'action' && ['agree', 'remove', 'restore', 'done'].includes(args[0])) {
    const [decision, id] = args
    if (!id) throw new Error(`Usage: action ${decision} <follow-up-id>`)
    const item = await updateState((state) => {
      const match = state.followUps.find((followUp) => followUp.id === id)
      if (!match) throw new Error(`Unknown follow-up: ${id}`)
      if (decision === 'restore' && match.status !== 'removed') throw new Error('That follow-up is already visible.')
      const status = decision === 'restore' ? match.removedFrom ?? 'suggested'
        : decision === 'agree' ? 'open' : decision === 'remove' ? 'removed' : 'done'
      return changeFollowUpStatus(state, id, status)
    })
    console.log(`[${item.status}] ${item.title}`)
  } else if (command === 'contacts') {
    const state = await getState()
    for (const contact of state.contacts) console.log(`${contact.id}\t${contact.name}\t${contact.organisation || 'organisation unverified'}\t${contact.email || 'email unverified'}\n\t${contact.notes}`)
  } else if (command === 'contact' && args[0] === 'add') {
    const contact = await updateState((state) => {
      const streamId = textOption('stream', true)
      if (!state.streams.some((stream) => stream.id === streamId)) throw new Error(`Unknown stream: ${streamId}`)
      const item = { id: randomUUID(), sourceStreamId: streamId, name: textOption('name', true), organisation: textOption('organisation'), email: textOption('email'), notes: textOption('notes') }
      state.contacts.unshift(item)
      return item
    })
    console.log(`Saved contact ${contact.name} (${contact.id})`)
  } else if (command === 'email-draft') {
    const draft = await updateState((state) => {
      const streamId = textOption('stream', true)
      if (!state.streams.some((stream) => stream.id === streamId)) throw new Error(`Unknown stream: ${streamId}`)
      const item = { id: randomUUID(), streamId, to: textOption('to'), subject: textOption('subject', true), body: textOption('body', true), status: 'draft' as const, createdAt: new Date().toISOString() }
      state.emailDrafts.unshift(item)
      return item
    })
    console.log(`Saved email draft ${draft.id}; it has not been sent.`)
  } else if (command === 'meeting-suggest') {
    const meeting = await updateState((state) => {
      const streamId = textOption('stream', true)
      if (!state.streams.some((stream) => stream.id === streamId)) throw new Error(`Unknown stream: ${streamId}`)
      const item = { id: randomUUID(), streamId, title: textOption('title', true), suggestedTime: textOption('time', true), attendees: textOption('attendees'), notes: textOption('notes'), status: 'suggested' as const, createdAt: new Date().toISOString() }
      state.meetingSuggestions.unshift(item)
      return item
    })
    console.log(`Saved meeting suggestion ${meeting.id}; no calendar event was created.`)
  } else {
    if (command === 'action' || command === 'contact') console.error(usage)
    throw new Error(`Unknown command or incomplete arguments: ${command}`)
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Unexpected CLI error.')
  process.exitCode = 2
}
