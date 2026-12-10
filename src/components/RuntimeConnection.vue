<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { checkRuntime, type RuntimeConnection } from '../runtime/client.ts'

const connection = ref<RuntimeConnection>()
const busy = ref(false)

async function check() {
  busy.value = true
  try {
    connection.value = await checkRuntime()
  } finally {
    busy.value = false
  }
}

onMounted(check)
</script>
<template>
  <section aria-label="Mettle connection" style="padding: 1rem; border-bottom: 1px solid #d8e1dc">
    <p role="status">{{ connection?.message ?? 'Checking Mettle connection…' }}</p>
    <a v-if="connection?.status === 'sign-in-required'" class="text-link" href="/api/account/login">
      Sign in to Mettle
    </a>
    <button v-else type="button" :disabled="busy" @click="check">
      {{ busy ? 'Checking…' : 'Check Mettle connection' }}
    </button>
  </section>
</template>
