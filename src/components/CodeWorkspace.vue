<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { ExternalLink, Play, RefreshCw } from '@lucide/vue'
import type { CodeRepository, CodeWorkspace, SuiteResult } from '../domain/code-workspace'

const workspace = ref<CodeWorkspace>()
const error = ref('')
const notice = ref('')
const message = ref('')
const submitting = ref(false)
const loading = ref(false)
const edits = ref<Record<string, string>>({})
const saving = ref('')
const busy = computed(() => submitting.value || !!workspace.value?.run)
let poll: ReturnType<typeof setTimeout> | undefined
let stopped = false

async function request<T>(path: string, body?: object): Promise<T> {
  const response = await fetch(path, body ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  } : { cache: 'no-store' })
  const value = await response.json() as T & { error?: string }
  if (!response.ok) throw new Error(value.error || 'Code workspace request failed.')
  return value
}

async function refresh() {
  if (loading.value || stopped) return
  if (poll) clearTimeout(poll)
  loading.value = true
  try { workspace.value = await request<CodeWorkspace>('/api/code/workspace') }
  catch (cause) { error.value = cause instanceof Error ? cause.message : 'Could not load the Code workspace.' }
  finally {
    loading.value = false
    if (!stopped) poll = setTimeout(refresh, workspace.value?.run ? 2000 : 15_000)
  }
}

async function run(body: { target: string } | { message: string }) {
  if (busy.value) return
  submitting.value = true
  error.value = ''
  notice.value = ''
  try {
    const { total } = await request<{ total: number }>('/api/code/run', body)
    notice.value = `Queued ${total} ${total === 1 ? 'check' : 'checks'}.`
    if ('message' in body) message.value = ''
    await refresh()
  } catch (cause) { error.value = cause instanceof Error ? cause.message : 'Could not queue tests.' }
  finally { submitting.value = false }
}

async function saveFocus(repo: CodeRepository) {
  if (saving.value) return
  saving.value = repo.name
  error.value = ''
  try {
    const focus = (edits.value[repo.name] ?? repo.focus).trim()
    await request('/api/code/focus', { repo: repo.name, focus })
    const current = workspace.value?.repositories.find((item) => item.name === repo.name)
    if (current) current.focus = focus
    delete edits.value[repo.name]
    notice.value = `Feature summary saved for ${repo.name}.`
  } catch (cause) { error.value = cause instanceof Error ? cause.message : 'Could not save the feature summary.' }
  finally { saving.value = '' }
}

function date(value: string) {
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/London' }).format(new Date(value))
}

function resultFor(repo: CodeRepository, suiteId: string) {
  return repo.results.find((item) => item.suiteId === suiteId)
}

function summary(repo: CodeRepository) {
  if (!repo.suites.length) return 'No configured checks'
  if (!repo.results.length) return 'No test runs recorded'
  return (['passed', 'failed', 'blocked'] as const).flatMap((status) => {
    const count = repo.results.filter((item) => item.status === status).length
    return count ? [`${count} ${status}`] : []
  }).concat(repo.results.length < repo.suites.length ? [`${repo.suites.length - repo.results.length} not run`] : []).join(' · ')
}

function resultText(result: SuiteResult) {
  const time = Math.round(result.durationMs / 1000)
  return `${date(result.finishedAt)} · ${time}s${result.revision ? ` · commit ${result.revision}` : ''}`
}

onMounted(refresh)
onUnmounted(() => { stopped = true; if (poll) clearTimeout(poll) })
</script>

<template>
  <div class="page-content code-workspace">
    <div class="page-intro code-intro">
      <div><h1>Code workspace</h1><p>Check deployments, see what’s changing, and run local tests.</p></div>
      <div class="followup-buttons">
        <button type="button" class="button-secondary" :disabled="loading" @click="refresh"><RefreshCw :size="15" /> Refresh</button>
        <button type="button" class="button-primary" :disabled="busy || !workspace" @click="run({ target: 'all' })"><Play :size="15" /> Run all tests</button>
      </div>
    </div>
    <p v-if="error" role="alert" class="schedule-error">{{ error }}</p>
    <p v-if="!workspace && loading" role="status">Loading local repositories and service status…</p>

    <template v-if="workspace">
      <section aria-labelledby="code-sites">
        <h2 id="code-sites">Site status</h2>
        <div class="dashboard-summary">
          <article v-for="site in workspace.sites" :key="site.name" class="dashboard-card">
            <h3>{{ site.name }}</h3>
            <strong>{{ site.status }}</strong>
            <span v-if="site.detail">{{ site.detail }}</span>
            <a v-if="site.url" class="text-link" :href="site.url" target="_blank" rel="noopener noreferrer">Open <ExternalLink :size="13" /></a>
          </article>
        </div>
        <p class="dashboard-note">Checked {{ date(workspace.checkedAt) }} (UK time). Site status checks HTTP reachability.</p>
        <p class="dashboard-note">Local development order: start Mettle with <code>pnpm dev</code>, then run <code>pnpm dev</code> in Platform. Platform’s browser tests start any app servers they need.</p>
      </section>

      <section class="dashboard-item code-command" aria-labelledby="code-command">
        <h2 id="code-command">Ask Code to run tests</h2>
        <form @submit.prevent="run({ message })">
          <label for="code-message">Test request</label>
          <input id="code-message" v-model="message" maxlength="120" placeholder="Run tests for Mettle" />
          <button type="submit" class="button-primary" :disabled="busy || !message.trim()">Run request</button>
        </form>
        <p>Try “run tests for Mettle”, “run tests for Platform”, or “run all tests”.</p>
        <p v-if="notice" role="status">{{ notice }}</p>
        <p v-if="workspace.run" role="status">
          <strong>{{ workspace.run.finished }} / {{ workspace.run.total }} finished.</strong>
          {{ workspace.run.current || 'Preparing checks' }}
          <span v-if="workspace.run.queued.length"> · {{ workspace.run.queued.length }} queued</span>
        </p>
        <p v-if="workspace.lastRunError" role="alert">{{ workspace.lastRunError }}</p>
      </section>

      <section aria-labelledby="code-repositories">
        <h2 id="code-repositories">Repositories and test summary</h2>
        <p v-if="!workspace.repositories.length">No Git checkouts were found in the shared code folder.</p>
        <article v-for="repo in workspace.repositories" :key="repo.name" class="dashboard-item code-repository">
          <div class="dashboard-item-heading">
            <div><h3>{{ repo.name }}</h3><p>{{ repo.branch }}<template v-if="repo.revision"> · {{ repo.revision }}</template><template v-if="repo.changedFiles !== null"> · {{ repo.changedFiles }} working tree changes</template></p></div>
            <button type="button" class="button-secondary" :disabled="busy || !repo.suites.length" @click="run({ target: repo.name })"><Play :size="14" /> Run repo tests</button>
          </div>
          <p v-if="repo.latestCommit"><strong>Latest commit</strong> {{ repo.latestCommit }}</p>
          <p><strong>{{ repo.focus ? 'Current feature' : 'Suggested focus' }}</strong> {{ repo.focus || repo.focusHint || 'No feature summary recorded.' }}</p>
          <details>
            <summary>Edit feature summary</summary>
            <form class="handoff-progress" @submit.prevent="saveFocus(repo)">
              <label>Current feature or next milestone
                <textarea :value="edits[repo.name] ?? (repo.focus || repo.focusHint || '')" rows="3" maxlength="500"
                  @input="edits[repo.name] = ($event.target as HTMLTextAreaElement).value" />
              </label>
              <button type="submit" class="button-secondary" :disabled="!!saving">Save summary</button>
            </form>
          </details>
          <details class="code-suite-details">
            <summary><strong>Tests</strong> · {{ summary(repo) }}</summary>
            <p v-if="repo.note">{{ repo.note }}</p>
            <div v-for="suite in repo.suites" :key="suite.id" class="code-suite">
              <div>
                <strong>{{ suite.label }}</strong> <code>{{ suite.command }}</code>
                <template v-if="resultFor(repo, suite.id)">
                  <p v-for="result in [resultFor(repo, suite.id)!]" :key="result.suiteId">
                    <strong>{{ result.status }}</strong> · {{ resultText(result) }}<br />
                    <span v-if="result.counts">{{ result.counts.passed }} passed · {{ result.counts.failed }} failed · {{ result.counts.skipped }} skipped<br /></span>
                    {{ result.detail }}
                    <span v-if="result.revision && result.revision !== repo.revision"> This result is from an earlier commit.</span>
                  </p>
                </template>
                <p v-else>Not run from this workspace yet.</p>
              </div>
              <button type="button" class="button-secondary" :disabled="busy" @click="run({ target: suite.id })">Run check</button>
            </div>
          </details>
        </article>
      </section>
    </template>
  </div>
</template>
