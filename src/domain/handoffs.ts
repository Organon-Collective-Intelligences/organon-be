import type { FollowUp, FollowUpKind, HandoffStage, ScheduleStream } from './types.ts'

export const handoffStageLabels: Record<HandoffStage, string> = {
  prepared: 'Prepared',
  submitted: 'Submitted',
  in_progress: 'In progress',
  blocked: 'Blocked',
}

export function isHandoff(kind: FollowUpKind) {
  return kind === 'app_handoff' || kind === 'llm_request'
}

export function deriveBrief(
  stream: ScheduleStream,
  action: Pick<FollowUp, 'title' | 'details' | 'owner' | 'due'>,
) {
  return [
    `Requested work: ${action.title.trim()}`,
    action.details.trim() && `Context: ${action.details.trim()}`,
    `Scheduled update: ${stream.title}`,
    stream.lastRunStatus === 'success' && stream.latestSummary && `Closing summary: ${stream.latestSummary}`,
    stream.summaryPrompt && `Question to carry forward: ${stream.summaryPrompt}`,
    action.owner.trim() && `Review owner: ${action.owner.trim()}`,
    action.due && `Review by: ${action.due}`,
    'Return the result, any assumptions, and any decisions that need human review.',
  ].filter(Boolean).join('\n\n')
}
