<script setup lang="ts">
import Icon from './Icon.vue'
import { activeTheme, toggleTheme } from '../lib/theme'
</script>

<template>
  <button class="tt" type="button" :aria-label="activeTheme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'"
          :title="activeTheme === 'dark' ? 'Tema claro' : 'Tema oscuro'" @click="toggleTheme">
    <Icon :name="activeTheme === 'dark' ? 'sun' : 'moon'" :size="20" />
  </button>
</template>

<style scoped>
.tt { width: 44px; height: 44px; display: inline-flex; align-items: center; justify-content: center; border: 1px solid var(--bd); background: transparent; color: var(--txt2); border-radius: 12px; transition: color .15s, border-color .15s, background .15s; }
.tt:hover { color: var(--txt); border-color: var(--bd2); background: var(--bg3); }
.tt:focus-visible { outline: 2px solid var(--ac); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { .tt { transition: none; } }
</style>
