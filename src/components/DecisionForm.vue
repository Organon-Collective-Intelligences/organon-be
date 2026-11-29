<script setup lang="ts">
import { ref } from 'vue'
import { ArrowRight, Check } from '@lucide/vue'
import type { Signal } from '../domain/types'

const props = defineProps<{ signal: Signal }>()
const emit = defineEmits<{ cancel: []; save: [signal: Signal, choice: string, note: string] }>()
const selected = ref(props.signal.pilot === 'platform' ? 'Return for improvement' : 'Assign follow-up')
const note = ref('')
const options = props.signal.pilot === 'platform'
  ? ['Return for improvement', 'Accept with an exception', 'Hold and investigate']
  : ['Assign follow-up', 'Wait for more information', 'Close with no action']
</script>

<template>
  <div>
    <label class="field-label">What should happen next?</label>
    <div class="choice-list"><button v-for="option in options" :key="option" class="choice-option" :class="{ selected: selected === option }" @click="selected = option"><span class="radio-dot" />{{ option }}</button></div>
    <label class="field-label" for="decision-note">Reason for this decision <span>OPTIONAL</span></label>
    <textarea id="decision-note" v-model="note" placeholder="What information or context helped you decide?" rows="3" />
    <div class="modal-footnote"><Check :size="14" /> Recorded with your name and time in the cycle history.</div>
    <div class="modal-actions"><button class="button-secondary" @click="emit('cancel')">Cancel</button><button class="button-primary" @click="emit('save', signal, selected, note)">Save decision <ArrowRight :size="15" /></button></div>
  </div>
</template>
