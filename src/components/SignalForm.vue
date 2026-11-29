<script setup lang="ts">
import { ref } from 'vue'
import { ArrowRight, Check } from '@lucide/vue'
import { pilotAreas } from '../domain/types'
import type { Pilot, Signal } from '../domain/types'

const emit = defineEmits<{ cancel: []; save: [signal: Omit<Signal, 'id' | 'date' | 'status'>] }>()
const title = ref('')
const detail = ref('')
const pilot = ref<Pilot>('platform')
const owner = ref('Alex James')
const source = ref('My observation')
function save() {
  emit('save', { title: title.value.trim(), detail: detail.value.trim() || 'No extra context added yet.', pilot: pilot.value, owner: owner.value.trim() || 'Unassigned', source: source.value, area: pilotAreas[pilot.value] })
}
</script>

<template>
  <div class="modal-content">
    <label class="field-label" for="signal-title">What happened?</label><input id="signal-title" v-model="title" placeholder="A short, specific description" autofocus />
    <div class="field-row"><div><label class="field-label" for="signal-pilot">Which area?</label><select id="signal-pilot" v-model="pilot"><option value="platform">Organon platform</option><option value="organages">Organages</option></select></div><div><label class="field-label" for="signal-source">Where did this come from?</label><select id="signal-source" v-model="source"><option>My observation</option><option>Software check</option><option>Land alert</option><option>Care story</option><option>Meeting note</option></select></div></div>
    <label class="field-label" for="signal-detail">More information</label><textarea id="signal-detail" v-model="detail" rows="4" placeholder="Add context or a link that will help someone review this." />
    <label class="field-label" for="signal-owner">Who should look at it first?</label><input id="signal-owner" v-model="owner" />
    <div class="modal-footnote"><Check :size="14" /> Sample information is saved only in this browser.</div>
    <div class="modal-actions"><button class="button-secondary" @click="emit('cancel')">Cancel</button><button class="button-primary" :disabled="!title.trim()" @click="save">Add update <ArrowRight :size="15" /></button></div>
  </div>
</template>
