<template>
  <div id="polo-app" :class="{ 'is-design': isDesign }">
    <header v-if="!isAdminArea" class="app-header">
      <div class="container row">
        <router-link to="/" class="header-logo">Bubu<span>Shopia</span></router-link>
        <div class="spacer" />
        <nav class="header-nav">
          <router-link to="/design" class="nav-link">Crear polo</router-link>
          <router-link to="/tracking" class="nav-link">Seguimiento</router-link>
          <router-link v-if="store.isAdmin" to="/admin" class="nav-link admin-link">Admin</router-link>
          <ThemeToggle class="theme" />
        </nav>
      </div>
    </header>

    <!-- Step progress (shown on checkout screens) -->
    <div v-if="showSteps && !isDesign" class="steps" aria-label="Progreso del pedido">
      <router-link to="/design" class="step" :class="stepClass('/design')">
        <span class="step-num">1</span><span class="step-lbl">Diseño</span>
      </router-link>
      <span class="step-sep">›</span>
      <router-link to="/order" class="step" :class="stepClass('/order')">
        <span class="step-num">2</span><span class="step-lbl">Datos</span>
      </router-link>
      <span class="step-sep">›</span>
      <router-link to="/payment" class="step" :class="stepClass('/payment')">
        <span class="step-num">3</span><span class="step-lbl">Pago</span>
      </router-link>
      <span class="step-sep">›</span>
      <span class="step" :class="stepClass('/tracking')">
        <span class="step-num">4</span><span class="step-lbl">Seguimiento</span>
      </span>
    </div>

    <router-view />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useStore } from './store/index'
import { useCatalog } from './store/catalog'
import { useLanding } from './store/landing'
import ThemeToggle from './components/ThemeToggle.vue'
import { forceTheme } from './lib/theme'

const store = useStore()
const route = useRoute()

// Los pasos se muestran en el checkout y en el seguimiento recién creado (?new=1), no al consultar un pedido
const checkoutPaths = ['/design', '/order', '/payment', '/tracking']
const showSteps = computed(() => checkoutPaths.some(p => route.path.startsWith(p)) && (!route.path.startsWith('/tracking') || route.query.new === '1'))
const isDesign = computed(() => route.path.startsWith('/design'))
const isAdminArea = computed(() => route.path.startsWith('/admin'))

// El panel admin está diseñado en oscuro: no sigue la preferencia del cliente
watch(isAdminArea, v => forceTheme(v ? 'dark' : null), { immediate: true })

// Catálogo vigente (colores, tallas, precio, agotados) desde la hoja
const catalog = useCatalog()
const landing = useLanding()
onMounted(async () => {
  void landing.load() // portada (carrusel y diseños) desde Drive
  await catalog.load()
  store.setPrice(catalog.price)
  if (!catalog.colorActive(store.design.poloColor) && catalog.colors[0]) store.setPoloColor(catalog.colors[0].value)
})

function stepClass(path: string) {
  const idx = checkoutPaths.indexOf(path)
  const curIdx = checkoutPaths.findIndex(p => route.path.startsWith(p))
  if (idx === curIdx) return 'active'
  if (idx < curIdx) return 'done'
  return ''
}
</script>

<style scoped>
#polo-app { min-height: 100vh; min-height: 100dvh; display: flex; flex-direction: column; }
/* Diseño: el espacio de trabajo ocupa la pantalla; no hay scroll de página */
#polo-app.is-design { height: 100vh; height: 100dvh; min-height: 0; overflow: hidden; }
@media (max-width: 960px) { #polo-app.is-design .app-header { display: none; } }
/* Pasos: en pantallas pequeñas solo el paso actual muestra su nombre */
@media (max-width: 600px) { :deep(.step:not(.active) .step-lbl) { display: none; } :deep(.steps) { justify-content: center; padding: 10px 12px; } }
.header-nav { display: flex; gap: 20px; align-items: center; }
.nav-link {
  font-size: 14px; font-weight: 500; color: var(--txt2);
  transition: color 0.2s;
}
.nav-link:hover, .nav-link.router-link-active { color: var(--txt); }
.nav-link.admin-link { color: var(--pr); }
/* Cabecera compacta: caben logo, dos enlaces y el selector de tema en 360 px */
.header-nav { display: flex; align-items: center; gap: 4px; }
:deep(.nav-link) { white-space: nowrap; padding: 0 12px; min-height: 44px; display: inline-flex; align-items: center; }
@media (max-width: 520px) {
  .header-nav { gap: 0; }
  :deep(.nav-link) { font-size: 14px; padding: 0 8px; }
  :deep(.header-logo) { font-size: 18px; }
  .theme { width: 40px; height: 40px; margin-left: 4px; }
}
</style>
