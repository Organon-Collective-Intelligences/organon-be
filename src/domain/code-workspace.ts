export type Suite = { id: string; label: string; command: string }
export type SuiteResult = {
  suiteId: string
  status: 'passed' | 'failed' | 'blocked'
  finishedAt: string
  durationMs: number
  revision: string
  detail: string
  counts?: { passed: number; failed: number; skipped: number }
}
export type CodeRecords = { focus: Record<string, string>; results: Record<string, SuiteResult> }
export type CodeRepository = {
  name: string
  path: string
  branch: string
  revision: string
  latestCommit: string
  changedFiles: number | null
  focus: string
  focusHint?: string
  suites: Suite[]
  results: SuiteResult[]
  note?: string
}
export type CodeSite = { name: string; url?: string; status: string; detail?: string }
export type CodeRun = { current?: string; queued: string[]; finished: number; total: number }
export type CodeWorkspace = {
  sites: CodeSite[]
  repositories: CodeRepository[]
  run: CodeRun | null
  lastRunError?: string
  checkedAt: string
}
