import type { PopularDesign } from '../store/types'

export interface DeliveryRate {
  tier: string
  departments: string[]
  rate: number
}

export const POPULAR_DESIGNS: PopularDesign[] = [
  {
    id: 'cristian-maiden',
    name: 'Cristian Maiden — Run For Your Lives',
    thumbnailUrl: '/designs/cristian-maiden.jpg',
    designUrl: '/designs/cristian-maiden.jpg',
    tags: ['viral', 'tiktok', 'lima'],
    poloColor: 'dark',
  },
  {
    id: 'shiba-feliz',
    name: 'Shiba Feliz',
    thumbnailUrl: '/designs/shiba.jpg',
    designUrl: '/designs/shiba.jpg',
    tags: ['mascota', 'cute', 'perro'],
  },
  {
    id: 'anime',
    name: 'The besto friendos',
    thumbnailUrl: '/designs/besto_jjk.jpg',
    designUrl: '/designs/besto_jjk.jpg',
    tags: ['anime', 'funny', 'friends'],
  },
  {
    id: 'michi-curioso',
    name: 'Gato gamer',
    thumbnailUrl: '/designs/gato_cola.jpg',
    designUrl: '/designs/gato_cola.jpg',
    tags: ['gato', 'kawaii', 'cute'],
  },
  {
    id: 'astro-zen',
    name: 'Astronauta Zen',
    thumbnailUrl: '/designs/astro-neon.jpg',
    designUrl: '/designs/astro-neon.jpg',
    tags: ['neón', 'espacio', 'arte'],
    poloColor: 'dark',
  },
  {
    id: 'cyber-glow',
    name: 'Cyber Glow',
    thumbnailUrl: '/designs/cyber-neon.jpg',
    designUrl: '/designs/cyber-neon.jpg',
    tags: ['neón', 'futurista', 'gamer'],
    poloColor: 'dark',
  },
]

export const DELIVERY_RATES: DeliveryRate[] = [
  {
    tier: 'Lima Metropolitana',
    departments: ['Lima', 'Callao'],
    rate: 15,
  },
  {
    tier: 'Lima Provincia',
    departments: ['Lima Provincia'],
    rate: 18,
  },
  {
    tier: 'Costa Norte',
    departments: ['Áncash', 'La Libertad', 'Lambayeque', 'Piura', 'Tumbes'],
    rate: 23,
  },
  {
    tier: 'Costa Sur',
    departments: ['Ica', 'Arequipa', 'Moquegua', 'Tacna'],
    rate: 23,
  },
  {
    tier: 'Sierra Centro',
    departments: ['Junín', 'Huancavelica', 'Pasco', 'Huánuco'],
    rate: 27,
  },
  {
    tier: 'Sierra Norte',
    departments: ['Cajamarca', 'Amazonas', 'San Martín'],
    rate: 29,
  },
  {
    tier: 'Sierra Sur',
    departments: ['Cusco', 'Puno', 'Apurímac', 'Ayacucho'],
    rate: 32,
  },
  {
    tier: 'Oriente',
    departments: ['Loreto', 'Ucayali', 'Madre de Dios'],
    rate: 42,
  },
]

export const ALL_DEPARTMENTS = DELIVERY_RATES.flatMap(r => r.departments).sort()

import { reactive } from 'vue'

export interface PoloColor { label: string; value: string; active?: boolean }

export const DEFAULT_COLORS: PoloColor[] = [
  { label: 'Blanco',   value: '#ffffff' },
  { label: 'Negro',    value: '#111111' },
  { label: 'Azul marino', value: '#1a2a4a' },
  { label: 'Rojo',     value: '#cc2222' },
  { label: 'Verde',    value: '#1a5c2a' },
  { label: 'Amarillo', value: '#f0c020' },
  { label: 'Gris',     value: '#888888' },
  { label: 'Granate',  value: '#7a1a2a' },
]

/**
 * Lista viva de colores: la tienda la reemplaza con lo que defina el admin (store/catalog.ts).
 * Los selectores usan solo los `active !== false`; las búsquedas de nombre usan todos
 * (así los pedidos antiguos conservan su color aunque se desactive).
 */
export const POLO_COLORS: PoloColor[] = reactive(DEFAULT_COLORS.map(c => ({ ...c, active: true })))

export const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const
export const PRICE_PER_UNIT = 45
