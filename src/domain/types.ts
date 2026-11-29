export type Pilot = 'platform' | 'organages'

export type Signal = {
  id: string
  title: string
  source: string
  area: string
  owner: string
  status: string
  date: string
  detail: string
  pilot: Pilot
}

export type ActionItem = {
  id: string
  title: string
  area: string
  owner: string
  due: string
  done: boolean
  pilot: Pilot
}

export type ReviewDecision = { id: string; decision: string; note: string; by: string }

export type ScheduleStream = {
  id: string
  title: string
  schedule: string
  nextRun: string
  timezone: string
  taskStatus: 'active' | 'error' | 'upcoming'
  automationId: string
  chatUrl: string
  lastRunAt: string | null
  lastRunStatus: 'success' | 'error' | 'not_run'
  latestSummary: string
  pilot: 'organages' | 'community' | 'platform'
  summaryPrompt: string
}

export type FollowUp = {
  id: string
  streamId: string
  title: string
  details: string
  kind: 'task' | 'contact' | 'email_draft' | 'meeting'
  owner: string
  due: string
  status: 'open' | 'done'
  contactId?: string
  createdAt: string
}

export type ContactRecord = {
  id: string
  name: string
  organisation: string
  email: string
  notes: string
  sourceStreamId: string
}

export type EmailDraft = {
  id: string
  streamId: string
  contactId?: string
  to: string
  subject: string
  body: string
  status: 'draft'
  createdAt: string
}

export type MeetingSuggestion = {
  id: string
  streamId: string
  title: string
  suggestedTime: string
  attendees: string
  notes: string
  status: 'suggested'
  createdAt: string
}

export type OrganonState = {
  signals: Signal[]
  actions: ActionItem[]
  decisions: ReviewDecision[]
  reviewNote: string
  streams: ScheduleStream[]
  followUps: FollowUp[]
  contacts: ContactRecord[]
  emailDrafts: EmailDraft[]
  meetingSuggestions: MeetingSuggestion[]
}

export const pilotAreas: Record<Pilot, string> = {
  platform: 'Platform · Feature readiness',
  organages: 'Organages · Community follow-up',
}

export const pilotNames: Record<Pilot, string> = {
  platform: 'Organon platform',
  organages: 'Organages',
}

export const starterSignals: Signal[] = [
  { id: 'sig-1', title: 'Checks for release 0.6.2', source: 'Automated test run · build #184', area: 'Feature readiness', owner: 'Maya Chen', status: 'Needs decision', date: 'Today, 09:42', detail: '18 of 20 checks passed. Two failures affect offline sync. The team needs to decide whether to improve the feature or investigate the test setup.', pilot: 'platform' },
  { id: 'sig-2', title: 'South parcel access concern', source: 'Land alert · community inbox', area: 'South parcel', owner: 'Amina Yusuf', status: 'Needs decision', date: 'Today, 08:16', detail: 'A local contact reports that the footpath gate has been closed for several days. Verify the report and agree who should follow up.', pilot: 'organages' },
  { id: 'sig-3', title: 'Winter visits are harder to coordinate', source: 'Care story · field note', area: 'Neighbour support', owner: 'Jamie Patel', status: 'In review', date: 'Yesterday', detail: 'Three volunteers described difficulty coordinating visits when weather changes quickly. The group is collecting examples before choosing a response.', pilot: 'organages' },
]

export const starterActions: ActionItem[] = [
  { id: 'act-1', title: 'Re-run offline sync checks', area: 'Platform · Release 0.6.2', owner: 'Maya Chen', due: 'Today', done: false, pilot: 'platform' },
  { id: 'act-2', title: 'Ask the land steward to verify the gate report', area: 'Organages · South parcel', owner: 'Amina Yusuf', due: 'Today', done: false, pilot: 'organages' },
  { id: 'act-3', title: 'Bring the winter visits story to the care circle', area: 'Organages · Neighbour support', owner: 'Jamie Patel', due: 'Tomorrow', done: false, pilot: 'organages' },
  { id: 'act-4', title: 'Attach test evidence to the release review', area: 'Platform · Release review', owner: 'Maya Chen', due: 'Tomorrow', done: true, pilot: 'platform' },
]
