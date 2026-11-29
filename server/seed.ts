import type { OrganonState } from '../src/domain/types.ts'
import { starterActions, starterSignals } from '../src/domain/types.ts'

export function initialState(): OrganonState {
  return {
    signals: structuredClone(starterSignals),
    actions: structuredClone(starterActions),
    decisions: [],
    reviewNote: '',
    streams: [
      {
        id: 'organon-land-watch', title: 'Organon Land and Property Watch',
        schedule: 'Weekly · Mondays at 8:00 AM', nextRun: '2026-11-30T08:00:00+00:00', timezone: 'Europe/London',
        taskStatus: 'active', automationId: 'Automation_74b6a7fcafc88191a772c2fbf2065a6f',
        chatUrl: 'https://chatgpt.com/c/6aff0581-4f8c-83ed-ae2c-4187659e4a4a',
        lastRunAt: '2026-11-23T08:54:00+00:00', lastRunStatus: 'success', pilot: 'organages',
        latestSummary: 'Balchimmy Farm is the strongest first-phase candidate. Confirm current availability and prices for both lots, planning fit for modular/shared facilities, and access and utility capacity. The Northfield Farm auction date was 25 November, so check its outcome before considering it further.',
        summaryPrompt: 'What is the strongest current property opportunity, and what must we verify before taking a next step?',
      },
      {
        id: 'scottish-care-longevity-watch', title: 'Scottish care and longevity venture watch',
        schedule: 'Weekly · Mondays at 10:30 AM', nextRun: '2026-11-30T10:30:00+00:00', timezone: 'Europe/London',
        taskStatus: 'active', automationId: '6af19fb64dc48191b2169c8e311cb424',
        chatUrl: 'https://chatgpt.com/c/6af1a6ad-f7f4-83ed-924b-809ffa5939d7',
        lastRunAt: '2026-11-23T10:30:00+00:00', lastRunStatus: 'success', pilot: 'organages',
        latestSummary: 'The strongest near-term opportunities are to speak with named BCG learning champions, prepare a site-neutral Moray longevity-community concept before consultation opens on 30 November, test Scottish Land Fund eligibility, and define a measurable CareStudio profit pilot. Keep community asset ownership, operating enterprise, and member participation distinct.',
        summaryPrompt: 'Which current care, longevity and community-ownership developments deserve a human follow-up this week?',
      },
      {
        id: 'organon-open-source-scan', title: 'Weekly Organon open-source ecosystem scan',
        schedule: 'Weekly · Mondays at 1:00 PM', nextRun: '2026-11-30T13:00:00+00:00', timezone: 'Europe/London',
        taskStatus: 'error', automationId: '6afa1fc67c1c81919179d02818b839ae',
        chatUrl: 'https://chatgpt.com/c/6af9a033-be7c-83ed-95bc-7673984c0614',
        lastRunAt: null, lastRunStatus: 'error', pilot: 'community',
        latestSummary: 'The latest scheduled run failed, so there is no fresh ecosystem scan to review. The previous report’s recommendation was to make the shared Vue design system and application shell the next concrete deliverable; treat that as older context, not this week’s result.',
        summaryPrompt: 'The latest scheduled update ended with a failure notice; retry the scan and capture its end-of-update question or conclusion.',
      },
      {
        id: 'structure-purpose-review', title: 'Structure and purpose review',
        schedule: 'Weekly · Fridays at 8:00 AM', nextRun: '2026-12-04T08:00:00+00:00', timezone: 'Europe/London',
        taskStatus: 'upcoming', automationId: 'Automation_2332ec325504819185d6700ae953b82e',
        chatUrl: 'https://chatgpt.com/c/6b0979d2-5828-83eb-892b-9187e976e72c',
        lastRunAt: null, lastRunStatus: 'not_run', pilot: 'community',
        latestSummary: 'At the next review, ask: does the project’s structure still serve its purpose, and which discussions belong in separate chats? Podcasting is the first discussion to branch off.',
        summaryPrompt: 'Does the project structure still serve its purpose, and which discussions should move to their own chat?',
      },
    ],
    contacts: [
      { id: 'contact-stewart-hutcheson', name: 'Stewart Hutcheson', organisation: 'Bield Care Group (BCG)', email: '', notes: 'Named as a potential learning champion in the Scottish care and longevity update. Verify contact details and role before outreach.', sourceStreamId: 'scottish-care-longevity-watch' },
      { id: 'contact-rhona-mcgregor', name: 'Rhona McGregor', organisation: 'Bield Care Group (BCG)', email: '', notes: 'Named as a potential learning champion in the Scottish care and longevity update. Verify contact details and role before outreach.', sourceStreamId: 'scottish-care-longevity-watch' },
    ],
    followUps: [
      { id: 'follow-land-balchimmy', streamId: 'organon-land-watch', title: 'Confirm Balchimmy Farm lots are still available', details: 'Confirm the current asking prices, whether Lots 1 and 3 connect, planning fit for modular homes/shared facilities, access and utility capacity.', kind: 'contact', owner: '', due: '2026-11-30', status: 'open', createdAt: '2026-11-27T00:00:00+00:00' },
      { id: 'follow-land-northfield', streamId: 'organon-land-watch', title: 'Check the outcome of the Northfield Farm auction', details: 'The report listed an auction for 25 November 2026. Verify whether it sold and check the legal/availability status before any further consideration.', kind: 'task', owner: '', due: '2026-11-30', status: 'open', createdAt: '2026-11-27T00:00:00+00:00' },
      { id: 'follow-bcg-contact', streamId: 'scottish-care-longevity-watch', title: 'Contact BCG learning champions', details: 'Explore a paid learning and operational pilot with Stewart Hutcheson or Rhona McGregor. Verify the correct contact and role first.', kind: 'contact', owner: '', due: '2026-12-04', status: 'open', createdAt: '2026-11-27T00:00:00+00:00', contactId: 'contact-stewart-hutcheson' },
      { id: 'follow-moray-concept', streamId: 'scottish-care-longevity-watch', title: 'Prepare a site-neutral Moray longevity-community concept', details: 'Show adaptable housing, nature, health-generating environments, water and energy systems, local employment and community facilities ahead of consultation opening on 30 November.', kind: 'task', owner: '', due: '2026-11-30', status: 'open', createdAt: '2026-11-27T00:00:00+00:00' },
      { id: 'follow-land-fund', streamId: 'scottish-care-longevity-watch', title: 'Speak with a Scottish Land Fund adviser', details: 'Test whether a genuinely community-led organisation and the proposed physical assets could be eligible.', kind: 'contact', owner: '', due: '2026-12-04', status: 'open', createdAt: '2026-11-27T00:00:00+00:00' },
      { id: 'follow-care-profit', streamId: 'scottish-care-longevity-watch', title: 'Define the £10,000 incremental-profit pilot', details: 'Set an agreed baseline and measure annual operating profit after the full cost of CareStudio and the pilot. Do not treat this as revenue or an investor return.', kind: 'task', owner: '', due: '2026-12-04', status: 'open', createdAt: '2026-11-27T00:00:00+00:00' },
      { id: 'follow-ecosystem-retry', streamId: 'organon-open-source-scan', title: 'Review and retry the failed ecosystem scan', details: 'Find the scheduled run failure, rerun or repair it, then record the actual concluding statement or question.', kind: 'task', owner: '', due: '2026-11-30', status: 'open', createdAt: '2026-11-27T00:00:00+00:00' },
      { id: 'follow-structure-podcast', streamId: 'structure-purpose-review', title: 'Branch podcasting into its own discussion', details: 'Keep the Friday structure and purpose review focused; move the podcasting series work into a separate chat.', kind: 'task', owner: '', due: '2026-12-04', status: 'open', createdAt: '2026-11-27T00:00:00+00:00' },
    ],
    emailDrafts: [],
    meetingSuggestions: [],
  }
}
