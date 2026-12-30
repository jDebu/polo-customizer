<script setup lang="ts">
import { useStore } from '../store/index'
import Icon from './Icon.vue'

const store = useStore()
</script>

<template>
  <div class="dtabs" role="tablist" aria-label="Diseños del pedido">
    <div
      v-for="(d, i) in store.designs" :key="d.id"
      class="dtab" :class="{ on: d.id === store.activeDesignId, empty: !d.config.placedImages.length && !d.config.popularDesignId }"
      role="tab" :aria-selected="d.id === store.activeDesignId"
      tabindex="0"
      @click="store.setActiveDesign(d.id)"
      @keydown.enter="store.setActiveDesign(d.id)"
    >
      Diseño {{ i + 1 }}
      <span v-if="d.config.placedImages.length" class="cnt" aria-hidden="true">{{ d.config.placedImages.length }}</span>
      <button
        v-if="store.designs.length > 1" class="x" :aria-label="`Eliminar diseño ${i + 1}`"
        @click.stop="store.removeDesign(d.id)"
      ><Icon name="x" :size="13" /></button>
    </div>
    <button
      class="dtab add"
      :disabled="store.designs.length >= store.MAX_DESIGNS"
      :aria-label="`Agregar otro diseño (máximo ${store.MAX_DESIGNS})`"
      @click="store.addDesign()"
    ><Icon name="plus" :size="14" /> Diseño</button>
  </div>
</template>

<style scoped>
.dtabs { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 8px; }
.dtab {
  display: inline-flex; align-items: center; gap: 6px;
  min-height: 36px; padding: 0 12px; border-radius: 999px;
  border: 1px solid var(--bd2); background: transparent; color: var(--txt2);
  font-size: 13px; font-weight: 600; cursor: pointer; transition: border-color .15s, background .15s;
}
.dtab:hover { border-color: var(--hover-bd); }
.dtab.on { background: var(--txt); color: var(--bg); border-color: var(--txt); }
.dtab.on .x { color: var(--bg); opacity: .7; }
.dtab.empty:not(.on) { border-style: dashed; }
.cnt {
  min-width: 18px; height: 18px; padding: 0 4px; border-radius: 999px;
  background: var(--pr); color: var(--on-pr); font-size: 11px; font-weight: 700;
  display: inline-grid; place-items: center;
}
.x {
  border: none; background: transparent; color: inherit; opacity: .55;
  width: 22px; height: 22px; padding: 0; border-radius: 50%; cursor: pointer;
  display: inline-flex; align-items: center; justify-content: center;
}
.x:hover { opacity: 1; background: color-mix(in srgb, var(--err) 20%, transparent); }
.add { color: var(--txt2); }
.add:disabled { opacity: .4; cursor: default; }
.dtab:focus-visible, .x:focus-visible { outline: 2px solid var(--ac); outline-offset: 1px; }
</style>
