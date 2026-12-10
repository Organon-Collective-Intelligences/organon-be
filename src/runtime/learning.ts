export type LearningUsageRow = {
  appId: string | null
  provider: string | null
  committedTokens: number
  estimatedTokens: number
  reservedTokens: number
  completedRuns: number
}
export const learningSignInReturn = 'organon-be:resume-learning'
export type LearningOperations = {
  schema: 'organon.learning-operations/v1'
  companion: { id: string; version: string; maxTurns: number }
  soul: { enabled: boolean; capabilities: string[] }
  providers: { server: string[]; personal: string[] }
  mcp: { exposed: boolean }
  usage: LearningUsageRow[]
}
type BudgetWindow = { usedTokens: number; limitTokens: number }
export type LearningBudget = {
  planName: string
  organisationName: string | null
  includedTokens: number
  usedThisMonthTokens: number
  fiveHours: BudgetWindow
  week: BudgetWindow
  includedSeats: number
  usedSeats: number
  usedTokensAreEstimated: boolean
}
type Budgets = { personal: LearningBudget | null; organisations: LearningBudget[] }

type RosterMember = { id: string; name: string; role: string }
export type WorkspaceMember = RosterMember & {
  arrangement: string
  sponsored: boolean
  runs: number
  tokens: number
  estimated: boolean
}
export type LearningRoster = {
  registration: { name: string; planName: string | null; awaitingSponsor: boolean } | null
  workspaces: Array<{
    id: string; name: string; kind: string
    plan: { name: string; includedSeats: number } | null
    members: WorkspaceMember[]
  }>
  networks: Array<{ id: string; name: string; members: RosterMember[] }>
  assessmentLinks: Array<{ id: string; name: string; kind: string; workspace: string | null }>
}

async function accountRead<T>(path: string): Promise<T> {
  const response = await fetch(`/api/account/${path}`, {
    credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(8000),
  })
  if (response.status === 401) throw new Error('sign-in')
  if (response.status === 404) throw new Error('needs-update')
  if (!response.ok) throw new Error('unavailable')
  return response.json() as Promise<T>
}

export async function readLearningDashboard() {
  const operations = await accountRead<LearningOperations>('learning/operations')
  if (operations.schema !== 'organon.learning-operations/v1') throw new Error('incompatible')
  const [budgets, roster] = await Promise.all([
    accountRead<Budgets>('subscriptions/usage').catch(() => null),
    accountRead<LearningRoster>('learning/roster').catch(() => null),
  ])
  return { operations, budgets, roster }
}

const providerNames: Record<string, string> = {
  reference: 'Built-in reference',
  'mistral-eu': 'Mistral Europe',
  openai: 'OpenAI',
  private: 'Private endpoint',
  'openai-personal': 'Personal OpenAI',
  'mistral-eu-personal': 'Personal Mistral Europe',
}
const appNames: Record<string, string> = {
  'care-studio': 'Care Studio',
  'work-bench': 'Work Bench',
  'soil-garden': 'Soil Garden',
  'salutigenic-grow': 'SalutigenicGrow',
}

export const providerName = (id: string | null) => id ? providerNames[id] ?? id : 'Unattributed'
export const appName = (id: string | null) => id ? appNames[id] ?? id : 'Unattributed'
