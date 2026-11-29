<script setup lang="ts">
import {ref} from 'vue'
import {checkRuntime} from '../runtime/client.ts'
const message=ref('Mettle connection has not been checked.'),busy=ref(false)
async function check(){busy.value=true;message.value=(await checkRuntime()).message;busy.value=false}
</script>
<template><section aria-label="Mettle connection" style="padding:1rem;border-bottom:1px solid #d8e1dc"><p role="status">{{message}}</p><button type="button" :disabled="busy" @click="check">{{busy?'Checking…':'Check Mettle connection'}}</button><p>BE is an independent business workspace. Its sample people and test counts are illustrative. This connection does not publish business records or grant agents access to banking, CRM or marketing services.</p></section></template>
