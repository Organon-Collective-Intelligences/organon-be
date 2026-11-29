<script setup lang="ts">
import { ref } from 'vue'
import { ArrowRight } from '@lucide/vue'
import { pilotAreas } from '../domain/types'
import type { ActionItem, Pilot } from '../domain/types'

const emit = defineEmits<{ cancel: []; save: [action: Omit<ActionItem, 'id' | 'done'>] }>()
const title = ref('')
const pilot = ref<Pilot>('platform')
const owner = ref('Alex James')
const due = ref('Tomorrow')
function save() {
  emit('save', { title: title.value.trim(), owner: owner.value.trim() || 'Unassigned', due: due.value, pilot: pilot.value, area: pilotAreas[pilot.value] })
}
</script>

<template>
  <div class="modal-content">
    <label class="field-label" for="action-title">What needs to happen?</label><input id="action-title" v-model="title" placeholder="Describe the next step" autofocus />
    <div class="field-row"><div><label class="field-label" for="action-pilot">Which area?</label><select id="action-pilot" v-model="pilot"><option value="platform">Organon platform</option><option value="organages">Organages</option></select></div><div><label class="field-label" for="action-due">When should it be reviewed?</label><select id="action-due" v-model="due"><option>Today</option><option>Tomorrow</option><option>Next week</option></select></div></div>
    <label class="field-label" for="action-owner">Who will do it?</label><input id="action-owner" v-model="owner" />
    <div class="modal-actions"><button class="button-secondary" @click="emit('cancel')">Cancel</button><button class="button-primary" :disabled="!title.trim()" @click="save">Create action <ArrowRight :size="15" /></button></div>
  </div>
</template>
