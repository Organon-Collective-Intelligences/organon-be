<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Coins, RefreshCw, UsersRound, Workflow } from '@lucide/vue'
import { appName, learningSignInReturn, providerName, readLearningDashboard } from '../runtime/learning'
import EmergencePreview from '../../../organon-platform/packages/experience-player/src/EmergencePreview.vue'
import LearningRoster from './LearningRoster.vue'

const showEmergencePreview = import.meta.env.VITE_SOUL_EMERGENCE_PREVIEW === '1'
const dashboard = ref<Awaited<ReturnType<typeof readLearningDashboard>>>()
const loading = ref(false)
const issue = ref('')
const scope = ref('personal')
const options = ['reference', 'mistral-eu', 'openai', 'private']

const ops = computed(() => dashboard.value?.operations)
const organisations = computed(() => dashboard.value?.budgets?.organisations ?? [])
const personal = computed(() => scope.value === 'personal')
const budget = computed(() => personal.value
  ? dashboard.value?.budgets?.personal
  : organisations.value[Number(scope.value)])
const personalTotals = computed(() => (ops.value?.usage ?? []).reduce((total, row) => ({
  committed: total.committed + row.committedTokens,
  estimated: total.estimated + row.estimatedTokens,
  reserved: total.reserved + row.reservedTokens,
}), { committed: 0, estimated: 0, reserved: 0 }))
const remaining = computed(() => budget.value ? Math.max(0, budget.value.includedTokens - budget.value.usedThisMonthTokens) : null)
const units = new Intl.NumberFormat('en-GB')
const n = (value: number) => units.format(value)

function retainLearningTab() {
  sessionStorage.setItem(learningSignInReturn, '1')
}

async function load() {
  if (loading.value) return
  loading.value = true
  issue.value = ''
  try {
    dashboard.value = await readLearningDashboard()
    if (scope.value !== 'personal' && !organisations.value[Number(scope.value)]) scope.value = 'personal'
  } catch (error) {
    dashboard.value = undefined
    issue.value = error instanceof Error ? error.message : 'unavailable'
  } finally { loading.value = false }
}

onMounted(load)
</script>

<template>
  <div class="page-content learning-workspace">
    <div class="page-intro">
      <div><h1>Agent learning</h1><p>Mettle runtime, companion roles, and learning token usage.</p></div>
      <button type="button" class="button-secondary" :disabled="loading" @click="load"><RefreshCw :size="15" /> Refresh</button>
    </div>
    <p v-if="loading" role="status">Reading Mettle learning data…</p>
    <div v-if="issue" class="learning-status" role="status">
      <template v-if="issue === 'sign-in'">
        <p>Sign in to view your learning routes and usage.</p>
        <a class="button-primary" href="/api/account/login" @click="retainLearningTab">Sign in to Mettle</a>
      </template>
      <p v-else-if="issue === 'needs-update' || issue === 'incompatible'">Restart Mettle with the updated learning dashboard endpoint.</p>
      <p v-else>Mettle learning data is unavailable. Check the local Mettle service and try again.</p>
    </div>

    <EmergencePreview v-if="showEmergencePreview && ops?.soul.enabled" application-id="organon-be" companion-name="organon-be" />

    <section aria-labelledby="learning-runtime">
      <h2 id="learning-runtime"><Workflow :size="18" /> Runtime and providers</h2>
      <div class="learning-grid">
        <article class="dashboard-item">
          <h3>Learning companion</h3>
          <p v-if="ops"><code>{{ ops.companion.id }}</code> · v{{ ops.companion.version }} · {{ ops.companion.maxTurns }} turns per session</p>
          <p v-else>Mettle runs the source-based learning workflow.</p>
          <code>/api/account/learning/sources</code>
        </article>
        <article class="dashboard-item">
          <h3>Judgement Soul</h3>
          <p v-if="ops">{{ ops.soul.enabled ? 'Reference session API enabled' : 'Reference sessions disabled' }} · {{ ops.soul.capabilities.length }} built-in capabilities registered</p>
          <p v-else>Mettle invokes Judgement Soul for enquiry and experience composition.</p>
          <code>/api/account/soul/sessions</code>
          <details v-if="ops?.soul.capabilities.length">
            <summary>Registered capabilities</summary>
            <ul><li v-for="name in ops.soul.capabilities" :key="name"><code>{{ name }}</code></li></ul>
          </details>
        </article>
      </div>
      <div v-if="ops" class="dashboard-item">
        <h3>Provider routes</h3>
        <ul class="learning-provider-list">
          <li v-for="id in options" :key="id">
            <strong>{{ providerName(id) }}</strong>
            <span>{{ ops.providers.server.includes(id) ? id === 'reference' ? 'Available · runs locally' : 'Configured' : 'Not configured' }}</span>
          </li>
          <li v-for="id in ops.providers.personal" :key="id"><strong>{{ providerName(id) }}</strong><span>Configured for you</span></li>
        </ul>
        <p>{{ ops.mcp.exposed ? 'MCP available' : 'Mettle exposes no learning MCP servers.' }} Provider configuration is reported without making a model request.</p>
      </div>
    </section>

    <section aria-labelledby="learning-usage">
      <h2 id="learning-usage"><Coins :size="18" /> Token usage and budgets</h2>
      <p v-if="!ops">Usage is available after connecting to Mettle.</p>
      <template v-else>
        <label class="learning-scope">Usage scope
          <select v-model="scope">
            <option value="personal">Personal</option>
            <option v-for="(org, index) in organisations" :key="index" :value="String(index)">{{ org.organisationName ?? org.planName }}</option>
          </select>
        </label>
        <div class="dashboard-summary">
          <div class="dashboard-card learning-metric">
            <strong>{{ personal ? n(personalTotals.committed) : budget ? n(budget.usedThisMonthTokens) : '—' }}</strong>
            <span>{{ personal ? 'Tokens consumed · last 30 days' : 'Tokens used or reserved · last 30 days' }}</span>
          </div>
          <div v-if="personal" class="dashboard-card learning-metric"><strong>{{ n(personalTotals.reserved) }}</strong><span>Tokens reserved for runs</span></div>
          <div v-if="personal" class="dashboard-card learning-metric"><strong>{{ n(personalTotals.estimated) }}</strong><span>Estimated portion of consumed tokens</span></div>
          <div class="dashboard-card learning-metric"><strong>{{ remaining === null ? '—' : n(remaining) }}</strong><span>Tokens left in plan allowance</span></div>
          <div v-if="!personal && budget" class="dashboard-card learning-metric"><strong>{{ n(budget.usedSeats) }} / {{ n(budget.includedSeats) }}</strong><span>Sponsored seats used</span></div>
        </div>
        <p v-if="budget">{{ budget.planName }} · {{ n(budget.usedThisMonthTokens) }} of {{ n(budget.includedTokens) }} plan tokens used or reserved.</p>
        <p v-else>{{ dashboard?.budgets ? 'No personal plan allowance is recorded.' : 'Plan allowances are unavailable.' }}</p>
        <details v-if="budget" class="dashboard-item">
          <summary>Budget windows</summary>
          <p>Last 5 hours: {{ n(budget.fiveHours.usedTokens) }} / {{ n(budget.fiveHours.limitTokens) }} tokens</p>
          <p>Last 7 days: {{ n(budget.week.usedTokens) }} / {{ n(budget.week.limitTokens) }} tokens</p>
          <p>Last 30 days: {{ n(budget.usedThisMonthTokens) }} / {{ n(budget.includedTokens) }} tokens</p>
          <p v-if="budget.usedTokensAreEstimated">This budget includes estimated usage or reservations.</p>
        </details>
        <div v-if="personal" class="dashboard-item">
          <h3>Companion usage by app and provider</h3>
          <p v-if="!ops.usage.length">No personal learning usage recorded in the last 30 days.</p>
          <div v-else class="learning-table-wrap">
            <table class="learning-table">
              <thead><tr><th>App</th><th>Provider</th><th>Completed runs</th><th>Consumed</th><th>Estimated</th><th>Reserved</th></tr></thead>
              <tbody>
                <tr v-for="row in ops.usage" :key="JSON.stringify([row.appId, row.provider])">
                  <th scope="row">{{ appName(row.appId) }}</th><td>{{ providerName(row.provider) }}</td>
                  <td>{{ n(row.completedRuns) }}</td><td>{{ n(row.committedTokens) }}</td>
                  <td>{{ n(row.estimatedTokens) }}</td><td>{{ n(row.reservedTokens) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>Usage belongs to the shared learning companion template. Older ledger entries can remain after their run details expire.</p>
        </div>
        <p v-else>See the roster below for tokens and runs charged to your workspace by member.</p>
        <p>These are Mettle learning tokens. Provider credit balances and invoices are managed separately.</p>
      </template>
    </section>

    <section aria-labelledby="learning-companions">
      <h2 id="learning-companions"><UsersRound :size="18" /> Companion roster</h2>
      <LearningRoster :roster="dashboard?.roster" />
    </section>
  </div>
</template>
