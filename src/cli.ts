#!/usr/bin/env node
import { randomUUID } from 'node:crypto'
import { getState, stateFile, updateState } from '../server/store.ts'
import type { FollowUp } from './domain/types.ts'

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
  streams                                  List scheduled streams and closing summaries
  show <stream-id>                         Show a stream and its follow-ups
  summary <stream-id> <text>               Save the update's closing statement/question

Human follow-through:
  actions                                  List open follow-up actions
  action add --stream ID --title TEXT [--details TEXT --kind task --owner NAME --due DATE]
  action done <follow-up-id>               Mark a follow-up complete
  contact add --stream ID --name NAME [--organisation ORG --email EMAIL --notes TEXT]
  email-draft --stream ID --to EMAIL --subject TEXT --body TEXT
  meeting-suggest --stream ID --title TEXT --time DATETIME [--attendees NAMES --notes TEXT]

Legacy pilot sample:
  signals                                  List the original pilot update sample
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
  } else if (command === 'overview') {
    const state = await getState()
    const pending = state.signals.filter((signal) => signal.status === 'Needs decision').length
    const open = state.followUps.filter((item) => item.status === 'open').length
    console.log(`Organon RCI overview\n${state.streams.length} scheduled streams · ${open} open follow-ups · ${state.contacts.length} contacts · ${state.emailDrafts.length} drafts · ${pending} legacy pilot decisions pending`)
  } else if (command === 'streams') {
    const state = await getState()
    for (const stream of state.streams) console.log(`${stream.id}\t[${stream.taskStatus}/${stream.lastRunStatus}]\t${stream.schedule}\n\t${stream.title}\n\t${stream.latestSummary}`)
  } else if (command === 'show') {
    const id = args[0]
    const state = await getState()
    const stream = state.streams.find((item) => item.id === id)
    if (!stream) throw new Error(`Unknown stream: ${id || '(missing id)'}`)
    console.log(`${stream.title}\n${stream.schedule} · next run ${stream.nextRun}\nSource: ${stream.chatUrl}\n\nClosing statement/question:\n${stream.latestSummary}\n\nCarry-forward question:\n${stream.summaryPrompt}\n\nFollow-ups:`)
    for (const item of state.followUps.filter((followUp) => followUp.streamId === stream.id)) console.log(`  [${item.status}] ${item.id} · ${item.title} (${item.owner || 'unassigned'}; ${item.due || 'no due date'})`)
  } else if (command === 'summary') {
    const id = args[0]
    const summary = args.slice(1).join(' ').trim()
    if (!id || !summary) throw new Error('Usage: summary <stream-id> <closing statement or question>')
    const stream = await updateState((state) => {
      const match = state.streams.find((item) => item.id === id)
      if (!match) throw new Error(`Unknown stream: ${id}`)
      match.latestSummary = summary
      match.lastRunAt = new Date().toISOString()
      match.lastRunStatus = 'success'
      match.taskStatus = 'active'
      return match
    })
    console.log(`Saved closing summary for ${stream.title}`)
  } else if (command === 'actions') {
    const state = await getState()
    for (const item of state.followUps.filter((followUp) => followUp.status === 'open')) console.log(`${item.id}\t[${item.kind}]\t${item.due || 'no due date'}\t${item.title} · ${item.owner || 'unassigned'}\n\tStream: ${item.streamId}${item.details ? `\n\t${item.details}` : ''}`)
  } else if (command === 'action' && args[0] === 'add') {
    const kind = textOption('kind', false) || 'task'
    if (!['task', 'contact', 'email_draft', 'meeting'].includes(kind)) throw new Error('--kind must be task, contact, email_draft or meeting.')
    const item = await updateState((state) => {
      const streamId = textOption('stream', true)
      if (!state.streams.some((stream) => stream.id === streamId)) throw new Error(`Unknown stream: ${streamId}`)
      const followUp: FollowUp = { id: randomUUID(), streamId, title: textOption('title', true), details: textOption('details'), kind: kind as FollowUp['kind'], owner: textOption('owner'), due: textOption('due'), status: 'open', createdAt: new Date().toISOString() }
      state.followUps.unshift(followUp)
      return followUp
    })
    console.log(`Saved follow-up ${item.id}: ${item.title}`)
  } else if (command === 'action' && args[0] === 'done') {
    const id = args[1]
    if (!id) throw new Error('Usage: action done <follow-up-id>')
    const item = await updateState((state) => {
      const match = state.followUps.find((followUp) => followUp.id === id)
      if (!match) throw new Error(`Unknown follow-up: ${id}`)
      match.status = 'done'
      return match
    })
    console.log(`Completed: ${item.title}`)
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
  } else if (command === 'signals') {
    const state = await getState()
    for (const signal of state.signals) console.log(`${signal.id}\t[${signal.pilot}]\t${signal.status}\t${signal.title}\n\t${signal.source} · ${signal.owner}`)
  } else {
    if (command === 'action' || command === 'contact') console.error(usage)
    throw new Error(`Unknown command or incomplete arguments: ${command}`)
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Unexpected CLI error.')
  process.exitCode = 2
}
