import { execFile, spawn } from 'node:child_process'
import type { ChildProcess } from 'node:child_process'
import { promisify } from 'node:util'
import { connect } from 'node:net'
import { setTimeout as wait } from 'node:timers/promises'
import { listRepositories } from './repositories.ts'
import { getState, updateState } from './store.ts'
import type { CodeRecords, CodeRun, CodeSite, CodeWorkspace, SuiteResult } from '../src/domain/code-workspace.ts'

const exec = promisify(execFile)
const mettleHealth = 'http://127.0.0.1:4300/api/account/health'
const beLocal = 'http://127.0.0.1:5178/'
const platformApps = [
  [4171, 'careStudio | Organon', 'Care Studio dev'], [4172, 'workBench | Organon', 'Work Bench dev'],
  [4173, 'soilGarden | Organon', 'Soil Garden dev'], [4174, 'SalutigenicGrow | Organon', 'SalutigenicGrow dev'],
] as const
const maxRunMs = 12 * 60_000

type SuiteConfig = { id: string; repo: string; label: string; tool: 'npm' | 'pnpm'; script: string; needsMettle?: boolean; standalonePort?: number }
const suites: SuiteConfig[] = [
  { id: 'soul-unit', repo: 'judgement-soul', label: 'Build and unit tests', tool: 'npm', script: 'test' },
  { id: 'mettle-unit', repo: 'organon-mettle', label: 'Unit tests', tool: 'pnpm', script: 'test', needsMettle: true },
  { id: 'mettle-https', repo: 'organon-mettle', label: 'HTTPS and origin tests', tool: 'pnpm', script: 'test:https', needsMettle: true },
  { id: 'platform-unit', repo: 'organon-platform', label: 'Unit tests', tool: 'pnpm', script: 'test:unit', needsMettle: true },
  { id: 'platform-browser', repo: 'organon-platform', label: 'Browser tests for all Platform apps', tool: 'pnpm', script: 'test:e2e', needsMettle: true },
  { id: 'be-unit', repo: 'organon-be', label: 'Unit tests', tool: 'npm', script: 'test' },
  { id: 'care-type', repo: 'careStudio', label: 'Type check', tool: 'npm', script: 'typecheck' },
  { id: 'care-unit', repo: 'careStudio', label: 'Unit tests', tool: 'npm', script: 'test:unit' },
  { id: 'care-browser', repo: 'careStudio', label: 'Standalone browser tests', tool: 'npm', script: 'test:e2e', standalonePort: 4276 },
  { id: 'scc-type', repo: 'SCC', label: 'Type check', tool: 'npm', script: 'typecheck' },
  { id: 'scc-browser', repo: 'SCC', label: 'Standalone browser tests', tool: 'npm', script: 'test:e2e', standalonePort: 4277 },
]

const notes: Record<string, string> = {
  'organon-mettle': 'Database integration tests are separate from this dashboard.',
  'organon-platform': 'Account browser tests are separate from the standard app browser suite.',
}
const focusHints: Record<string, string> = {
  'organon-be': 'Scheduled reviews and the local Code workspace for coordinating test runs.',
  'organon-mettle': 'Shared accounts, guided learning runtime, and service connections.',
  'organon-platform': 'Care Studio guided learning and reusable application experiences.',
  'judgement-soul': 'Direction and depth contracts for guided enquiry.',
}
const aliases = new Map([
  ['mettle', 'organon-mettle'], ['platform', 'organon-platform'], ['be', 'organon-be'],
  ['soul', 'judgement-soul'], ['care studio', 'careStudio'], ['carestudio', 'careStudio'], ['scc', 'SCC'],
])

let active: CodeRun | null = null
let lastRunError: string | undefined
let shuttingDown = false
const children = new Set<ChildProcess>()

async function git(cwd: string, ...args: string[]) {
  try {
    return (await exec('git', ['--no-optional-locks', ...args], { cwd, timeout: 3000, maxBuffer: 262144 })).stdout.trimEnd()
  } catch { return undefined }
}

async function probe(url: string) {
  return fetch(url, { signal: AbortSignal.timeout(2500), redirect: 'manual', cache: 'no-store' }).catch(() => undefined)
}

async function site(name: string, url: string): Promise<CodeSite> {
  const response = await probe(url)
  await response?.body?.cancel().catch(() => undefined)
  const status = !response ? 'Unreachable' : response.ok || (response.status >= 300 && response.status < 400)
    ? 'Reachable' : response.status === 401 || response.status === 403 ? 'Restricted' : 'HTTP error'
  return { name, url, status, detail: response ? `HTTP ${response.status}` : undefined }
}

async function productionSite(): Promise<CodeSite> {
  const name = 'Live site'
  const configured = process.env.ORGANON_BE_LIVE_URL
  if (!configured) return { name, status: 'Not configured', detail: 'Set ORGANON_BE_LIVE_URL to your production HTTPS address.' }
  try {
    const url = new URL(configured)
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) throw new Error()
    return await site(name, url.href)
  } catch {
    return { name, status: 'Invalid URL', detail: 'Use an HTTPS address without credentials, a query, or a fragment.' }
  }
}

async function mettleReady() {
  const response = await probe(mettleHealth)
  return response?.ok === true && (await response.json().catch(() => null))?.available === true
}

function portOpen(port: number) {
  return new Promise<boolean>((resolve) => {
    const socket = connect({ host: '127.0.0.1', port })
    const finish = (open: boolean) => { socket.destroy(); resolve(open) }
    socket.setTimeout(1000, () => finish(false))
    socket.once('error', () => finish(false))
    socket.once('connect', () => finish(true))
  })
}

async function platformPortConflict() {
  const conflicts = await Promise.all(platformApps.map(async ([port, title]) => {
    if (!await portOpen(port)) return undefined
    const response = await probe(`http://127.0.0.1:${port}/`)
    const html = await response?.text().catch(() => '')
    return html?.includes(`<title>${title}</title>`) ? undefined : port
  }))
  return conflicts.find((port) => port !== undefined)
}

function label(suite: SuiteConfig) { return `${suite.repo} · ${suite.label}` }

function stopChild(child: ChildProcess) {
  if (!child.pid || child.exitCode !== null || child.signalCode !== null) return
  try {
    if (process.platform === 'win32') child.kill('SIGTERM')
    else process.kill(-child.pid, 'SIGTERM')
  } catch { /* process already exited */ }
  const force = setTimeout(() => {
    if (process.platform === 'win32') return
    try { process.kill(-child.pid!, 'SIGKILL') } catch { /* group already exited */ }
  }, 3000)
  force.unref()
}

export function stopCodeProcesses() {
  shuttingDown = true
  for (const child of children) stopChild(child)
}

function command(tool: string, args: string[], cwd: string, overrides: NodeJS.ProcessEnv = {}) {
  const child = spawn(tool, args, {
    cwd, detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, CI: '', FORCE_COLOR: '0', ACCOUNT_DATABASE_TESTS: '0', LEARNING_DATABASE_TESTS: '0', SOUL_DATABASE_TESTS: '0', ...overrides },
  })
  children.add(child)
  let output = ''
  for (const stream of [child.stdout, child.stderr]) stream.setEncoding('utf8').on('data', (chunk: string) => {
    output = (output + chunk).slice(-24_000)
  })
  const finished = new Promise<{ code: number | null; output: string }>((resolve) => {
    child.once('error', () => resolve({ code: null, output: '' }))
    child.once('close', (code) => { children.delete(child); resolve({ code, output }) })
  })
  return { child, finished }
}

async function ensureMettle(path: string | undefined) {
  if (await mettleReady()) return
  if (!path) throw new Error('Mettle checkout is missing.')
  if (await portOpen(4300)) {
    throw new Error('Port 4300 has a service, but Mettle health did not pass. Check the local Mettle service.')
  }
  const start = command(process.execPath, ['scripts/dev-https.mjs', '--runtime-only'], path)
  let exited = false
  void start.finished.then(() => { exited = true })
  try {
    const deadline = Date.now() + 180_000
    while (!exited && !shuttingDown && Date.now() < deadline) {
      if (await mettleReady()) return start.child
      await wait(1000)
    }
    throw new Error('Mettle did not become healthy. Check Docker, its local account setup, and the Mettle dev terminal.')
  } catch (error) {
    stopChild(start.child)
    throw error
  }
}

function countsFrom(output: string): SuiteResult['counts'] {
  const plain = output.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '')
  const node = { passed: /^(?:#|ℹ) pass (\d+)/m, failed: /^(?:#|ℹ) fail (\d+)/m, skipped: /^(?:#|ℹ) skipped (\d+)/m }
  if (node.passed.test(plain)) return {
    passed: Number(plain.match(node.passed)?.[1] ?? 0), failed: Number(plain.match(node.failed)?.[1] ?? 0),
    skipped: Number(plain.match(node.skipped)?.[1] ?? 0),
  }
  const vitest = plain.split('\n').find((line) => /^\s*Tests\s+/.test(line))
  const read = (result: string) => Number((vitest ?? plain).match(new RegExp(`(?:^|\\s)(\\d+) ${result}(?:\\s|$)`, 'm'))?.[1] ?? 0)
  const counts = { passed: read('passed'), failed: read('failed'), skipped: read('skipped') }
  return Object.values(counts).some(Boolean) ? counts : undefined
}

async function runSuite(suite: SuiteConfig, path: string | undefined, setupError: string | undefined): Promise<SuiteResult> {
  const start = Date.now()
  const revision = path ? await git(path, 'rev-parse', '--short', 'HEAD') ?? '' : ''
  const result = (status: SuiteResult['status'], detail: string, counts?: SuiteResult['counts']): SuiteResult =>
    ({ suiteId: suite.id, status, detail, counts, revision, durationMs: Date.now() - start, finishedAt: new Date().toISOString() })
  if (!path) return result('blocked', 'Repository checkout is missing.')
  if (setupError) return result('blocked', setupError)
  if (suite.needsMettle && !await mettleReady()) return result('blocked', 'Mettle is no longer healthy.')
  if (suite.standalonePort && await portOpen(suite.standalonePort)) {
    return result('blocked', `Port ${suite.standalonePort} is already in use. This suite needs its own standalone app there.`)
  }
  if (suite.id === 'platform-browser') {
    const conflict = await platformPortConflict()
    if (conflict) return result('blocked', `Port ${conflict} is already in use by a service other than the expected Platform app.`)
  }
  const overrides = suite.standalonePort ? { CI: 'true', ORGANON_STANDALONE_TEST_PORT: String(suite.standalonePort) }
    : suite.id === 'platform-browser' ? { ORGANON_LOCAL_HTTPS: '1' } : {}
  const job = command(suite.tool, ['run', suite.script], path, overrides)
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const finished = await Promise.race([
      job.finished,
      new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), maxRunMs) }),
    ])
    if (!finished) {
      stopChild(job.child)
      return result('failed', 'Stopped after 12 minutes.')
    }
    if (finished.code === null) return result('failed', 'The command could not start or was stopped.')
    return result(finished.code === 0 ? 'passed' : 'failed',
      finished.code === 0 ? 'Command completed successfully.' : `Exit code ${finished.code}. Run the displayed command in a terminal for details.`,
      countsFrom(finished.output))
  } finally {
    if (timer) clearTimeout(timer)
  }
}

export async function codeWorkspace(): Promise<CodeWorkspace> {
  const [inventory, state, ready, platform, be, live] = await Promise.all([
    listRepositories(), getState(), mettleReady(),
    Promise.all(platformApps.map(([port, , name]) => site(name, `http://127.0.0.1:${port}/`))),
    site('Organon-be development', beLocal), productionSite(),
  ])
  const repositories = await Promise.all(inventory.repositories.map(async (repo) => {
    const [branch, revision, latestCommit, changes] = await Promise.all([
      git(repo.path, 'branch', '--show-current'), git(repo.path, 'rev-parse', '--short', 'HEAD'),
      git(repo.path, 'log', '-1', '--format=%s'), git(repo.path, 'status', '--porcelain=v1', '--untracked-files=normal'),
    ])
    const checks = suites.filter((suite) => suite.repo === repo.name)
    return {
      ...repo, branch: branch || (revision ? 'Detached HEAD' : 'Unknown'), revision: revision ?? '',
      latestCommit: latestCommit ?? '', changedFiles: changes === undefined ? null : changes ? changes.split('\n').length : 0,
      focus: state.code && Object.hasOwn(state.code.focus, repo.name) ? state.code.focus[repo.name] : '',
      focusHint: Object.hasOwn(focusHints, repo.name) ? focusHints[repo.name] : undefined,
      note: Object.hasOwn(notes, repo.name) ? notes[repo.name] : undefined,
      suites: checks.map(({ id, label, tool, script, standalonePort }) => ({
        id, label, command: `${standalonePort ? `ORGANON_STANDALONE_TEST_PORT=${standalonePort} ` : ''}${tool} run ${script}`,
      })),
      results: checks.flatMap(({ id }) => state.code?.results[id] ?? []),
    }
  }))
  return {
    repositories, run: active, lastRunError, checkedAt: new Date().toISOString(),
    sites: [live, { name: 'Mettle local API', url: mettleHealth, status: ready ? 'Healthy' : 'Not ready' }, be, ...platform],
  }
}

function records(state: { code?: CodeRecords }) { return state.code ??= { focus: {}, results: {} } }

export async function saveCodeFocus(repo: string, focus: string) {
  if (focus.length > 500) throw new Error('Keep the feature summary to 500 characters.')
  const { repositories } = await listRepositories()
  if (!repositories.some((item) => item.name === repo)) throw new Error('Repository not found.')
  await updateState((state) => { records(state).focus = { ...records(state).focus, [repo]: focus } })
}

function matchMessage(message: string) {
  const clean = message.toLowerCase().trim().replace(/[.!?]+$/, '')
  if (/^(?:please )?run all tests$/.test(clean)) return 'all'
  const name = clean.match(/^(?:please )?(?:run tests? (?:for|on) |test )([a-z0-9 -]+)$/)?.[1]
  return name && (aliases.get(name) ?? suites.find((suite) => suite.repo.toLowerCase() === name)?.repo)
}

export async function queueCodeTests(target: unknown, message?: unknown) {
  if (active || shuttingDown) throw new Error('A test run is already active or the service is stopping.')
  if (typeof message === 'string') target = matchMessage(message)
  const selection = target === 'all' ? suites : suites.filter((suite) => suite.repo === target || suite.id === target)
  if (!selection.length) throw new Error('Choose a listed repository or suite, or try “run tests for Mettle” or “run all tests”.')
  const { repositories } = await listRepositories()
  if (active || shuttingDown) throw new Error('A test run is already active or the service is stopping.')
  const paths = new Map(repositories.map((item) => [item.name, item.path]))
  const run: CodeRun = { queued: selection.map(label), finished: 0, total: selection.length }
  active = run
  lastRunError = undefined
  void (async () => {
    let startedMettle: ChildProcess | undefined
    let mettleFailure: string | undefined
    let triedMettle = false
    try {
      for (const suite of selection) {
        if (shuttingDown) break
        run.current = run.queued.shift()
        if (suite.needsMettle && !triedMettle) {
          triedMettle = true
          try { startedMettle = await ensureMettle(paths.get('organon-mettle')) }
          catch (error) { mettleFailure = error instanceof Error ? error.message : 'Mettle setup failed.' }
        }
        if (shuttingDown) break
        const result = await runSuite(suite, paths.get(suite.repo), suite.needsMettle ? mettleFailure : undefined)
        await updateState((state) => { records(state).results[suite.id] = result })
        run.finished += 1
      }
    } catch {
      lastRunError = 'The run stopped early. Check that Organon-be can write its local record store.'
    } finally {
      if (startedMettle) stopChild(startedMettle)
      active = null
    }
  })()
  return { total: run.total }
}
