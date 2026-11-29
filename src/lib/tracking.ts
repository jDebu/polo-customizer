import { normalizeRow, type AdminOrder } from './orderModel'

const URL_ = import.meta.env.VITE_SHEETS_URL ?? ''
export const trackingConfigured = !!URL_
export const ORDER_ID_RE = /^PP-[A-Z0-9]+-[A-Z0-9]{4}$/

/** Acepta lo que el cliente pegue: minúsculas, espacios, guiones largos. */
export const cleanId = (s: string) => s.toUpperCase().replace(/\s+/g, '').replace(/[–—−]/g, '-')

export type TrackResult =
  | { state: 'ok'; order: AdminOrder; reason: string }
  | { state: 'notfound'; message: string }
  | { state: 'error'; message: string }

export async function fetchTracking(id: string): Promise<TrackResult> {
  if (!URL_) return { state: 'error', message: 'El seguimiento en vivo no está disponible en este momento.' }
  let data: { ok?: boolean; error?: string; order?: Record<string, unknown> }
  try {
    const res = await fetch(`${URL_}?action=track&id=${encodeURIComponent(id)}&t=${Date.now()}`, { cache: 'no-store' })
    data = await res.json()
  } catch {
    return { state: 'error', message: 'No pudimos conectar. Revisa tu internet e inténtalo de nuevo.' }
  }
  if (data.ok && data.order) return { state: 'ok', order: normalizeRow(data.order), reason: String(data.order.reason ?? '') }
  const msg = String(data.error ?? '')
  if (/no encontramos/i.test(msg)) return { state: 'notfound', message: msg }
  return { state: 'error', message: msg || 'No pudimos consultar tu pedido ahora.' }
}

/* Últimos pedidos hechos en este dispositivo, para volver sin recordar el número */
const KEY = 'pp_recent_orders'
export interface Recent { id: string; at: number }
export function recentOrders(): Recent[] {
  try { return (JSON.parse(localStorage.getItem(KEY) ?? '[]') as Recent[]).filter(r => ORDER_ID_RE.test(r.id)).slice(0, 5) } catch { return [] }
}
export function rememberOrder(id: string) {
  try {
    const list = [{ id, at: Date.now() }, ...recentOrders().filter(r => r.id !== id)].slice(0, 5)
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch { /* sin almacenamiento */ }
}
export function forgetOrder(id: string) {
  try { localStorage.setItem(KEY, JSON.stringify(recentOrders().filter(r => r.id !== id))) } catch { /* nada */ }
}
