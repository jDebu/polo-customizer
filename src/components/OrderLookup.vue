<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import Icon from './Icon.vue'
import { ORDER_ID_RE, cleanId, recentOrders } from '../lib/tracking'

const props = withDefaults(defineProps<{ compact?: boolean; autofocus?: boolean; error?: string }>(), {})
const router = useRouter()
const raw = ref('')
const touched = ref(false)
const id = computed(() => cleanId(raw.value))
const valid = computed(() => ORDER_ID_RE.test(id.value))
const msg = computed(() => (touched.value && raw.value && !valid.value ? 'El número empieza con PP- y tiene este formato: PP-XXXXXXXX-XXXX' : props.error ?? ''))
const recents = recentOrders()

function go(to = id.value) {
  touched.value = true
  if (ORDER_ID_RE.test(to)) router.push(`/tracking/${to}`)
}
</script>

<template>
  <form class="ol" :class="{ compact }" role="search" aria-label="Buscar pedido" @submit.prevent="go()">
    <label for="lk-in" class="lbl">Número de pedido</label>
    <div class="row">
      <input id="lk-in" v-model="raw" type="text" inputmode="text" autocomplete="off" autocapitalize="characters" spellcheck="false"
             placeholder="PP-XXXXXXXX-XXXX" :autofocus="autofocus" :aria-invalid="!!msg" aria-describedby="lk-err" @blur="touched = true" />
      <button class="btn btn-primary" :disabled="!valid"><Icon name="search" :size="18" /> Ver pedido</button>
    </div>
    <p id="lk-err" class="err" role="alert">{{ msg }}</p>
    <div v-if="recents.length && !compact" class="rec">
      <span>Tus pedidos en este dispositivo:</span>
      <button v-for="r in recents" :key="r.id" type="button" class="chip" @click="go(r.id)">{{ r.id }}</button>
    </div>
  </form>
</template>

<style scoped>
.ol { width: 100%; }
.lbl { display: block; font-size: 13px; font-weight: 600; color: var(--txt2); margin-bottom: 6px; }
.row { display: flex; gap: 8px; }
.row input { flex: 1; min-width: 0; min-height: 52px; padding: 0 14px; font-size: 16px; font-family: ui-monospace, 'SF Mono', Menlo, monospace; letter-spacing: .02em; text-transform: uppercase; }
.row input::placeholder { text-transform: none; letter-spacing: 0; }
.row .btn { min-height: 52px; padding: 0 20px; flex-shrink: 0; }
.err { min-height: 22px; margin-top: 6px; font-size: 13px; color: var(--err); line-height: 1.4; }
.rec { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 4px; font-size: 13px; color: var(--txt2); }
.chip { min-height: 36px; padding: 0 12px; border: 1px solid var(--bd2); background: var(--bg2); color: var(--txt); border-radius: 999px; font-size: 12.5px; font-family: ui-monospace, Menlo, monospace; }
.chip:hover { border-color: var(--pr); }
.chip:focus-visible, input:focus-visible { outline: 2px solid var(--ac); outline-offset: 2px; }
@media (max-width: 480px) { .row { flex-direction: column; } .row .btn { width: 100%; } }
</style>
