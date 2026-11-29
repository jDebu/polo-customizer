import { computed, ref, watch } from 'vue'

export type Theme = 'dark' | 'light'
const KEY = 'pp_theme'

function saved(): Theme {
  try { return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark' } catch { return 'dark' }
}

/** Preferencia del cliente. Oscuro por defecto; el claro es opcional. */
export const theme = ref<Theme>(saved())
/** Zonas que no soportan el tema claro (el panel admin) lo fuerzan sin tocar la preferencia. */
const forced = ref<Theme | null>(null)
export const activeTheme = computed<Theme>(() => forced.value ?? theme.value)

watch(activeTheme, t => {
  document.documentElement.dataset.theme = t
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'light' ? '#f6f5f2' : '#0d0d0d')
}, { immediate: true })

export function toggleTheme() {
  theme.value = theme.value === 'dark' ? 'light' : 'dark'
  try { localStorage.setItem(KEY, theme.value) } catch { /* sin almacenamiento */ }
}
export const forceTheme = (t: Theme | null) => { forced.value = t }
