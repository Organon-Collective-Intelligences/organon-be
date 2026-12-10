import { randomUUID } from 'node:crypto'
import type { FollowUp, FollowUpStatus, OrganonState } from '../src/domain/types.ts'

export function importSuggestedActions(state: OrganonState, streamId: string, text: string) {
  const existing = state.followUps.filter((item) => item.streamId === streamId)
  const lines = [...text.matchAll(/^[ \t]{0,3}(\d+(?:\.\d+)*)(?:[.)]|:)[ \t]+([^\r\n]+)/gm)]
  let added = 0
  for (const [index, match] of lines.entries()) {
    const [line, sourceNumber, heading] = match
    const title = heading.trim().replace(/^\*\*(.+?)\*\*$/, '$1')
    if (!title || existing.some((item) => item.title === title)) continue
    const remainder = text.slice(match.index + line.length, lines[index + 1]?.index)
    const details = (remainder.match(/^(?:\r?\n[ \t]+\S[^\r\n]*)+/)?.[0] ?? '').trim()
    const item: FollowUp = {
      id: randomUUID(), streamId, sourceNumber, title, details, kind: 'task',
      owner: '', due: '', status: 'suggested', createdAt: new Date().toISOString(),
    }
    state.followUps.push(item)
    existing.push(item)
    added += 1
  }
  return { found: lines.length, added }
}

export function changeFollowUpStatus(state: OrganonState, id: string, status: FollowUpStatus) {
  const item = state.followUps.find((candidate) => candidate.id === id)
  if (!item) throw new Error('Follow-up not found.')
  if (item.status === status) return item
  if (item.status === 'removed' && status !== (item.removedFrom ?? 'suggested')) {
    throw new Error('Restore this follow-up before changing its status.')
  }
  if (item.status === 'suggested' && status === 'done') {
    throw new Error('Agree to the suggested task before completing it.')
  }
  if (status === 'removed') item.removedFrom = item.status as Exclude<FollowUpStatus, 'removed'>
  else delete item.removedFrom
  item.status = status
  return item
}
