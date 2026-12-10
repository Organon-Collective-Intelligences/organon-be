<script setup lang="ts">
import { computed, ref } from 'vue'
import type { LearningRoster, WorkspaceMember } from '../runtime/learning'

const props = defineProps<{ roster?: LearningRoster | null }>()
const workspaceId = ref('')
const workspace = computed(() => props.roster?.workspaces.find((item) => item.id === workspaceId.value)
  ?? props.roster?.workspaces[0])
const totals = computed(() => ({
  sponsored: workspace.value?.members.filter((member) => member.sponsored).length ?? 0,
  used: workspace.value?.members.filter((member) => member.runs > 0).length ?? 0,
}))
const byRole = computed(() => {
  const groups = new Map<string, WorkspaceMember[]>()
  for (const member of workspace.value?.members ?? []) {
    const role = groups.get(member.role) ?? []
    role.push(member)
    groups.set(member.role, role)
  }
  return [...groups].sort(([a], [b]) => a.localeCompare(b))
})
const label = (value: string) => value.replaceAll('-', ' ').replace(/^./, (letter) => letter.toUpperCase())
const numbers = new Intl.NumberFormat('en-GB')
</script>

<template>
  <p v-if="roster === undefined">Sign in to view the Mettle roster.</p>
  <p v-else-if="roster === null" role="status">Mettle’s roster is unavailable. Refresh to try again.</p>
  <template v-else>
    <p v-if="roster.registration">
      <strong>{{ roster.registration.name }}</strong> · {{ roster.registration.planName ?? 'No personal plan selected' }}
      <span v-if="roster.registration.awaitingSponsor"> · Awaiting sponsorship</span>
    </p>
    <template v-if="workspace">
      <label class="learning-scope">Managed workspace
        <select :value="workspace.id" @change="workspaceId = ($event.target as HTMLSelectElement).value">
          <option v-for="item in roster.workspaces" :key="item.id" :value="item.id">{{ item.name }}</option>
        </select>
      </label>
      <p>{{ label(workspace.kind) }} · {{ workspace.plan?.name ?? 'No workspace plan selected' }}</p>
      <div class="dashboard-summary">
        <div class="dashboard-card learning-metric"><strong>{{ numbers.format(workspace.members.length) }}</strong><span>Workspace members</span></div>
        <div class="dashboard-card learning-metric"><strong>{{ numbers.format(totals.sponsored) }}<template v-if="workspace.plan"> / {{ numbers.format(workspace.plan.includedSeats) }}</template></strong><span>{{ workspace.plan ? 'Sponsored learners / plan seats' : 'Sponsored learners' }}</span></div>
        <div class="dashboard-card learning-metric"><strong>{{ numbers.format(totals.used) }}</strong><span>Members who used learning in the last 30 days</span></div>
      </div>
      <details v-for="[role, members] in byRole" :key="role" class="dashboard-item">
        <summary>{{ label(role) }} · {{ members.length }} {{ members.length === 1 ? 'member' : 'members' }}</summary>
        <div class="learning-table-wrap">
          <table class="learning-table">
            <thead><tr><th>Name</th><th>Arrangement</th><th>Workspace sponsorship</th><th>Runs · 30 days</th><th>Tokens · 30 days</th></tr></thead>
            <tbody>
              <tr v-for="member in members" :key="member.id">
                <th scope="row">{{ member.name }}</th><td>{{ label(member.arrangement) }}</td>
                <td>{{ member.sponsored ? 'Sponsored' : '—' }}</td>
                <td>{{ numbers.format(member.runs) }}</td>
                <td>{{ numbers.format(member.tokens) }}<span v-if="member.estimated"> · includes estimates</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>
      <p>Usage counts completed runs charged to this workspace. Sponsorship and usage are separate from companion assignments.</p>
    </template>
    <p v-else>You do not manage a workspace in Mettle.</p>

    <h3>My networks</h3>
    <details v-for="network in roster.networks" :key="network.id" class="dashboard-item">
      <summary>{{ network.name }} · {{ network.members.length }} {{ network.members.length === 1 ? 'member' : 'members' }}</summary>
      <ul class="learning-provider-list">
        <li v-for="member in network.members" :key="member.id"><strong>{{ member.name }}</strong><span>{{ label(member.role) }}</span></li>
      </ul>
    </details>
    <p v-if="!roster.networks.length">No network memberships recorded.</p>

    <h3>My assessment links</h3>
    <ul v-if="roster.assessmentLinks.length" class="learning-provider-list">
      <li v-for="link in roster.assessmentLinks" :key="link.id">
        <strong>{{ link.name }}</strong><span>{{ label(link.kind) }}<template v-if="link.workspace"> · {{ link.workspace }}</template></span>
      </li>
    </ul>
    <p v-else>No active internal or external assessor relationships recorded.</p>
  </template>
</template>
