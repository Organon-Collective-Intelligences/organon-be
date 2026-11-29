<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  Activity, ArrowDownRight, ArrowRight, ArrowUpRight, Bell, CalendarDays, Check, CheckCircle2,
  ChevronDown, CircleHelp, Compass, FileCheck2, Filter, FlaskConical, GitBranch, HeartHandshake,
  Inbox, Layers3, ListChecks, MoreHorizontal, Plus, Search, Settings2, ShieldCheck, Sparkles,
  UserRound, UsersRound, X,
} from '@lucide/vue'
import './App.css'
import DecisionForm from './components/DecisionForm.vue'
import SignalForm from './components/SignalForm.vue'
import ActionForm from './components/ActionForm.vue'
import ScheduledUpdates from './components/ScheduledUpdates.vue'
import RuntimeConnection from './components/RuntimeConnection.vue'

type View = 'overview' | 'decisions' | 'actions' | 'signals' | 'scheduled' | 'platform' | 'organages'
type Pilot = 'platform' | 'organages'
type Signal = { id: string; title: string; source: string; area: string; owner: string; status: string; date: string; detail: string; pilot: Pilot }
type ActionItem = { id: string; title: string; area: string; owner: string; due: string; done: boolean; pilot: Pilot }
type ReviewDecision = { id: string; decision: string; note: string; by: string }

const starterSignals: Signal[] = [
  { id: 'sig-1', title: 'Checks for release 0.6.2', source: 'Automated test run · build #184', area: 'Feature readiness', owner: 'Maya Chen', status: 'Needs decision', date: 'Today, 09:42', detail: '18 of 20 checks passed. Two failures affect offline sync. The team needs to decide whether to improve the feature or investigate the test setup.', pilot: 'platform' },
  { id: 'sig-2', title: 'South parcel access concern', source: 'Land alert · community inbox', area: 'South parcel', owner: 'Amina Yusuf', status: 'Needs decision', date: 'Today, 08:16', detail: 'A local contact reports that the footpath gate has been closed for several days. Verify the report and agree who should follow up.', pilot: 'organages' },
  { id: 'sig-3', title: 'Winter visits are harder to coordinate', source: 'Care story · field note', area: 'Neighbour support', owner: 'Jamie Patel', status: 'In review', date: 'Yesterday', detail: 'Three volunteers described difficulty coordinating visits when weather changes quickly. The group is collecting examples before choosing a response.', pilot: 'organages' },
]
const starterActions: ActionItem[] = [
  { id: 'act-1', title: 'Re-run offline sync checks', area: 'Platform · Release 0.6.2', owner: 'Maya Chen', due: 'Today', done: false, pilot: 'platform' },
  { id: 'act-2', title: 'Ask the land steward to verify the gate report', area: 'Organages · South parcel', owner: 'Amina Yusuf', due: 'Today', done: false, pilot: 'organages' },
  { id: 'act-3', title: 'Bring the winter visits story to the care circle', area: 'Organages · Neighbour support', owner: 'Jamie Patel', due: 'Tomorrow', done: false, pilot: 'organages' },
  { id: 'act-4', title: 'Attach test evidence to the release review', area: 'Platform · Release review', owner: 'Maya Chen', due: 'Tomorrow', done: true, pilot: 'platform' },
]
const navItems = [
  { view: 'overview' as View, label: 'Overview', icon: Layers3 },
  { view: 'decisions' as View, label: 'Needs a decision', icon: Inbox },
  { view: 'actions' as View, label: 'Next actions', icon: ListChecks },
  { view: 'signals' as View, label: 'Updates & evidence', icon: Activity },
  { view: 'scheduled' as View, label: 'Scheduled updates', icon: CalendarDays },
]

function localState<T>(key: string, initial: T) {
  const value = ref<T>(readSaved(key, initial))
  watch(value, (next) => localStorage.setItem(`organon-be:${key}`, JSON.stringify(next)), { deep: true })
  return value
}
function readSaved<T>(key: string, initial: T): T {
  try {
    const saved = localStorage.getItem(`organon-be:${key}`)
    return saved ? JSON.parse(saved) as T : initial
  } catch { return initial }
}
function initials(name: string) { return name.split(' ').map((part) => part[0]).join('') }

const view = ref<View>('overview')
const signals = localState('signals', starterSignals)
const actions = localState('actions', starterActions)
const decisions = localState<ReviewDecision[]>('decisions', [])
const reviewNote = localState('weekly-review-note', '')
const activeModal = ref<'signal' | 'action' | 'review' | null>(null)
const decisionTarget = ref<Signal | null>(null)
const search = ref('')
const toast = ref('')
let toastTimer: ReturnType<typeof setTimeout> | undefined

const pendingSignals = computed(() => signals.value.filter((signal) => signal.status === 'Needs decision'))
const openActions = computed(() => actions.value.filter((action) => !action.done))
const filteredSignals = computed(() => signals.value.filter((signal) => `${signal.title} ${signal.area} ${signal.owner} ${signal.source}`.toLowerCase().includes(search.value.toLowerCase())))
const pageTitle = computed(() => ({ overview: 'RCI overview', decisions: 'Needs a decision', actions: 'Next actions', signals: 'Updates & evidence', scheduled: 'Scheduled updates', platform: 'Organon platform pilot', organages: 'Organages pilot' })[view.value])

function notify(message: string) {
  toast.value = message
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toast.value = '' }, 2600)
}
function closeModal() { activeModal.value = null; decisionTarget.value = null }
function openDecision(signal: Signal) { decisionTarget.value = signal }
function recordDecision(signal: Signal, choice: string, note: string) {
  decisions.value.unshift({ id: `decision-${Date.now()}`, decision: `${choice}: ${signal.title}`, note: note || 'No reason added.', by: 'Alex James' })
  signals.value = signals.value.map((item) => item.id === signal.id ? { ...item, status: 'Decision recorded' } : item)
  decisionTarget.value = null
  notify('Decision saved to the cycle.')
}
function addSignal(signal: Omit<Signal, 'id' | 'date' | 'status'>) {
  signals.value.unshift({ ...signal, id: `sig-${Date.now()}`, date: 'Just now', status: 'Needs decision' })
  activeModal.value = null
  notify('Update added to the review queue.')
}
function addAction(action: Omit<ActionItem, 'id' | 'done'>) {
  actions.value.unshift({ ...action, id: `act-${Date.now()}`, done: false })
  activeModal.value = null
  notify('Action added to the cycle.')
}
function toggleAction(id: string) {
  actions.value = actions.value.map((action) => action.id === id ? { ...action, done: !action.done } : action)
}
function resetDemo() {
  signals.value = starterSignals.map((item) => ({ ...item }))
  actions.value = starterActions.map((item) => ({ ...item }))
  decisions.value = []
  reviewNote.value = ''
  notify('Sample workspace restored.')
}
function onKey(event: KeyboardEvent) { if (event.key === 'Escape') closeModal() }
onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => { window.removeEventListener('keydown', onKey); if (toastTimer) clearTimeout(toastTimer) })
</script>

<template>
  <div class="app-shell">
    <aside class="sidebar">
      <div class="brand-lockup">
        <div class="brand-mark"><Compass :size="21" :stroke-width="1.8" /></div>
        <div><div class="brand-name">organon<span>.</span></div><div class="brand-subtitle">COMMUNITY IMPROVEMENT</div></div>
      </div>
      <button class="workspace-switch" type="button">
        <span class="workspace-avatar">C</span><span class="workspace-text"><b>Community workspace</b><small>Shared RCI space</small></span><ChevronDown :size="15" />
      </button>
      <div class="nav-label">WORKSPACE</div>
      <nav class="side-nav" aria-label="Main navigation">
        <button v-for="item in navItems" :key="item.view" class="nav-item" :class="{ active: view === item.view }" @click="view = item.view">
          <component :is="item.icon" :size="16" :stroke-width="1.8" /><span>{{ item.label }}</span>
          <b v-if="item.view === 'decisions' && pendingSignals.length">{{ pendingSignals.length }}</b>
          <b v-else-if="item.view === 'actions' && openActions.length">{{ openActions.length }}</b>
        </button>
      </nav>
      <div class="nav-label pilot-label">PILOT CYCLES <button title="Add an update" @click="activeModal = 'signal'"><Plus :size="15" /></button></div>
      <nav class="side-nav" aria-label="Pilot cycles">
        <button class="nav-item" :class="{ active: view === 'platform' }" @click="view = 'platform'"><GitBranch :size="16" /><span>Organon platform</span></button>
        <button class="nav-item" :class="{ active: view === 'organages' }" @click="view = 'organages'"><HeartHandshake :size="16" /><span>Organages</span></button>
      </nav>
      <div class="sidebar-spacer" />
      <div class="sidebar-cycle-card">
        <div class="cycle-card-top"><span class="cycle-pulse" /> WEEKLY REVIEW</div>
        <strong>Community learning cycle</strong>
        <div class="cycle-progress"><span :style="{ width: decisions.length ? '100%' : '66%' }" /></div>
        <div class="cycle-progress-meta"><span>{{ decisions.length ? '3' : '2' }} of 3 steps</span><span>Due today</span></div>
        <button @click="activeModal = 'review'">Open review <ArrowRight :size="14" /></button>
      </div>
      <div class="sidebar-footer">
        <button class="icon-nav" title="Settings"><Settings2 :size="17" /><span>Settings</span></button>
        <button class="icon-nav" title="Help"><CircleHelp :size="17" /><span>Help & feedback</span></button>
        <div class="profile-row"><div class="profile-avatar">AJ</div><span><b>Alex James</b><small>Workspace member</small></span><MoreHorizontal :size="18" /></div>
      </div>
    </aside>

    <main class="main-area">
      <RuntimeConnection />
      <header class="topbar">
        <div class="breadcrumbs"><span>Community workspace</span><span class="crumb-slash">/</span><b>{{ pageTitle }}</b></div>
        <div class="topbar-actions"><span class="demo-pill"><span /> Prototype · local demo</span><button class="top-icon" aria-label="Notifications"><Bell :size="18" /><i /></button><div class="top-avatar">AJ</div></div>
      </header>

      <div v-if="view === 'overview'" class="page-content">
        <div class="welcome-row"><div><div class="eyebrow">FRIDAY, 27 NOVEMBER 2026 <span class="eyebrow-sep">·</span> WEEK 48</div><h1>Make the next cycle wiser.</h1><p>Notice what’s changing. Decide together. Turn it into a clear next step.</p></div><button class="button-secondary" @click="activeModal = 'review'"><CalendarDays :size="16" /> Open weekly review</button></div>
        <section class="principle-banner"><div class="principle-icon"><Sparkles :size="19" /></div><div class="principle-copy"><b>One learning loop, many scales</b><span>Updates feed decisions. Decisions create actions. Outcomes teach the next review.</span></div><div class="loop-steps"><span>NOTICE</span><i /><span>DECIDE</span><i /><span>ACT</span><i /><span>LEARN</span></div></section>
        <div class="metric-grid">
          <div class="metric-card"><div class="metric-icon green"><GitBranch /></div><span class="metric-label">Active pilot cycles</span><div class="metric-value-row"><strong>2</strong><span class="metric-trend"><ArrowUpRight :size="14" /></span></div><span class="metric-foot">Both started this week</span></div>
          <div class="metric-card"><div class="metric-icon amber"><UserRound /></div><span class="metric-label">Need a decision</span><div class="metric-value-row"><strong>{{ String(pendingSignals.length).padStart(2, '0') }}</strong><span class="metric-neutral">To review</span></div><span class="metric-foot">Across the two pilots</span></div>
          <div class="metric-card"><div class="metric-icon blue"><ListChecks /></div><span class="metric-label">Open actions</span><div class="metric-value-row"><strong>{{ String(openActions.length).padStart(2, '0') }}</strong><span class="metric-trend"><ArrowDownRight :size="14" /></span></div><span class="metric-foot">1 due today</span></div>
          <div class="metric-card"><div class="metric-icon violet"><Activity /></div><span class="metric-label">Learning captured</span><div class="metric-value-row"><strong>{{ String(decisions.length).padStart(2, '0') }}</strong><span class="metric-neutral">This cycle</span></div><span class="metric-foot">Decisions recorded</span></div>
        </div>

        <div class="section-heading"><div><div class="section-kicker">YOUR NEXT DECISIONS</div><h2>What needs your attention</h2></div><button class="text-link" @click="view = 'decisions'">See all <ArrowRight :size="15" /></button></div>
        <div class="judgement-grid">
          <article v-for="signal in pendingSignals.slice(0, 2)" :key="signal.id" class="judgement-card">
            <div class="card-topline"><span class="pilot-chip" :class="signal.pilot === 'platform' ? 'chip-green' : 'chip-amber'"><component :is="signal.pilot === 'platform' ? FlaskConical : HeartHandshake" :size="12" />{{ signal.pilot === 'platform' ? 'Platform pilot' : 'Organages pilot' }}</span><span class="card-date">{{ signal.date }}</span></div>
            <h3>{{ signal.title }}</h3><p class="judgement-detail">{{ signal.detail }}</p>
            <div class="evidence-strip" v-if="signal.pilot === 'platform'"><span class="evidence-good"><Check :size="13" /> 18 passed</span><span class="evidence-divider" /><span class="evidence-warn"><X :size="13" /> 2 need attention</span><span class="evidence-env">Test build #184</span></div>
            <div class="evidence-strip" v-else><span class="evidence-warn"><Bell :size="13" /> New update</span><span class="evidence-divider" /><span class="evidence-env">Source: {{ signal.source }}</span></div>
            <div class="judgement-footer"><div class="owner-mini"><span>{{ initials(signal.owner) }}</span><div><small>REVIEW OWNER</small><b>{{ signal.owner }}</b></div></div><button class="button-primary small" @click="openDecision(signal)">{{ signal.pilot === 'platform' ? 'Review test results' : 'Decide next step' }} <ArrowRight :size="14" /></button></div>
          </article>
          <div v-if="!pendingSignals.length" class="empty-card"><CheckCircle2 :size="20" /><div><b>Nothing waiting for a decision</b><span>New updates will appear here when someone needs to review them.</span></div></div>
        </div>

        <div class="lower-grid">
          <section class="panel action-panel"><div class="panel-heading"><div><span class="section-kicker">FOLLOW THROUGH</span><h2>Next actions</h2></div><button class="icon-button" aria-label="More actions"><MoreHorizontal :size="19" /></button></div><div class="action-list compact-list"><div v-for="action in actions.slice(0, 3)" :key="action.id" class="action-row" :class="{ 'is-done': action.done }"><button class="task-check" :class="{ checked: action.done }" :aria-label="action.done ? 'Reopen action' : 'Mark action complete'" @click="toggleAction(action.id)">{{ action.done ? '✓' : '' }}</button><div class="action-main"><b>{{ action.title }}</b><span>{{ action.area }}</span></div><div class="action-meta"><span class="action-owner">{{ initials(action.owner) }}</span><span :class="action.due === 'Today' && !action.done ? 'due-today' : 'due-date'">{{ action.done ? 'Done' : action.due }}</span></div></div></div><button class="panel-link" @click="view = 'actions'">See all actions <ArrowRight :size="14" /></button></section>
          <section class="panel cycle-panel"><div class="panel-heading"><div><span class="section-kicker">COMMUNITY SCALE</span><h2>This week’s review</h2></div><span class="status-tag status-review"><i /> In progress</span></div><p class="cycle-description">Bring learning from both pilots into shared priorities and next week’s focus.</p><div class="review-steps"><div class="review-step complete"><span class="step-marker"><Check :size="12" /></span><span>Gather updates & evidence</span><small>Done</small></div><div class="review-step" :class="decisions.length ? 'complete' : 'current'"><span class="step-marker">{{ decisions.length ? '✓' : '02' }}</span><span>Review pilot decisions</span><small>{{ decisions.length ? 'Done' : 'Now' }}</small></div><div class="review-step upcoming"><span class="step-marker">03</span><span>Choose next community actions</span><small>Next</small></div></div><button class="button-primary review-button" @click="activeModal = 'review'">Continue weekly review <ArrowRight :size="15" /></button></section>
        </div>

        <div class="section-heading pilot-heading"><div><div class="section-kicker">PILOT CYCLES</div><h2>Learn from the work itself</h2></div><button class="text-link" @click="activeModal = 'signal'"><Plus :size="15" /> Add an update</button></div>
        <div class="pilot-grid">
          <button class="pilot-summary" @click="view = 'platform'"><span class="pilot-summary-icon green"><FlaskConical :size="19" /></span><span class="pilot-summary-content"><small>ORGANON PLATFORM</small><b>Test results → feature decision</b><span>Use software checks to decide what to improve or release.</span><span class="pilot-summary-meta"><i>{{ signals.filter(s => s.pilot === 'platform').length }} updates</i><i>{{ actions.filter(a => a.pilot === 'platform' && !a.done).length }} open actions</i></span></span><ArrowRight class="pilot-arrow" :size="17" /></button>
          <button class="pilot-summary" @click="view = 'organages'"><span class="pilot-summary-icon amber"><UsersRound :size="19" /></span><span class="pilot-summary-content"><small>ORGANAGES</small><b>Community update → follow-up</b><span>Move land and care updates into thoughtful follow-up.</span><span class="pilot-summary-meta"><i>{{ signals.filter(s => s.pilot === 'organages').length }} updates</i><i>{{ actions.filter(a => a.pilot === 'organages' && !a.done).length }} open actions</i></span></span><ArrowRight class="pilot-arrow" :size="17" /></button>
        </div>
        <section class="integration-note"><div class="integration-note-icon"><Settings2 :size="17" /></div><div><b>Sample workspace</b><span>Updates and actions stay in this browser. Email, calendar, AI and project connections are not enabled.</span></div><button @click="view = 'signals'">Explore updates <ArrowRight :size="14" /></button></section>
      </div>

      <div v-else-if="view === 'decisions'" class="page-content">
        <div class="page-intro"><div><div class="eyebrow">HUMAN DECISIONS</div><h1>Needs a decision</h1><p>Each item needs someone to consider the information and choose a next step.</p></div></div>
        <div class="queue-explainer"><Sparkles :size="17" /><span><b>Why these appear here</b> New information is gathered for you; a person still decides what it means.</span></div>
        <div v-if="pendingSignals.length" class="judgement-page-list"><article v-for="signal in pendingSignals" :key="signal.id" class="judgement-card"><div class="card-topline"><span class="pilot-chip" :class="signal.pilot === 'platform' ? 'chip-green' : 'chip-amber'">{{ signal.pilot === 'platform' ? 'Platform pilot' : 'Organages pilot' }}</span><span class="card-date">{{ signal.date }}</span></div><h3>{{ signal.title }}</h3><p class="judgement-detail">{{ signal.detail }}</p><div class="evidence-strip"><span class="evidence-warn"><Bell :size="13" /> {{ signal.source }}</span></div><div class="judgement-footer"><div class="owner-mini"><span>{{ initials(signal.owner) }}</span><div><small>REVIEW OWNER</small><b>{{ signal.owner }}</b></div></div><button class="button-primary small" @click="openDecision(signal)">Record a decision <ArrowRight :size="14" /></button></div></article></div>
        <div v-else class="empty-state"><span><CheckCircle2 /></span><b>Nothing waiting for a decision</b><p>New updates will appear here when someone needs to review them.</p></div>
      </div>

      <div v-else-if="view === 'actions'" class="page-content">
        <div class="page-intro"><div><div class="eyebrow">COMMITMENTS & FOLLOW-THROUGH</div><h1>Next actions</h1><p>Make the next step clear, give it an owner and come back to see what happened.</p></div><button class="button-primary" @click="activeModal = 'action'"><Plus :size="16" /> New action</button></div>
        <div class="list-panel"><div class="list-panel-heading"><div><b>Open actions</b><small>{{ openActions.length }} still in motion</small></div><button class="filter-button"><Filter :size="15" /> All pilots <ChevronDown :size="14" /></button></div><div v-for="action in openActions" :key="action.id" class="action-row"><button class="task-check" aria-label="Mark action complete" @click="toggleAction(action.id)" /><div class="action-main"><b>{{ action.title }}</b><span>{{ action.area }}</span></div><div class="action-meta"><span class="action-owner">{{ initials(action.owner) }}</span><span :class="action.due === 'Today' ? 'due-today' : 'due-date'">{{ action.due }}</span></div></div><div v-if="!openActions.length" class="empty-state"><span><CheckCircle2 /></span><b>All caught up</b><p>There are no open actions in the sample workspace.</p></div></div>
        <div v-if="actions.some(action => action.done)" class="list-panel completed-panel"><div class="list-panel-heading"><div><b>Completed this cycle</b><small>{{ actions.filter(action => action.done).length }} finished</small></div></div><div v-for="action in actions.filter(item => item.done)" :key="action.id" class="action-row is-done"><button class="task-check checked" aria-label="Reopen action" @click="toggleAction(action.id)"><Check :size="12" /></button><div class="action-main"><b>{{ action.title }}</b><span>{{ action.area }}</span></div><div class="action-meta"><span class="action-owner">{{ initials(action.owner) }}</span><span class="due-date">Done</span></div></div></div>
      </div>

      <div v-else-if="view === 'signals'" class="page-content">
        <div class="page-intro"><div><div class="eyebrow">UPDATES & EVIDENCE</div><h1>Updates & evidence</h1><p>Capture what happened, where the information came from and what the community should consider.</p></div><button class="button-primary" @click="activeModal = 'signal'"><Plus :size="16" /> Add an update</button></div>
        <div class="toolbar"><div class="search-field"><Search :size="16" /><input v-model="search" placeholder="Search updates, areas or people" /></div><button class="filter-button"><Filter :size="15" /> All statuses <ChevronDown :size="14" /></button></div>
        <div class="signal-table"><div class="signal-table-head"><span>UPDATE</span><span>AREA</span><span>OWNER</span><span>STATUS</span><span>RECEIVED</span></div><div v-for="signal in filteredSignals" :key="signal.id" class="signal-table-row"><div class="signal-title-cell"><span class="signal-type-icon" :class="signal.pilot"><component :is="signal.pilot === 'platform' ? FlaskConical : HeartHandshake" :size="17" /></span><span><b>{{ signal.title }}</b><small>{{ signal.source }}</small></span></div><span>{{ signal.area }}</span><span class="table-owner"><i>{{ initials(signal.owner) }}</i>{{ signal.owner }}</span><span><span class="status-tag" :class="signal.status === 'Needs decision' ? 'status-pending' : 'status-complete'"><i />{{ signal.status }}</span></span><span>{{ signal.date }}</span></div><div v-if="!filteredSignals.length" class="empty-state"><span><Search /></span><b>No matching updates</b><p>Try another search or add an update.</p></div></div>
      </div>

      <ScheduledUpdates v-else-if="view === 'scheduled'" />

      <div v-else class="page-content">
        <div class="page-intro"><div><div class="eyebrow">{{ view === 'platform' ? 'PILOT 01 · PRODUCT LEARNING' : 'PILOT 02 · COMMUNITY RELATIONSHIPS' }}</div><h1>{{ view === 'platform' ? 'Organon platform pilot' : 'Organages pilot' }}</h1><p>{{ view === 'platform' ? 'Connect software check results to feature improvements and release decisions.' : 'Turn land alerts and care stories into thoughtful contact and follow-through.' }}</p></div><button class="button-primary" @click="activeModal = 'signal'"><Plus :size="16" /> Add an update</button></div>
        <div class="pilot-flow" :class="view === 'platform' ? 'flow-green' : 'flow-amber'"><div class="flow-step"><span>01</span><b>{{ view === 'platform' ? 'Test results' : 'Community update' }}</b><small>{{ view === 'platform' ? 'Evidence from a run' : 'Land alert or care story' }}</small></div><ArrowRight /><div class="flow-step"><span>02</span><b>Human decision</b><small>Understand and choose</small></div><ArrowRight /><div class="flow-step"><span>03</span><b>Owned action</b><small>Follow up by a date</small></div><ArrowRight /><div class="flow-step"><span>04</span><b>Review outcome</b><small>Improve next time</small></div></div>
        <div class="pilot-metrics"><div><span>Updates this cycle</span><b>{{ signals.filter(signal => signal.pilot === view).length }}</b></div><div><span>Need a decision</span><b>{{ signals.filter(signal => signal.pilot === view && signal.status === 'Needs decision').length }}</b></div><div><span>Open actions</span><b>{{ actions.filter(action => action.pilot === view && !action.done).length }}</b></div><div><span>Review rhythm</span><b>Weekly</b></div></div>
        <div class="pilot-detail-grid"><section class="panel"><div class="panel-heading"><div><span class="section-kicker">INCOMING INFORMATION</span><h2>{{ view === 'platform' ? 'Test results & features' : 'Updates to consider' }}</h2></div><button class="icon-button" aria-label="Add update" @click="activeModal = 'signal'"><Plus :size="17" /></button></div><div class="pilot-signal-list"><div v-for="signal in signals.filter(item => item.pilot === view)" :key="signal.id" class="pilot-signal-row"><span class="signal-type-icon" :class="signal.pilot"><component :is="signal.pilot === 'platform' ? FlaskConical : HeartHandshake" :size="17" /></span><div class="pilot-signal-copy"><b>{{ signal.title }}</b><span>{{ signal.source }} · {{ signal.date }}</span></div><span class="status-tag" :class="signal.status === 'Needs decision' ? 'status-pending' : 'status-complete'"><i />{{ signal.status }}</span><button v-if="signal.status === 'Needs decision'" class="row-action" aria-label="Record decision" @click="openDecision(signal)"><ArrowRight :size="16" /></button></div></div></section><section class="panel"><div class="panel-heading"><div><span class="section-kicker">COMMITMENTS</span><h2>Next actions</h2></div><button class="icon-button" aria-label="Add action" @click="activeModal = 'action'"><Plus :size="17" /></button></div><div class="action-list"><div v-for="action in actions.filter(item => item.pilot === view)" :key="action.id" class="action-row" :class="{ 'is-done': action.done }"><button class="task-check" :class="{ checked: action.done }" :aria-label="action.done ? 'Reopen action' : 'Complete action'" @click="toggleAction(action.id)">{{ action.done ? '✓' : '' }}</button><div class="action-main"><b>{{ action.title }}</b><span>{{ action.area }}</span></div><div class="action-meta"><span class="action-owner">{{ initials(action.owner) }}</span><span class="due-date">{{ action.done ? 'Done' : action.due }}</span></div></div></div></section></div>
        <section class="automation-boundary"><div class="boundary-icon"><ShieldCheck :size="18" /></div><div><b>{{ view === 'platform' ? 'People decide when software is ready' : 'People decide whom to contact' }}</b><span>{{ view === 'platform' ? 'The app can gather test results and flag failures. A reviewer decides if the evidence supports improvement or release.' : 'The app can organise an update and prepare follow-up. A steward decides who to contact, what to share and how.' }}</span></div></section>
      </div>

      <footer class="page-footer"><span><ShieldCheck :size="14" /> Scheduled updates and CLI share this machine’s local store</span><button @click="resetDemo">Reset browser demo data</button><span class="footer-build">Organon-be · RCI workspace concept</span></footer>
    </main>

    <div v-if="decisionTarget" class="modal-backdrop" @mousedown.self="closeModal"><section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="decision-title"><button class="modal-close" aria-label="Close dialog" @click="closeModal"><X :size="18" /></button><div class="eyebrow">{{ decisionTarget.pilot === 'platform' ? 'PLATFORM · HUMAN DECISION' : 'ORGANAGES · HUMAN DECISION' }}</div><h2 id="decision-title">Record a decision</h2><p class="modal-subtitle">Add your reasoning so the group can learn from this cycle.</p><div class="modal-content"><div class="modal-context"><span class="signal-type-icon" :class="decisionTarget.pilot"><FlaskConical v-if="decisionTarget.pilot === 'platform'" /><HeartHandshake v-else /></span><div><b>{{ decisionTarget.title }}</b><small>{{ decisionTarget.source }} · Owner: {{ decisionTarget.owner }}</small></div></div><DecisionForm :signal="decisionTarget" @cancel="closeModal" @save="recordDecision" /></div></section></div>

    <div v-if="activeModal === 'signal'" class="modal-backdrop" @mousedown.self="closeModal"><section class="modal-card modal-wide" role="dialog" aria-modal="true" aria-labelledby="signal-title-heading"><button class="modal-close" aria-label="Close dialog" @click="closeModal"><X :size="18" /></button><div class="eyebrow">NEW OBSERVATION</div><h2 id="signal-title-heading">Add an update</h2><p class="modal-subtitle">Capture what happened and enough context for someone to review it.</p><SignalForm @cancel="closeModal" @save="addSignal" /></section></div>

    <div v-if="activeModal === 'action'" class="modal-backdrop" @mousedown.self="closeModal"><section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="action-title-heading"><button class="modal-close" aria-label="Close dialog" @click="closeModal"><X :size="18" /></button><div class="eyebrow">NEW COMMITMENT</div><h2 id="action-title-heading">Create an action</h2><p class="modal-subtitle">Make the next step clear, owned and reviewable.</p><ActionForm @cancel="closeModal" @save="addAction" /></section></div>

    <div v-if="activeModal === 'review'" class="modal-backdrop" @mousedown.self="closeModal"><section class="modal-card modal-wide" role="dialog" aria-modal="true" aria-labelledby="review-title"><button class="modal-close" aria-label="Close dialog" @click="closeModal"><X :size="18" /></button><div class="eyebrow">COMMUNITY SCALE · WEEK 48</div><h2 id="review-title">Weekly RCI review</h2><p class="modal-subtitle">Connect learning from both pilots to a shared next step.</p><div class="modal-content"><div class="review-modal-grid"><div class="review-modal-card"><div class="review-modal-icon amber"><Inbox :size="17" /></div><small>NEEDS A DECISION</small><b>{{ pendingSignals.length ? `${pendingSignals.length} pilot items waiting for a decision` : 'Pilot decisions recorded' }}</b><span>Consider the information and choose a useful next step.</span><button @click="view = 'decisions'; closeModal()">Review items <ArrowRight :size="14" /></button></div><div class="review-modal-card"><div class="review-modal-icon blue"><ListChecks :size="17" /></div><small>FOLLOW-THROUGH</small><b>{{ openActions.length }} open actions</b><span>Check ownership, timing and whether anyone needs support.</span><button @click="view = 'actions'; closeModal()">Review actions <ArrowRight :size="14" /></button></div></div><div class="weekly-prompt"><Sparkles :size="17" /><div><b>Community reflection</b><p>What did the pilots teach us about how we make good decisions together? What should change next week?</p></div></div><label class="field-label" for="weekly-reflection">Reflection note</label><textarea id="weekly-reflection" v-model="reviewNote" rows="3" placeholder="Capture a learning, decision or change to try next week." /><div class="modal-footnote"><FileCheck2 :size="14" /> This review connects the pilots. It does not replace the people responsible for their decisions.</div><div class="modal-actions"><button class="button-secondary" @click="closeModal">Close review</button><button class="button-primary" @click="activeModal = null; notify('Weekly reflection saved in this browser.')">Save review note <Check :size="15" /></button></div></div></section></div>
    <div v-if="toast" class="toast"><CheckCircle2 :size="17" />{{ toast }}</div>
  </div>
</template>

