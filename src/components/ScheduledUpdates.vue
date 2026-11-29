<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Activity, ArrowRight, CalendarDays, Check, CheckCircle2, CircleAlert, Clipboard, ExternalLink, FileText, Mail, Plus, RefreshCw, UserRound, UsersRound, X } from '@lucide/vue'
import type { EmailDraft, FollowUp, OrganonState, ScheduleStream } from '../domain/types'

type FormMode = 'summary' | 'follow-up' | 'contact' | 'email' | 'meeting' | null

const state = ref<OrganonState | null>(null)
const loading = ref(true)
const error = ref('')
const selected = ref<ScheduleStream | null>(null)
const mode = ref<FormMode>(null)
const savedMessage = ref('')
const saving = ref(false)
const form = ref({ title: '', details: '', kind: 'task' as FollowUp['kind'], owner: '', due: '', name: '', organisation: '', email: '', notes: '', to: '', subject: '', body: '', suggestedTime: '', attendees: '', contactId: '' })

const streams = computed(() => state.value?.streams ?? [])
const contacts = computed(() => state.value?.contacts ?? [])
const contactsForSelectedStream = computed(() => contacts.value.filter((contact) => contact.sourceStreamId === selected.value?.id))
const drafts = computed(() => state.value?.emailDrafts ?? [])
const meetings = computed(() => state.value?.meetingSuggestions ?? [])
const followUpsFor = (streamId: string) => (state.value?.followUps ?? []).filter((item) => item.streamId === streamId)

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, headers: { 'content-type': 'application/json', ...init?.headers } })
  const payload = await response.json() as T & { error?: string }
  if (!response.ok) throw new Error(payload.error || `Request failed (${response.status})`)
  return payload
}
async function load() {
  loading.value = true
  error.value = ''
  try { state.value = await request<OrganonState>('/api/state') }
  catch (cause) { error.value = cause instanceof Error ? cause.message : 'Could not load scheduled records.' }
  finally { loading.value = false }
}
function start(modeValue: Exclude<FormMode, null>, stream: ScheduleStream) {
  selected.value = stream
  mode.value = modeValue
  form.value = { title: '', details: '', kind: 'task', owner: '', due: '', name: '', organisation: '', email: '', notes: '', to: '', subject: '', body: '', suggestedTime: '', attendees: '', contactId: '' }
  if (modeValue === 'summary') form.value.details = stream.latestSummary
  if (modeValue === 'email') {
    form.value.subject = `Follow-up: ${stream.title}`
    form.value.body = `Hello,\n\nI’m following up on this week’s update: ${stream.latestSummary}\n\nWould you be available to discuss a next step?\n\nBest,\n`
    const contact = contacts.value.find((item) => item.sourceStreamId === stream.id)
    if (contact) {
      form.value.contactId = contact.id
      form.value.to = contact.email
      form.value.body = `Hello ${contact.name.split(' ')[0]},\n\nI’m following up on this week’s update: ${stream.latestSummary}\n\nWould you be available to discuss a next step?\n\nBest,\n`
    }
  }
}
function close() { mode.value = null; selected.value = null }
function selectDraftContact(contactId: string) {
  const contact = contacts.value.find((item) => item.id === contactId)
  if (!contact) return
  form.value.to = contact.email
  form.value.body = `Hello ${contact.name.split(' ')[0]},\n\nI’m following up on this week’s update: ${selected.value?.latestSummary ?? ''}\n\nWould you be available to discuss a next step?\n\nBest,\n`
}
function success(message: string) { savedMessage.value = message; setTimeout(() => { savedMessage.value = '' }, 3000) }
async function saveForm() {
  if (!selected.value || saving.value) return
  saving.value = true
  try {
    if (mode.value === 'summary') {
      await request('/api/stream-summary', { method: 'POST', body: JSON.stringify({ streamId: selected.value.id, summary: form.value.details }) })
      success('Latest summary saved to the shared Organon-be store.')
    } else if (mode.value === 'follow-up') {
      await request('/api/follow-ups', { method: 'POST', body: JSON.stringify({ streamId: selected.value.id, title: form.value.title, details: form.value.details, kind: form.value.kind, owner: form.value.owner, due: form.value.due }) })
      success('Follow-up saved.')
    } else if (mode.value === 'contact') {
      await request('/api/contacts', { method: 'POST', body: JSON.stringify({ sourceStreamId: selected.value.id, name: form.value.name, organisation: form.value.organisation, email: form.value.email, notes: form.value.notes }) })
      success('Contact saved.')
    } else if (mode.value === 'email') {
      await request('/api/email-drafts', { method: 'POST', body: JSON.stringify({ streamId: selected.value.id, contactId: form.value.contactId || undefined, to: form.value.to, subject: form.value.subject, body: form.value.body }) })
      success('Email draft saved. It has not been sent.')
    } else if (mode.value === 'meeting') {
      await request('/api/meeting-suggestions', { method: 'POST', body: JSON.stringify({ streamId: selected.value.id, title: form.value.title, suggestedTime: form.value.suggestedTime, attendees: form.value.attendees, notes: form.value.details }) })
      success('Meeting suggestion saved. No calendar event was created.')
    }
    close()
    await load()
  } catch (cause) { error.value = cause instanceof Error ? cause.message : 'Could not save this item.' }
  finally { saving.value = false }
}
async function toggle(followUp: FollowUp) {
  try {
    await request(`/api/follow-ups/${encodeURIComponent(followUp.id)}`, { method: 'PATCH', body: JSON.stringify({ status: followUp.status === 'done' ? 'open' : 'done' }) })
    await load()
  } catch (cause) { error.value = cause instanceof Error ? cause.message : 'Could not update the follow-up.' }
}
async function copyDraft(draft: EmailDraft) {
  try { await navigator.clipboard.writeText(`To: ${draft.to}\nSubject: ${draft.subject}\n\n${draft.body}`); success('Draft copied to clipboard.') }
  catch { error.value = 'Clipboard access is unavailable. Open the draft and copy its text.' }
}
function nextRunText(stream: ScheduleStream) {
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: stream.timezone }).format(new Date(stream.nextRun))
}
function sourceLabel(status: ScheduleStream['lastRunStatus']) { return status === 'error' ? 'Latest run failed' : status === 'not_run' ? 'First review upcoming' : 'Latest summary imported' }
onMounted(load)
</script>

<template>
  <div class="page-content schedule-page">
    <div class="page-intro schedule-intro">
      <div><div class="eyebrow">CHATGPT SCHEDULED STREAMS · HUMAN-LED RCI</div><h1>Weekly updates into action</h1><p>Each scheduled chat brings a finding. Keep its closing point, decide what matters, and make any follow-up visible.</p></div>
      <button class="button-secondary" @click="load"><RefreshCw :size="15" /> Refresh records</button>
    </div>
    <div class="schedule-boundary"><Activity :size="17" /><span><b>Connected to the local Organon-be record store.</b> ChatGPT’s schedule remains separate; use the source link to read a run and update its closing summary here. Email items are saved drafts and meeting items are suggestions—nothing is sent or added to Google Calendar.</span></div>
    <div v-if="error" class="schedule-error"><CircleAlert :size="17" /><span>{{ error }}</span><button @click="load">Try again</button></div>
    <div v-if="loading" class="empty-state"><span><RefreshCw /></span><b>Loading scheduled updates</b><p>Connecting to the shared local records.</p></div>

    <template v-else-if="state">
      <div class="schedule-summary-line"><b>{{ streams.length }} scheduled streams</b><span>{{ state.followUps.filter(item => item.status === 'open').length }} open follow-ups</span><span>{{ contacts.length }} contacts tracked</span></div>
      <section v-for="stream in streams" :key="stream.id" class="schedule-stream-card">
        <div class="schedule-stream-head">
          <div><div class="schedule-kicker">{{ stream.pilot === 'organages' ? 'ORGANAGES' : stream.pilot === 'platform' ? 'ORGANON PLATFORM' : 'COMMUNITY REVIEW' }}</div><h2>{{ stream.title }}</h2><div class="schedule-time"><CalendarDays :size="14" /> {{ stream.schedule }} <span>·</span> Next: {{ nextRunText(stream) }}</div></div>
          <span class="schedule-status" :class="`schedule-status-${stream.taskStatus}`"><i />{{ stream.taskStatus === 'error' ? 'Needs attention' : stream.taskStatus === 'upcoming' ? 'Upcoming' : 'Scheduled' }}</span>
        </div>
        <div class="schedule-summary-box" :class="{ 'summary-failed': stream.lastRunStatus === 'error' }">
          <div class="summary-label"><CircleAlert v-if="stream.lastRunStatus === 'error'" :size="14" /><FileText v-else :size="14" />{{ sourceLabel(stream.lastRunStatus) }}</div>
          <p>{{ stream.latestSummary }}</p>
          <div class="summary-question"><b>Question to carry forward</b><span>{{ stream.summaryPrompt }}</span></div>
          <div class="summary-actions"><a class="text-link" :href="stream.chatUrl" target="_blank" rel="noreferrer">Open source chat <ExternalLink :size="14" /></a><button class="text-link" @click="start('summary', stream)">Update closing summary <ArrowRight :size="14" /></button></div>
        </div>
        <div class="schedule-followup-area">
          <div class="followup-heading"><div><h3>Human follow-through</h3><span>Assign an owner and due date as you confirm each next step.</span></div><div class="followup-buttons"><button @click="start('follow-up', stream)"><Plus :size="14" /> Add action</button><button @click="start('contact', stream)"><UserRound :size="14" /> Add contact</button><button @click="start('email', stream)"><Mail :size="14" /> Draft email</button><button @click="start('meeting', stream)"><CalendarDays :size="14" /> Suggest meeting</button></div></div>
          <div v-if="followUpsFor(stream.id).length" class="schedule-followups">
            <div v-for="item in followUpsFor(stream.id)" :key="item.id" class="schedule-followup" :class="{ completed: item.status === 'done' }"><button class="task-check" :class="{ checked: item.status === 'done' }" :aria-label="item.status === 'done' ? 'Reopen follow-up' : 'Mark follow-up complete'" @click="toggle(item)">{{ item.status === 'done' ? '✓' : '' }}</button><div class="followup-main"><b>{{ item.title }}</b><span>{{ item.details || 'No extra notes.' }}</span></div><div class="followup-meta"><small>{{ item.kind.replace('_', ' ') }}</small><span>{{ item.owner || 'Unassigned' }} · {{ item.due || 'No due date' }}</span></div></div>
          </div>
          <div v-else class="schedule-no-actions">No follow-ups yet. Add one when the group agrees on a next step.</div>
        </div>
      </section>

      <div class="schedule-bottom-grid">
        <section class="panel schedule-resource-panel"><div class="panel-heading"><div><span class="section-kicker">PEOPLE TO CONTACT</span><h2>Contact list</h2></div><UsersRound :size="18" /></div><div v-for="contact in contacts" :key="contact.id" class="schedule-contact"><span class="contact-avatar">{{ contact.name.split(' ').map(part => part[0]).join('') }}</span><div><b>{{ contact.name }}</b><span>{{ contact.organisation || 'Organisation not added' }} · {{ contact.email || 'Email needs verification' }}</span><small>{{ contact.notes }}</small></div></div><div v-if="!contacts.length" class="schedule-no-actions">No contacts saved.</div></section>
        <section class="panel schedule-resource-panel"><div class="panel-heading"><div><span class="section-kicker">PREPARED, NOT SENT</span><h2>Email drafts</h2></div><Mail :size="18" /></div><div v-for="draft in drafts" :key="draft.id" class="schedule-resource-row"><div><b>{{ draft.subject }}</b><span>{{ draft.to || 'Recipient to be added' }} · {{ streams.find(stream => stream.id === draft.streamId)?.title }}</span></div><button class="button-secondary small" @click="copyDraft(draft)"><Clipboard :size="13" /> Copy</button></div><div v-if="!drafts.length" class="schedule-no-actions">No drafts prepared.</div></section>
        <section class="panel schedule-resource-panel"><div class="panel-heading"><div><span class="section-kicker">PROPOSED TIMES</span><h2>Meeting suggestions</h2></div><CalendarDays :size="18" /></div><div v-for="meeting in meetings" :key="meeting.id" class="schedule-resource-row"><div><b>{{ meeting.title }}</b><span>{{ meeting.suggestedTime }} · {{ meeting.attendees || 'Attendees to agree' }}</span></div><small>Suggestion</small></div><div v-if="!meetings.length" class="schedule-no-actions">No meeting times suggested.</div></section>
      </div>
    </template>
    <div v-if="savedMessage" class="toast"><CheckCircle2 :size="17" />{{ savedMessage }}</div>

    <div v-if="mode && selected" class="modal-backdrop" @mousedown.self="close"><section class="modal-card modal-wide schedule-modal" role="dialog" aria-modal="true" :aria-labelledby="`schedule-modal-${mode}`"><button class="modal-close" aria-label="Close dialog" @click="close"><X :size="18" /></button>
      <div class="eyebrow">{{ selected.title.toUpperCase() }}</div>
      <template v-if="mode === 'summary'"><h2 :id="`schedule-modal-${mode}`">Update the closing summary</h2><p class="modal-subtitle">Copy the final statement or question from the latest scheduled update. Saving records it for both the website and CLI.</p><label class="field-label" for="summary-text">End-of-update statement or question</label><textarea id="summary-text" v-model="form.details" rows="5" /></template>
      <template v-else-if="mode === 'follow-up'"><h2 :id="`schedule-modal-${mode}`">Add a follow-up action</h2><p class="modal-subtitle">Capture a concrete next step from this update.</p><label class="field-label" for="followup-title">Action</label><input id="followup-title" v-model="form.title" placeholder="What needs to happen?" /><label class="field-label" for="followup-details">Context</label><textarea id="followup-details" v-model="form.details" rows="3" placeholder="What did the group agree, and what should be checked?" /><div class="field-row"><div><label class="field-label" for="followup-kind">Action type</label><select id="followup-kind" v-model="form.kind"><option value="task">Task</option><option value="contact">Contact someone</option><option value="email_draft">Prepare email draft</option><option value="meeting">Suggest a meeting</option></select></div><div><label class="field-label" for="followup-due">Review by</label><input id="followup-due" v-model="form.due" type="date" /></div></div><label class="field-label" for="followup-owner">Owner</label><input id="followup-owner" v-model="form.owner" placeholder="Person responsible" /></template>
      <template v-else-if="mode === 'contact'"><h2 :id="`schedule-modal-${mode}`">Add a contact</h2><p class="modal-subtitle">Store only the details you have verified. This does not send anything.</p><label class="field-label" for="contact-name">Person’s name</label><input id="contact-name" v-model="form.name" placeholder="Full name" /><div class="field-row"><div><label class="field-label" for="contact-org">Organisation</label><input id="contact-org" v-model="form.organisation" placeholder="Organisation" /></div><div><label class="field-label" for="contact-email">Email (optional)</label><input id="contact-email" v-model="form.email" type="email" placeholder="name@example.org" /></div></div><label class="field-label" for="contact-notes">Notes</label><textarea id="contact-notes" v-model="form.notes" rows="3" /></template>
      <template v-else-if="mode === 'email'"><h2 :id="`schedule-modal-${mode}`">Prepare an email draft</h2><p class="modal-subtitle">This saves a draft in Organon-be only. It will not send or create a Gmail draft.</p><label v-if="contactsForSelectedStream.length" class="field-label" for="email-contact">Contact from this stream (optional)</label><select v-if="contactsForSelectedStream.length" id="email-contact" v-model="form.contactId" @change="selectDraftContact(form.contactId)"><option value="">Choose a contact</option><option v-for="contact in contactsForSelectedStream" :key="contact.id" :value="contact.id">{{ contact.name }}{{ contact.email ? ` · ${contact.email}` : ' · email unverified' }}</option></select><label class="field-label" for="email-to">To (optional until verified)</label><input id="email-to" v-model="form.to" type="email" placeholder="Verified email address" /><label class="field-label" for="email-subject">Subject</label><input id="email-subject" v-model="form.subject" /><label class="field-label" for="email-body">Message</label><textarea id="email-body" v-model="form.body" rows="7" /></template>
      <template v-else><h2 :id="`schedule-modal-${mode}`">Suggest a time to talk</h2><p class="modal-subtitle">Save a proposed time for the group to review. This does not create a calendar event or invite anyone.</p><label class="field-label" for="meeting-title">Meeting purpose</label><input id="meeting-title" v-model="form.title" placeholder="What should we talk about?" /><label class="field-label" for="meeting-time">Suggested date and time</label><input id="meeting-time" v-model="form.suggestedTime" type="datetime-local" /><label class="field-label" for="meeting-attendees">People to invite</label><input id="meeting-attendees" v-model="form.attendees" placeholder="Names, separated by commas" /><label class="field-label" for="meeting-notes">Notes</label><textarea id="meeting-notes" v-model="form.details" rows="3" /></template>
      <div class="modal-actions"><button class="button-secondary" @click="close">Cancel</button><button class="button-primary" :disabled="saving || ((mode === 'summary' || mode === 'follow-up') && !form.details.trim() && mode === 'summary') || (['follow-up','email','meeting'].includes(mode) && !form.title.trim() && mode !== 'email') || (mode === 'contact' && !form.name.trim()) || (mode === 'email' && (!form.subject.trim() || !form.body.trim()))" @click="saveForm">{{ saving ? 'Saving…' : mode === 'summary' ? 'Save summary' : mode === 'follow-up' ? 'Save action' : mode === 'contact' ? 'Save contact' : mode === 'email' ? 'Save draft' : 'Save suggestion' }} <Check :size="15" /></button></div>
    </section></div>
  </div>
</template>
