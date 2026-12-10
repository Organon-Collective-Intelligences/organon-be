<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ArrowRight, CalendarDays, Check, CheckCircle2, CircleAlert, Clipboard, ExternalLink, FileText, Mail, Plus, RefreshCw, UserRound, UsersRound, X } from '@lucide/vue'
import type { EmailDraft, FollowUp, FollowUpStatus, HandoffStage, OrganonState, ScheduleStream } from '../domain/types'
import { deriveBrief, handoffStageLabels, isHandoff } from '../domain/handoffs'
import ActionDashboard from './ActionDashboard.vue'

const props = defineProps<{ heading: string; streamIds?: readonly string[]; learning?: boolean; display?: 'reviews' | 'dashboard' | 'combined' }>()

type FormMode = 'summary' | 'follow-up' | 'contact' | 'email' | 'meeting' | null

const state = ref<OrganonState | null>(null)
const loading = ref(true)
const error = ref('')
const selected = ref<ScheduleStream | null>(null)
const mode = ref<FormMode>(null)
const savedMessage = ref('')
const saving = ref(false)
const numberedActions = ref('')
const changingRecord = ref('')
const actionView = ref<'reviews' | 'tasks' | 'email' | 'apps' | 'agents'>('reviews')
watch(() => props.display, () => { actionView.value = 'reviews' })
function emptyForm() {
  return { title: '', details: '', kind: 'task' as FollowUp['kind'], owner: '', due: '', name: '', organisation: '', email: '', notes: '', to: '', subject: '', body: '', suggestedTime: '', attendees: '', contactId: '', destination: '', brief: null as string | null }
}
const form = ref(emptyForm())
const appLinks = new Map([
  ['Care Studio', 'http://127.0.0.1:4171/'],
  ['Work Bench', 'http://127.0.0.1:4172/'],
  ['Soil Garden', 'http://127.0.0.1:4173/'],
  ['SalutogenicGrow', 'http://127.0.0.1:4174/'],
])
const brief = computed({
  get: () => form.value.brief ?? (selected.value && form.value.title.trim() ? deriveBrief(selected.value, form.value) : ''),
  set: (value: string) => { form.value.brief = value },
})
const canSave = computed(() => {
  const fields = form.value
  switch (mode.value) {
    case 'summary': return !!fields.details.trim()
    case 'follow-up': return !!fields.title.trim() && (!isHandoff(fields.kind) || !!(fields.destination.trim() && brief.value.trim()))
    case 'contact': return !!fields.name.trim()
    case 'email': return !!(fields.subject.trim() && fields.body.trim())
    case 'meeting': return !!(fields.title.trim() && fields.suggestedTime)
    default: return false
  }
})

const streams = computed(() => (state.value?.streams ?? []).filter(
  (stream) => !props.streamIds || props.streamIds.includes(stream.id),
))
const visibleStreamIds = computed(() => new Set(streams.value.map((stream) => stream.id)))
const contacts = computed(() => (state.value?.contacts ?? []).filter(
  (contact) => visibleStreamIds.value.has(contact.sourceStreamId),
))
const contactsForSelectedStream = computed(() => contacts.value.filter((contact) => contact.sourceStreamId === selected.value?.id))
const drafts = computed(() => (state.value?.emailDrafts ?? []).filter(
  (draft) => visibleStreamIds.value.has(draft.streamId),
))
const meetings = computed(() => (state.value?.meetingSuggestions ?? []).filter(
  (meeting) => visibleStreamIds.value.has(meeting.streamId),
))
const followUps = computed(() => (state.value?.followUps ?? []).filter(
  (item) => visibleStreamIds.value.has(item.streamId),
))
const followUpsFor = (streamId: string, removed = false) => followUps.value.filter(
  (item) => item.streamId === streamId && (item.status === 'removed') === removed,
)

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
  error.value = ''
  selected.value = stream
  mode.value = modeValue
  form.value = emptyForm()
  numberedActions.value = ''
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
  if (!selected.value || saving.value || !canSave.value) return
  saving.value = true
  error.value = ''
  try {
    if (mode.value === 'summary') {
      const { added } = await request<{ added: number }>('/api/stream-summary', { method: 'POST', body: JSON.stringify({ streamId: selected.value.id, summary: form.value.details, numberedActions: numberedActions.value }) })
      success(added ? `Summary saved with ${added} suggested task${added === 1 ? '' : 's'}.` : 'Latest summary saved.')
    } else if (mode.value === 'follow-up') {
      const { title, details, kind, owner, due, destination } = form.value
      const handoff = isHandoff(kind) ? { destination, brief: brief.value } : {}
      await request('/api/follow-ups', { method: 'POST', body: JSON.stringify({ streamId: selected.value.id, title, details, kind, owner, due, ...handoff }) })
      success(isHandoff(kind) ? 'Handoff draft saved.' : 'Follow-up saved.')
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
async function updateFollowUp(followUp: FollowUp, status: FollowUpStatus) {
  await changeRecord(followUp.id, async () => {
    const updated = await request<FollowUp>(`/api/follow-ups/${encodeURIComponent(followUp.id)}`, { method: 'PATCH', body: JSON.stringify({ status }) })
    replaceFollowUp(updated)
  })
}
function replaceFollowUp(updated: FollowUp) {
  if (state.value) state.value.followUps = state.value.followUps.map((item) => item.id === updated.id ? updated : item)
}
async function changeRecord(id: string, update: () => Promise<void>) {
  if (changingRecord.value) return
  changingRecord.value = id
  error.value = ''
  try {
    await update()
  } catch (cause) { error.value = cause instanceof Error ? cause.message : 'Could not save the update.' }
  finally { changingRecord.value = '' }
}
async function updateEmail(draft: EmailDraft, status: EmailDraft['status']) {
  await changeRecord(draft.id, async () => {
    const updated = await request<EmailDraft>(`/api/email-drafts/${encodeURIComponent(draft.id)}`, { method: 'PATCH', body: JSON.stringify({ status }) })
    if (state.value) state.value.emailDrafts = state.value.emailDrafts.map((item) => item.id === updated.id ? updated : item)
    success(status === 'sent' ? 'Email marked sent.' : 'Email moved back to To send.')
  })
}
async function updateHandoff(item: FollowUp, stage: HandoffStage, update: string) {
  await changeRecord(item.id, async () => {
    const updated = await request<FollowUp>(`/api/follow-ups/${encodeURIComponent(item.id)}/handoff`, { method: 'PATCH', body: JSON.stringify({ stage, update }) })
    replaceFollowUp(updated)
    success('Handoff progress saved.')
  })
}
async function copyDraft(draft: EmailDraft) {
  try { await navigator.clipboard.writeText(`To: ${draft.to}\nSubject: ${draft.subject}\n\n${draft.body}`); success('Draft copied to clipboard.') }
  catch { error.value = 'Clipboard access is unavailable. Open the draft and copy its text.' }
}
async function copyBrief(text: string) {
  try { await navigator.clipboard.writeText(text); success('Brief copied.') }
  catch { error.value = 'Clipboard unavailable. Select and copy the brief text.' }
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
      <div><h1>{{ heading }}</h1><p v-if="!learning && display !== 'dashboard'">Review the closing summaries from scheduled chats and decide which actions to take.</p></div>
      <button class="button-secondary" @click="load"><RefreshCw :size="15" /> Refresh records</button>
    </div>
    <div v-if="error" class="schedule-error"><CircleAlert :size="17" /><span>{{ error }}</span><button @click="load">Try again</button></div>
    <div v-if="loading" class="empty-state"><span><RefreshCw /></span><b>Loading scheduled updates</b><p>Connecting to the shared local records.</p></div>

    <template v-else-if="state">
      <ActionDashboard v-if="display !== 'reviews'" v-model="actionView" :streams="streams" :follow-ups="followUps" :emails="drafts"
        :dashboard-only="display === 'dashboard'"
        :busy="changingRecord" @follow-up="updateFollowUp" @email="updateEmail" @handoff="updateHandoff"
        @copy-email="copyDraft" @copy-brief="copyBrief" />
      <template v-if="display !== 'dashboard' && actionView === 'reviews'">
      <div class="schedule-summary-line"><b>{{ streams.length }} scheduled streams</b><span>{{ followUps.filter(item => item.status === 'suggested').length }} to review</span><span>{{ followUps.filter(item => item.status === 'open').length }} open follow-ups</span><span>{{ contacts.length }} contacts tracked</span></div>
      <p v-if="!streams.length">{{ learning ? 'No agent learning records yet.' : 'No scheduled chats for this topic yet.' }}</p>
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
          <div class="followup-heading"><div><h3>Human follow-through</h3><span>Agree to a suggested task, remove it, or add your own.</span></div><div class="followup-buttons"><button @click="start('follow-up', stream)"><Plus :size="14" /> Add action</button><button @click="start('contact', stream)"><UserRound :size="14" /> Add contact</button><button @click="start('email', stream)"><Mail :size="14" /> Draft email</button><button @click="start('meeting', stream)"><CalendarDays :size="14" /> Suggest meeting</button></div></div>
          <div v-if="followUpsFor(stream.id).length" class="schedule-followups">
            <div v-for="(item, index) in followUpsFor(stream.id)" :key="item.id" class="schedule-followup" :class="{ completed: item.status === 'done' }">
              <div class="followup-main"><b>{{ item.sourceNumber ?? index + 1 }}. {{ item.title }}</b><span v-if="item.details">{{ item.details }}</span>
                <details v-if="item.handoff && item.status !== 'suggested'">
                  <summary>{{ item.handoff.destination }} · {{ item.status === 'done' ? 'Done' : handoffStageLabels[item.handoff.stage ?? 'prepared'] }}</summary>
                  <p v-if="item.handoff.update" class="handoff-brief">{{ item.handoff.update }}</p>
                  <p class="handoff-brief">{{ item.handoff.brief }}</p>
                  <button class="text-link" type="button" @click="copyBrief(item.handoff.brief)"><Clipboard :size="14" /> Copy brief</button>
                  <a v-if="item.kind === 'app_handoff' && appLinks.has(item.handoff.destination)" class="text-link handoff-open" :href="appLinks.get(item.handoff.destination)" target="_blank" rel="noopener noreferrer">Open app <ExternalLink :size="14" /></a>
                </details>
              </div><div class="followup-meta"><small>{{ item.kind === 'app_handoff' ? 'App handoff' : item.kind === 'llm_request' ? 'LLM request' : item.kind.replace('_', ' ') }}</small><span>{{ item.owner || 'Unassigned' }} · {{ item.due || 'No due date' }}</span></div>
              <div class="followup-buttons">
                <button v-if="item.status === 'suggested'" type="button" :disabled="!!changingRecord" @click="updateFollowUp(item, 'open')">Agree</button>
                <button v-else type="button" :disabled="!!changingRecord" @click="updateFollowUp(item, item.status === 'done' ? 'open' : 'done')">{{ item.status === 'done' ? 'Reopen' : 'Complete' }}</button>
                <button type="button" :disabled="!!changingRecord" @click="updateFollowUp(item, 'removed')">Remove</button>
              </div>
            </div>
          </div>
          <div v-else class="schedule-no-actions">No follow-ups yet. Import suggestions or add an action.</div>
          <details v-if="followUpsFor(stream.id, true).length" class="schedule-no-actions">
            <summary>Removed ({{ followUpsFor(stream.id, true).length }})</summary>
            <div v-for="item in followUpsFor(stream.id, true)" :key="item.id" class="schedule-followup">
              <span class="followup-main">{{ item.title }}</span>
              <button class="text-link" type="button" :disabled="!!changingRecord" @click="updateFollowUp(item, item.removedFrom ?? 'suggested')">Restore</button>
            </div>
          </details>
        </div>
      </section>

      <div v-if="contacts.length || drafts.length || meetings.length" class="schedule-bottom-grid">
        <section v-if="contacts.length" class="panel schedule-resource-panel"><div class="panel-heading"><div><span class="section-kicker">PEOPLE TO CONTACT</span><h2>Contact list</h2></div><UsersRound :size="18" /></div><div v-for="contact in contacts" :key="contact.id" class="schedule-contact"><span class="contact-avatar">{{ contact.name.split(' ').map(part => part[0]).join('') }}</span><div><b>{{ contact.name }}</b><span>{{ contact.organisation || 'Organisation not added' }} · {{ contact.email || 'Email needs verification' }}</span><small>{{ contact.notes }}</small></div></div></section>
        <section v-if="drafts.length" class="panel schedule-resource-panel">
          <div class="panel-heading"><h2>Email</h2><Mail :size="18" /></div>
          <button v-if="display !== 'reviews'" class="text-link" type="button" @click="actionView = 'email'">View email to send and sent <ArrowRight :size="14" /></button>
          <p v-else>View drafts and sent email in the Action dashboard.</p>
        </section>
        <section v-if="meetings.length" class="panel schedule-resource-panel"><div class="panel-heading"><div><span class="section-kicker">PROPOSED TIMES</span><h2>Meeting suggestions</h2></div><CalendarDays :size="18" /></div><div v-for="meeting in meetings" :key="meeting.id" class="schedule-resource-row"><div><b>{{ meeting.title }}</b><span>{{ meeting.suggestedTime }} · {{ meeting.attendees || 'Attendees to agree' }}</span></div><small>Suggestion</small></div></section>
      </div>
      </template>
    </template>
    <div v-if="savedMessage" class="toast"><CheckCircle2 :size="17" />{{ savedMessage }}</div>

    <div v-if="mode && selected" class="modal-backdrop" @mousedown.self="close"><section class="modal-card modal-wide schedule-modal" role="dialog" aria-modal="true" :aria-labelledby="`schedule-modal-${mode}`"><button class="modal-close" aria-label="Close dialog" @click="close"><X :size="18" /></button>
      <div class="eyebrow">{{ selected.title.toUpperCase() }}</div>
      <template v-if="mode === 'summary'"><h2 :id="`schedule-modal-${mode}`">Update the closing summary</h2><p class="modal-subtitle">Copy the final statement or question from the latest scheduled update. Saving records it for both the website and CLI.</p><label class="field-label" for="summary-text">End-of-update statement or question</label><textarea id="summary-text" v-model="form.details" rows="5" />
        <label class="field-label" for="numbered-actions">Numbered next actions (optional)</label>
        <textarea id="numbered-actions" v-model="numberedActions" rows="5" placeholder="1. Contact the care learning team&#10;2. Prepare a pilot outline" />
        <p v-if="error" role="alert" class="schedule-error">{{ error }}</p>
      </template>
      <template v-else-if="mode === 'follow-up'"><h2 :id="`schedule-modal-${mode}`">Add a follow-up action</h2><p class="modal-subtitle">Capture a concrete next step from this update.</p><label class="field-label" for="followup-title">Action</label><input id="followup-title" v-model="form.title" placeholder="What needs to happen?" /><label class="field-label" for="followup-details">Context</label><textarea id="followup-details" v-model="form.details" rows="3" placeholder="What did the group agree, and what should be checked?" /><div class="field-row"><div><label class="field-label" for="followup-kind">Action type</label><select id="followup-kind" v-model="form.kind"><option value="task">Task</option><option value="contact">Contact someone</option><option value="email_draft">Prepare email draft</option><option value="meeting">Suggest a meeting</option><option value="app_handoff">Hand off to an Organon app</option><option value="llm_request">Ask another LLM</option></select></div><div><label class="field-label" for="followup-due">Review by</label><input id="followup-due" v-model="form.due" type="date" /></div></div><label class="field-label" for="followup-owner">Owner</label><input id="followup-owner" v-model="form.owner" placeholder="Person responsible" />
        <template v-if="isHandoff(form.kind)">
          <label class="field-label" for="handoff-destination">{{ form.kind === 'app_handoff' ? 'Organon app' : 'LLM or provider' }}</label>
          <input id="handoff-destination" v-model="form.destination" :list="form.kind === 'app_handoff' ? 'organon-apps' : 'llm-providers'" placeholder="Choose or type a destination" />
          <datalist id="organon-apps"><option v-for="name in appLinks.keys()" :key="name" :value="name" /></datalist>
          <datalist id="llm-providers"><option value="Claude" /><option value="Gemini" /><option value="Mistral" /><option value="Local model" /></datalist>
          <label class="field-label" for="handoff-brief">{{ form.kind === 'app_handoff' ? 'Action brief' : 'Prompt' }}</label>
          <textarea id="handoff-brief" v-model="brief" rows="7" placeholder="Enter an action title to draft a brief" />
          <button v-if="form.brief !== null" class="text-link" type="button" @click="form.brief = null">Rebuild from fields</button>
          <p class="modal-subtitle">Review this text, then save and copy it to the destination.</p>
        </template>
      </template>
      <template v-else-if="mode === 'contact'"><h2 :id="`schedule-modal-${mode}`">Add a contact</h2><p class="modal-subtitle">Store only the details you have verified. This does not send anything.</p><label class="field-label" for="contact-name">Person’s name</label><input id="contact-name" v-model="form.name" placeholder="Full name" /><div class="field-row"><div><label class="field-label" for="contact-org">Organisation</label><input id="contact-org" v-model="form.organisation" placeholder="Organisation" /></div><div><label class="field-label" for="contact-email">Email (optional)</label><input id="contact-email" v-model="form.email" type="email" placeholder="name@example.org" /></div></div><label class="field-label" for="contact-notes">Notes</label><textarea id="contact-notes" v-model="form.notes" rows="3" /></template>
      <template v-else-if="mode === 'email'"><h2 :id="`schedule-modal-${mode}`">Prepare an email draft</h2><p class="modal-subtitle">This saves a draft in Organon-be only. It will not send or create a Gmail draft.</p><label v-if="contactsForSelectedStream.length" class="field-label" for="email-contact">Contact from this stream (optional)</label><select v-if="contactsForSelectedStream.length" id="email-contact" v-model="form.contactId" @change="selectDraftContact(form.contactId)"><option value="">Choose a contact</option><option v-for="contact in contactsForSelectedStream" :key="contact.id" :value="contact.id">{{ contact.name }}{{ contact.email ? ` · ${contact.email}` : ' · email unverified' }}</option></select><label class="field-label" for="email-to">To (optional until verified)</label><input id="email-to" v-model="form.to" type="email" placeholder="Verified email address" /><label class="field-label" for="email-subject">Subject</label><input id="email-subject" v-model="form.subject" /><label class="field-label" for="email-body">Message</label><textarea id="email-body" v-model="form.body" rows="7" /></template>
      <template v-else><h2 :id="`schedule-modal-${mode}`">Suggest a time to talk</h2><p class="modal-subtitle">Save a proposed time for the group to review. This does not create a calendar event or invite anyone.</p><label class="field-label" for="meeting-title">Meeting purpose</label><input id="meeting-title" v-model="form.title" placeholder="What should we talk about?" /><label class="field-label" for="meeting-time">Suggested date and time</label><input id="meeting-time" v-model="form.suggestedTime" type="datetime-local" /><label class="field-label" for="meeting-attendees">People to invite</label><input id="meeting-attendees" v-model="form.attendees" placeholder="Names, separated by commas" /><label class="field-label" for="meeting-notes">Notes</label><textarea id="meeting-notes" v-model="form.details" rows="3" /></template>
      <div class="modal-actions"><button class="button-secondary" @click="close">Cancel</button><button class="button-primary" :disabled="saving || !canSave" @click="saveForm">{{ saving ? 'Saving…' : mode === 'summary' ? 'Save summary' : mode === 'follow-up' ? (isHandoff(form.kind) ? 'Save handoff draft' : 'Save action') : mode === 'contact' ? 'Save contact' : mode === 'email' ? 'Save draft' : 'Save suggestion' }} <Check :size="15" /></button></div>
    </section></div>
  </div>
</template>
