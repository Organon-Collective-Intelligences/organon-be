<script setup lang="ts">
import { computed, ref } from 'vue'
import { BookOpen, GitBranch, Newspaper } from '@lucide/vue'
import ScheduledUpdates from './ScheduledUpdates.vue'
import CodeWorkspace from './CodeWorkspace.vue'
import LearningWorkspace from './LearningWorkspace.vue'
import { learningSignInReturn } from '../runtime/learning'

const sections = [
  { id: 'code', label: 'Code', icon: GitBranch, streams: ['organon-open-source-scan'] },
  { id: 'news', label: 'News', icon: Newspaper, streams: ['organon-land-watch', 'scottish-care-longevity-watch'] },
  { id: 'learning', label: 'Learning', icon: BookOpen, streams: [] },
] as const

const section = ref<typeof sections[number]['id'] | 'all'>(
  sessionStorage.getItem(learningSignInReturn) === '1' ? 'learning' : 'all',
)
sessionStorage.removeItem(learningSignInReturn)
const codeView = ref<'workspace' | 'reviews' | 'dashboard'>('workspace')
const current = computed(() => sections.find((item) => item.id === section.value))

function selectSection(value: typeof section.value) {
  section.value = value
  if (value === 'code') codeView.value = 'workspace'
}
</script>

<template>
  <header class="page-content intelligence-header">
    <button class="text-link" type="button" :aria-current="section === 'all' ? 'page' : undefined" @click="section = 'all'">
      All scheduled reviews
    </button>
    <nav class="intelligence-tabs" aria-label="Scheduled review topics">
      <button v-for="item in sections" :key="item.id" type="button"
        :aria-current="section === item.id ? 'page' : undefined"
        @click="selectSection(item.id)">
        <component :is="item.icon" :size="16" aria-hidden="true" /> {{ item.label }}
      </button>
    </nav>
  </header>

  <nav v-if="section === 'code'" class="page-content code-view-nav" aria-label="Code views">
    <button type="button" class="button-secondary" :aria-pressed="codeView === 'workspace'" @click="codeView = 'workspace'">Repositories and tests</button>
    <button type="button" class="button-secondary" :aria-pressed="codeView === 'reviews'" @click="codeView = 'reviews'">Code reviews</button>
    <button type="button" class="button-secondary" :aria-pressed="codeView === 'dashboard'" @click="codeView = 'dashboard'">Action dashboard</button>
  </nav>

  <CodeWorkspace v-if="section === 'code' && codeView === 'workspace'" />
  <LearningWorkspace v-else-if="section === 'learning'" />
  <ScheduledUpdates v-else :key="section" :stream-ids="current?.streams"
    :display="section === 'code' && codeView !== 'workspace' ? codeView : 'combined'"
    :heading="section === 'code' && codeView === 'dashboard' ? 'Code actions' : current ? current.label + ' scheduled reviews' : 'Scheduled reviews'" />
</template>
