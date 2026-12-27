import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { POPULAR_DESIGNS } from '../data/catalog'
import type { PopularDesign } from './types'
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
  const slides = Array.isArray(raw.slides)
    ? raw.slides
        .filter(s => s && typeof s === 'object' && str(s.src))
        .slice(0, 8)
        .map((s, i) => ({
          key: str(s.key, 40) || `slide-${i + 1}`,
          src: String(s.src),
          caption: str(s.caption, 60),
          sub: str(s.sub, 80),
        }))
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

export const useLanding = defineStore('landing', () => {
  const data = ref<LandingData>(defaultLanding())

  // Arranque inmediato con lo último guardado en el navegador.
  try {
    const cached = localStorage.getItem(CACHE_KEY)
    if (cached) data.value = sanitize(JSON.parse(cached))
  } catch { /* sin caché */ }

  /** Aplica el contenido y lo deja en la caché local. Devuelve false si no cabe en localStorage. */
  function commit(d: LandingData): boolean {
    const clean = sanitize({ ...d, updatedAt: new Date().toISOString() })
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(clean))
    } catch {
      return false
    }
    data.value = clean
    return true
  }

  function reset() {
    data.value = defaultLanding()
    try { localStorage.removeItem(CACHE_KEY) } catch { /* noop */ }
  }

  const slides = computed(() => data.value.slides)
  const designs = computed(() => data.value.designs)

  return { data, slides, designs, commit, reset }
})
