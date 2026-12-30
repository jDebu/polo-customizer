<script setup lang="ts">
import { computed } from 'vue'
import { useStore } from '../store/index'
import type { DesignEntry } from '../store/types'
import MiniPolo from './MiniPolo.vue'
import { POLO_COLORS, DELIVERY_RATES } from '../data/catalog'

const props = withDefaults(defineProps<{ delivery?: boolean }>(), { delivery: true })
const store = useStore()

/** Cara en la miniatura: frente si el diseño lo usa; si solo usa espalda, espalda. */
const viewOf = (d: DesignEntry): 'front' | 'back' =>
  d.config.placedImages.some(i => i.panel === 'front') || !d.config.placedImages.some(i => i.panel === 'back') ? 'front' : 'back'

/** (diseño, línea) plano para iterar todas las variantes de todos los diseños. */
const allLines = computed(() => store.designs.flatMap(d => d.lines.map(l => ({ d, l }))))

const name = (hex: string) => POLO_COLORS.find(c => c.value.toLowerCase() === hex.toLowerCase())?.label ?? hex
const tier = computed(() => DELIVERY_RATES.find(r => r.departments.includes(store.delivery.department))?.tier ?? '')
const grand = computed(() => (store.delivery.department ? store.total : store.subtotal))
</script>

<template>
  <section class="sum card" aria-labelledby="sum-h">
    <div class="top">
      <h3 id="sum-h" class="section-label">Vista previa del pedido</h3>
    </div>

    <ul class="grid">
      <li v-for="({ d, l }, i) in allLines" :key="l.id" class="cell">
        <div class="tile">
          <MiniPolo :size="l.size" :color="l.color" :view="viewOf(d)" :design="d.config" :label="`${l.quantity} polo(s) talla ${l.size} ${name(l.color)}, diseño ${i + 1}`" />
          <span v-if="store.designs.length > 1" class="dnum">D{{ store.designs.indexOf(d) + 1 }}</span>
          <span class="badge">×{{ l.quantity }}</span>
        </div>
        <p class="cap"><b>{{ l.size }}</b> · {{ name(l.color) }}</p>
      </li>
    </ul>

    <div class="lines">
      <template v-for="(d, di) in store.designs" :key="d.id">
        <div v-if="store.designs.length > 1" class="row dlab"><span>Diseño {{ di + 1 }}</span></div>
        <div v-for="l in d.lines" :key="`p${l.id}`" class="row">
          <span>{{ l.quantity }} × {{ l.size }} <i class="dot" :style="{ background: l.color }" />{{ name(l.color) }}</span>
          <span>S/ {{ l.quantity * store.orderItem.pricePerUnit }}</span>
        </div>
      </template>
      <div v-if="props.delivery" class="row" :class="{ mu: !store.delivery.department }">
        <span>{{ store.delivery.department ? `Envío — ${tier}` : 'Envío (elige departamento)' }}</span>
        <span>{{ store.delivery.department ? `S/ ${store.delivery.rate}` : '—' }}</span>
      </div>
      <div class="row total"><span>Total <small>· {{ store.totalPieces }} polo{{ store.totalPieces === 1 ? '' : 's' }}</small></span><span class="gt">S/ {{ grand }}</span></div>
    </div>
    <p v-if="props.delivery && store.delivery.department" class="ship">Envío por <b>Olva Courier</b> · 2–5 días hábiles</p>
  </section>
</template>

<style scoped>
.top { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; margin-bottom: 12px; }
.top .section-label { margin: 6px 0 0; }
.dnum { position: absolute; top: 4px; left: 4px; padding: 1px 6px; border-radius: 999px; background: rgba(0,0,0,.75); color: #fff; font-size: 10px; font-weight: 700; }
.dlab { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .07em; color: var(--txt3); border-bottom: none; padding-bottom: 0; }
.grid { list-style: none; margin: 0 0 14px; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 10px; }
.tile { position: relative; aspect-ratio: 92 / 96; border-radius: 10px; background: linear-gradient(160deg, #e6e8ed, #cdd1d9); padding: 4px; }
.tile :deep(svg) { width: 100%; height: 100%; display: block; }
.badge { position: absolute; top: 4px; right: 4px; min-width: 26px; padding: 1px 6px; border-radius: 999px; background: #111; color: #fff; font-size: 12px; font-weight: 700; text-align: center; }
.cap { font-size: 12px; color: var(--txt2); margin-top: 4px; text-align: center; }
.cap b { color: var(--txt); }
.lines .row { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 8px 0; font-size: 14px; border-bottom: 1px solid var(--bd); }
.dot { display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin: 0 6px 0 8px; border: 1px solid var(--bd2); vertical-align: -1px; }
.row.total { font-size: 17px; font-weight: 700; border-bottom: none; padding-top: 12px; }
.gt { color: var(--txt); font-variant-numeric: tabular-nums; }
.row.total small { font-size: 12px; font-weight: 500; color: var(--txt2); }
.ship { margin-top: 10px; padding: 10px 12px; background: var(--bg3); border-radius: var(--radius); font-size: 13px; color: var(--txt2); }
</style>
