import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { POPULAR_DESIGNS } from '../data/catalog'
import type { PopularDesign } from './types'
import { driveEnabled, fetchLandingRemote, saveLandingRemote, uploadLandingImage } from '../lib/drive'
import imgMascota from '../assets/hero/mascota.jpg'
import imgGemelos from '../assets/hero/gemelos.jpg'
import imgRockero from '../assets/hero/rockero.jpg'
import imgAbuelos from '../assets/hero/abuelos.jpg'

const CACHE_KEY = 'pp_landing_v1'

export interface HeroSlide {
  key: string
  src: string
  caption: string
  sub: string
}

export interface LandingData {
  slides: HeroSlide[]
  designs: PopularDesign[]
  updatedAt?: string
}

const BASE = import.meta.env.BASE_URL
const asset = (u: string) => (u.startsWith('/') && !u.startsWith('//') && !u.startsWith(BASE) ? BASE + u.slice(1) : u)
const unasset = (u: string) => (BASE !== '/' && u.startsWith(BASE) ? '/' + u.slice(BASE.length) : u)
const DEFAULT_PREFIX = 'default:'

export function defaultLanding(): LandingData {
  return {
    slides: [
      { key: 'mascota', src: imgMascota, caption: 'Su mejor amigo, cerca del pecho', sub: 'la foto de tu mascota estampada en tu polo' },
      { key: 'gemelos', src: imgGemelos, caption: 'El doble de amor', sub: 'sus gemelos en el polo de papá' },
      { key: 'rockero', src: imgRockero, caption: 'Tu banda, tu piel', sub: 'el logo de tu banda favorita' },
      { key: 'abuelos', src: imgAbuelos, caption: 'Abrazos que no se olvidan', sub: 'los abuelos en el polo de su nieto' },
    ],
    designs: POPULAR_DESIGNS.map(d => ({ ...d, thumbnailUrl: asset(d.thumbnailUrl), designUrl: asset(d.designUrl), tags: [...d.tags] })),
  }
}

const str = (v: unknown, max = 80) => String(v ?? '').trim().slice(0, max)

/** Acepta solo lo que esperamos; si el admin deja listas vacías se vuelve a los defaults. */
export function sanitize(raw: Partial<LandingData> | null | undefined): LandingData {
  const d = defaultLanding()
  if (!raw) return d
  const defaultSrc = (k: string) => d.slides.find(s => s.key === k)?.src
  const slides = Array.isArray(raw.slides)
    ? raw.slides
        .filter(s => s && typeof s === 'object' && str(s.src, 4000))
        .slice(0, 8)
        .map((s, i) => ({
          key: str(s.key, 40) || `slide-${i + 1}`,
          // «default:mascota» = foto incluida en el build (su nombre con hash cambia en cada despliegue)
          src: String(s.src).startsWith(DEFAULT_PREFIX) ? (defaultSrc(String(s.src).slice(DEFAULT_PREFIX.length)) ?? '') : String(s.src),
          caption: str(s.caption, 60),
          sub: str(s.sub, 80),
        }))
        .filter(s => s.src)
    : []
  const designs = Array.isArray(raw.designs)
    ? raw.designs
        .filter(x => x && typeof x === 'object' && str(x.designUrl))
        .slice(0, 12)
        .map((x, i): PopularDesign => ({
          id: str(x.id, 40) || `diseno-${i + 1}`,
          name: str(x.name, 60) || 'Diseño',
          thumbnailUrl: asset(String(!x.thumbnailUrl || x.thumbnailUrl.startsWith('data:') ? x.designUrl : x.thumbnailUrl)),
          designUrl: asset(String(x.designUrl)),
          tags: Array.isArray(x.tags) ? x.tags.map(t => str(t, 20)).filter(Boolean).slice(0, 4) : [],
          poloColor: x.poloColor === 'dark' ? 'dark' : 'light',
        }))
    : []
  return {
    slides: slides.length ? slides : d.slides,
    designs: designs.length ? designs : d.designs,
    updatedAt: raw.updatedAt,
  }
}

/** Forma que se guarda (Drive y caché): sin rutas con hash ni prefijo de despliegue. */
function serialize(d: LandingData): LandingData {
  const defaults = defaultLanding()
  return {
    ...d,
    slides: d.slides.map(s => {
      const isDefault = defaults.slides.some(x => x.key === s.key && x.src === s.src)
      return { ...s, src: isDefault ? DEFAULT_PREFIX + s.key : s.src }
    }),
    designs: d.designs.map(x => ({ ...x, designUrl: unasset(x.designUrl), thumbnailUrl: unasset(x.thumbnailUrl) })),
  }
}

export const useLanding = defineStore('landing', () => {
  const data = ref<LandingData>(defaultLanding())
  const loaded = ref(false)

  // Arranque inmediato con lo último guardado en el navegador.
  try {
    const cached = localStorage.getItem(CACHE_KEY)
    if (cached) data.value = sanitize(JSON.parse(cached))
  } catch { /* sin caché */ }

  /** Aplica el contenido y lo deja en la caché local. Devuelve false si no cabe en localStorage. */
  function commit(d: LandingData): boolean {
    const clean = sanitize({ ...d, updatedAt: new Date().toISOString() })
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(serialize(clean)))
    } catch {
      return false
    }
    data.value = clean
    return true
  }

  /** Lo vigente en Drive (carpeta Portada). Sin Drive o sin publicación previa, se queda lo local/defaults. */
  async function load() {
    const remote = await fetchLandingRemote()
    if (remote) {
      const clean = sanitize(remote as Partial<LandingData>)
      data.value = clean
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(serialize(clean))) } catch { /* cuota */ }
    }
    loaded.value = true
  }

  /**
   * Publica en Drive: sube a Portada/ las imágenes nuevas (data URL), guarda landing.json y aplica el resultado.
   * Lanza Error con mensaje legible si falla; no toca nada en ese caso.
   */
  async function publish(d: LandingData, adminToken: string, onProgress?: (done: number, total: number) => void): Promise<void> {
    if (!driveEnabled) throw new Error('Falta VITE_DRIVE_URL: sin Drive no se puede publicar para todos')
    const next = sanitize(JSON.parse(JSON.stringify(d)) as LandingData)
    const jobs: { set: (u: string) => void; src: string; name: string }[] = []
    next.slides.forEach(s => { if (s.src.startsWith('data:')) jobs.push({ src: s.src, name: `slide-${s.key}`, set: u => { s.src = u } }) })
    next.designs.forEach(x => {
      if (x.designUrl.startsWith('data:')) jobs.push({ src: x.designUrl, name: `diseno-${x.id}`, set: u => { x.designUrl = u; x.thumbnailUrl = u } })
    })
    let done = 0
    onProgress?.(0, jobs.length + 1)
    for (const j of jobs) {
      j.set(await uploadLandingImage(adminToken, `${j.name}-${Date.now().toString(36)}`, j.src))
      onProgress?.(++done, jobs.length + 1)
    }
    await saveLandingRemote(adminToken, serialize(next))
    onProgress?.(jobs.length + 1, jobs.length + 1)
    if (!commit(next)) data.value = sanitize(next) // la caché local no es esencial: Drive ya tiene todo
  }

  function reset() {
    data.value = defaultLanding()
    try { localStorage.removeItem(CACHE_KEY) } catch { /* noop */ }
  }

  const slides = computed(() => data.value.slides)
  const designs = computed(() => data.value.designs)

  return { data, loaded, slides, designs, commit, load, publish, reset }
})
