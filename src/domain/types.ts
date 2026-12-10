import type { CodeRecords } from './code-workspace.ts'

export type RepositoryInventory = {
  root: string
  repositories: { name: string; path: string }[]
}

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

export const followUpKinds = ['task', 'contact', 'email_draft', 'meeting', 'app_handoff', 'llm_request'] as const
export type FollowUpKind = typeof followUpKinds[number]
export const followUpStatuses = ['suggested', 'open', 'done', 'removed'] as const
export type FollowUpStatus = typeof followUpStatuses[number]
export const handoffStages = ['prepared', 'submitted', 'in_progress', 'blocked'] as const
export type HandoffStage = typeof handoffStages[number]

export type FollowUp = {
  id: string
  streamId: string
  title: string
  details: string
  kind: FollowUpKind
  owner: string
  due: string
  status: FollowUpStatus
  removedFrom?: Exclude<FollowUpStatus, 'removed'>
  sourceNumber?: string
  contactId?: string
  handoff?: {
    destination: string
    brief: string
    stage?: HandoffStage
    update?: string
    updatedAt?: string
  }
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
  status: 'draft' | 'sent'
  sentAt?: string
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
  code?: CodeRecords
  streams: ScheduleStream[]
  followUps: FollowUp[]
  contacts: ContactRecord[]
  emailDrafts: EmailDraft[]
  meetingSuggestions: MeetingSuggestion[]
}
