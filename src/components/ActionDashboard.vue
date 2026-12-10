<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Bot, Clipboard, LayoutGrid, ListChecks, Mail } from '@lucide/vue'
import { handoffStageLabels } from '../domain/handoffs'
import { handoffStages } from '../domain/types'
import type { EmailDraft, FollowUp, FollowUpStatus, HandoffStage, ScheduleStream } from '../domain/types'

const props = defineProps<{
  streams: ScheduleStream[]
  followUps: FollowUp[]
  emails: EmailDraft[]
  busy: string
  dashboardOnly?: boolean
}>()
const filter = defineModel<'reviews' | 'tasks' | 'email' | 'apps' | 'agents'>({ required: true })
const emit = defineEmits<{
  followUp: [item: FollowUp, status: FollowUpStatus]
  email: [item: EmailDraft, status: EmailDraft['status']]
  handoff: [item: FollowUp, stage: HandoffStage, update: string]
  copyEmail: [item: EmailDraft]
  copyBrief: [text: string]
}>()
const active = computed(() => props.followUps.filter((item) => item.status !== 'removed'))
const tasks = computed(() => active.value.filter((item) => ['task', 'contact', 'meeting'].includes(item.kind)))
const emailTasks = computed(() => active.value.filter((item) => item.kind === 'email_draft'))
const apps = computed(() => active.value.filter((item) => item.kind === 'app_handoff'))
const agents = computed(() => active.value.filter((item) => item.kind === 'llm_request'))
function workCounts(items: FollowUp[]) {
  return {
    open: items.filter((item) => item.status === 'open').length,
    done: items.filter((item) => item.status === 'done').length,
    review: items.filter((item) => item.status === 'suggested').length,
  }
}
const sent = computed(() => props.emails.filter((email) => email.status === 'sent').length)
const summary = computed(() => [
  { id: 'tasks', name: 'Tasks', icon: ListChecks, ...workCounts(tasks.value), labels: ['outstanding', 'done'] },
  { id: 'email', name: 'Email', icon: Mail, open: props.emails.length - sent.value, done: sent.value, review: 0, labels: ['to send', 'sent'] },
  { id: 'apps', name: 'App handoffs', icon: LayoutGrid, ...workCounts(apps.value), labels: ['outstanding', 'done'] },
  { id: 'agents', name: 'Agent requests', icon: Bot, ...workCounts(agents.value), labels: ['outstanding', 'done'] },
] as const)

const status = ref<'all' | 'suggested' | 'open' | 'done'>('all')
const editing = ref<{ id: string; stage: HandoffStage; update: string }>()
watch(filter, () => { status.value = 'all'; editing.value = undefined })

const selectedFollowUps = computed(() => {
  const items = { reviews: [], tasks: tasks.value, email: emailTasks.value, apps: apps.value, agents: agents.value }[filter.value]
  if (filter.value === 'email') return status.value === 'all' ? items : []
  return items.filter((item) => status.value === 'all' || item.status === status.value)
})
const selectedEmails = computed(() => filter.value === 'email'
  ? props.emails.filter((item) => status.value === 'all' || (status.value === 'done') === (item.status === 'sent'))
  : [])

function streamName(id: string) {
  return props.streams.find((item) => item.id === id)?.title
}
function itemStatus(item: FollowUp) {
  if (item.status === 'suggested') return 'Needs review'
  if (item.status === 'done') return 'Done'
  return item.handoff ? handoffStageLabels[item.handoff.stage ?? 'prepared'] : 'Outstanding'
}
function editHandoff(item: FollowUp) {
  editing.value = { id: item.id, stage: item.handoff?.stage ?? 'prepared', update: item.handoff?.update ?? '' }
}
function sentDate(value: string) {
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/London' }).format(new Date(value))
}
</script>

<template>
  <section class="action-dashboard" aria-label="Action dashboard">
    <div class="dashboard-toolbar">
      <h2>Action dashboard</h2>
      <div class="dashboard-filters">
        <label>Show
          <select v-model="filter">
            <option value="reviews">{{ dashboardOnly ? 'Overview' : 'Scheduled reviews' }}</option>
            <option v-for="group in summary" :key="group.id" :value="group.id">{{ group.name }}</option>
          </select>
        </label>
        <label v-if="filter !== 'reviews'">Status
          <select v-model="status">
            <option value="all">All statuses</option>
            <option v-if="filter !== 'email'" value="suggested">Needs review</option>
            <option value="open">{{ filter === 'email' ? 'To send' : 'Outstanding' }}</option>
            <option value="done">{{ filter === 'email' ? 'Sent' : 'Done' }}</option>
          </select>
        </label>
      </div>
    </div>
    <div class="dashboard-summary">
      <button v-for="group in summary" :key="group.id" type="button" class="dashboard-card"
        :aria-pressed="filter === group.id" @click="filter = group.id">
        <span><component :is="group.icon" :size="16" aria-hidden="true" /> {{ group.name }}</span>
        <span><strong>{{ group.open }}</strong> {{ group.labels[0] }} <span aria-hidden="true">·</span> <strong>{{ group.done }}</strong> {{ group.labels[1] }}</span>
        <span v-if="group.review">{{ group.review }} to review</span>
        <span v-if="group.id === 'email' && emailTasks.length">{{ emailTasks.length }} draft follow-ups</span>
      </button>
    </div>

    <template v-if="filter !== 'reviews'">
      <p v-if="filter === 'email'" class="dashboard-note">Mark an email sent after sending it from your mail app.</p>
      <p v-if="filter === 'apps' || filter === 'agents'" class="dashboard-note">Record progress here after handing work over to the app or agent.</p>

      <p v-if="!selectedFollowUps.length && !selectedEmails.length" class="dashboard-empty">No records match this view.</p>

      <article v-for="draft in selectedEmails" :key="draft.id" class="dashboard-item">
        <div class="dashboard-item-heading"><h3>{{ draft.subject }}</h3><span>{{ draft.status === 'sent' ? 'Sent' : 'To send' }}</span></div>
        <p>{{ streamName(draft.streamId) }} · {{ draft.to || 'Recipient to be added' }}</p>
        <p v-if="draft.sentAt">Sending recorded {{ sentDate(draft.sentAt) }}</p>
        <details><summary>Read email</summary><p class="handoff-brief">{{ draft.body }}</p></details>
        <div class="followup-buttons">
          <button type="button" @click="emit('copyEmail', draft)"><Clipboard :size="14" /> Copy email</button>
          <button type="button" :disabled="!!busy" @click="emit('email', draft, draft.status === 'sent' ? 'draft' : 'sent')">
            {{ draft.status === 'sent' ? 'Move back to To send' : 'Mark sent' }}
          </button>
        </div>
      </article>

      <article v-for="item in selectedFollowUps" :key="item.id" class="dashboard-item">
        <div class="dashboard-item-heading"><h3>{{ item.title }}</h3><span>{{ itemStatus(item) }}</span></div>
        <p>{{ streamName(item.streamId) }} · {{ item.owner || 'Unassigned' }} · {{ item.due || 'No due date' }}</p>
        <p v-if="item.details">{{ item.details }}</p>
        <template v-if="item.handoff">
          <p><strong>Destination</strong> {{ item.handoff.destination }}</p>
          <p v-if="item.handoff.update" class="handoff-brief"><strong>Latest update</strong> {{ item.handoff.update }}</p>
          <details><summary>Read brief</summary><p class="handoff-brief">{{ item.handoff.brief }}</p>
            <button class="text-link" type="button" @click="emit('copyBrief', item.handoff.brief)">Copy brief</button>
          </details>
          <form v-if="editing?.id === item.id && item.status === 'open'" class="handoff-progress"
            @submit.prevent="emit('handoff', item, editing.stage, editing.update)">
            <label>Handoff status<select v-model="editing.stage">
              <option v-for="stage in handoffStages" :key="stage" :value="stage">{{ handoffStageLabels[stage] }}</option>
            </select></label>
            <label>Progress note<textarea v-model="editing.update" rows="3" /></label>
            <div class="followup-buttons">
              <button type="button" @click="editing = undefined">Close</button>
              <button type="submit" :disabled="!!busy">Save progress</button>
            </div>
          </form>
        </template>
        <div class="followup-buttons">
          <button v-if="item.handoff && item.status === 'open' && editing?.id !== item.id" type="button" @click="editHandoff(item)">Update status</button>
          <button v-if="item.status === 'suggested'" type="button" :disabled="!!busy" @click="emit('followUp', item, 'open')">Agree</button>
          <button v-else type="button" :disabled="!!busy" @click="emit('followUp', item, item.status === 'done' ? 'open' : 'done')">{{ item.status === 'done' ? 'Reopen' : 'Complete' }}</button>
          <button type="button" :disabled="!!busy" @click="emit('followUp', item, 'removed')">Remove</button>
        </div>
      </article>
    </template>
  </section>
</template>
