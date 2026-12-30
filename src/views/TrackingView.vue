<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Icon from '../components/Icon.vue'
import OrderLookup from '../components/OrderLookup.vue'
import { useStore } from '../store/index'
import type { AdminOrder, Status } from '../lib/orderModel'
import { fmtDateTime, money, timeAgo } from '../lib/orderModel'
import { ORDER_ID_RE, cleanId, fetchTracking, forgetOrder, rememberOrder, trackingConfigured } from '../lib/tracking'

const route = useRoute()
const router = useRouter()
const store = useStore()

const id = computed(() => cleanId(String(route.params.orderId ?? '')))
const isNew = computed(() => route.query.new === '1')
const valid = computed(() => ORDER_ID_RE.test(id.value))

const state = ref<'loading' | 'ok' | 'notfound' | 'error'>('loading')
const order = ref<AdminOrder | null>(null)
const reason = ref('')
const message = ref('')
const checkedAt = ref<Date | null>(null)
const refreshing = ref(false)
const paused = ref(false)
const announce = ref('')
const flash = ref(false)
const now = ref(new Date())

/* ── Consulta y actualización automática ─────────────────
 * Apps Script no permite conexiones largas, así que se consulta cada 60 s mientras la
 * pestaña está visible (cada 2 min si lleva 10 min sin cambios) y se detiene a los 30 min
 * sin novedades o cuando el pedido ya terminó. Al volver a la pestaña se revisa al instante. */
let timer = 0, tick = 0, lastChange = Date.now(), newRetries = 0
const FINAL: Status[] = ['delivered', 'rejected']
const isFinal = computed(() => !!order.value && FINAL.includes(order.value.status))

async function check(manual = false) {
  if (!valid.value || refreshing.value) return
  refreshing.value = true
  const r = await fetchTracking(id.value)
  refreshing.value = false
  checkedAt.value = new Date()
  if (r.state === 'ok') {
    const prev = order.value?.status
    order.value = r.order; reason.value = r.reason; state.value = 'ok'
    rememberOrder(id.value)
    if (prev && prev !== r.order.status) {
      lastChange = Date.now(); paused.value = false
      announce.value = `Tu pedido cambió a: ${STATUS_TITLE[r.order.status]}`
      flash.value = true; setTimeout(() => (flash.value = false), 2400)
    }
  } else if (r.state === 'notfound') {
    // Recién creado: la hoja puede tardar unos segundos en reflejarlo
    if (isNew.value && newRetries++ < 6) { setTimeout(() => check(), 4000); return }
    if (!order.value) { state.value = 'notfound'; message.value = r.message; forgetOrder(id.value) }
  } else if (!order.value) {
    state.value = 'error'; message.value = r.message
  } else if (manual) {
    message.value = r.message
  }
  schedule()
}

function schedule() {
  clearTimeout(timer)
  if (isFinal.value || document.hidden || state.value !== 'ok') return
  const idle = Date.now() - lastChange
  if (idle > 30 * 60e3) { paused.value = true; return }
  timer = window.setTimeout(() => check(), idle < 10 * 60e3 ? 60e3 : 120e3)
}
const onVisible = () => {
  if (document.hidden) { clearTimeout(timer); return }
  if (!checkedAt.value || Date.now() - checkedAt.value.getTime() > 20e3) check()
  else schedule()
}

function load() {
  clearTimeout(timer)
  order.value = null; reason.value = ''; message.value = ''; paused.value = false; newRetries = 0
  lastChange = Date.now()
  if (!valid.value) { state.value = id.value ? 'notfound' : 'loading'; if (id.value) message.value = 'Ese número de pedido no tiene el formato correcto.'; return }
  state.value = 'loading'
  void check()
}

onMounted(() => {
  load()
  document.addEventListener('visibilitychange', onVisible)
  tick = window.setInterval(() => (now.value = new Date()), 15000)
})
onBeforeUnmount(() => { clearTimeout(timer); clearInterval(tick); document.removeEventListener('visibilitychange', onVisible) })
watch(id, load)

/* ── Presentación ────────────────────────────────────── */
const STATUS_TITLE: Record<Status, string> = {
  pending_validation: 'Estamos validando tu pago', confirmed: 'Pago confirmado', in_production: 'Estamos estampando tu diseño',
  shipped: 'Tu pedido va en camino', delivered: 'Pedido entregado', rejected: 'No pudimos validar tu pago',
}
const STATUS_TEXT: Record<Status, string> = {
  pending_validation: 'Revisamos tu comprobante manualmente. Suele tomar menos de 1 hora en horario de atención.',
  confirmed: 'Recibimos tu pago. Tu pedido pasa a producción en breve.',
  in_production: 'Tu diseño ya está en producción. Te avisamos cuando salga a envío.',
  shipped: 'Salió con Olva Courier. El tiempo de entrega depende de tu zona.',
  delivered: 'Gracias por tu compra. Esperamos que lo disfrutes.',
  rejected: 'Algo no coincidió con el comprobante. Escríbenos y lo resolvemos.',
}
const TONE: Record<Status, 'wait' | 'ok' | 'go' | 'bad'> = {
  pending_validation: 'wait', confirmed: 'ok', in_production: 'go', shipped: 'go', delivered: 'ok', rejected: 'bad',
}
const ICON: Record<Status, string> = { pending_validation: 'clock', confirmed: 'check', in_production: 'shirt', shipped: 'truck', delivered: 'box', rejected: 'alert' }

const RANK: Record<Status, number> = { pending_validation: 1, confirmed: 2, in_production: 3, shipped: 4, delivered: 5, rejected: 0 }
const steps = computed(() => {
  const o = order.value
  const r = o ? RANK[o.status] : 1
  const st = (i: number) => (r > i ? 'done' : r === i ? 'now' : 'next')
  // `confirmed` ya validó el pago pero aún no entra a producción: el siguiente paso es el "actual" visualmente
  return [
    { k: 'rec', state: 'done', title: 'Pedido recibido', sub: o?.createdAt ? fmtDateTime(o.createdAt) : '' },
    { k: 'pay', state: st(1), title: r > 1 ? 'Pago validado' : 'Validando tu pago', sub: r > 1 ? '' : 'Suele tomar menos de 1 hora' },
    { k: 'prod', state: r === 2 ? 'next' : st(3), title: 'En producción', sub: 'Estampamos tu diseño' },
    { k: 'ship', state: st(4), title: 'Enviado', sub: 'Olva Courier · 2–5 días hábiles' },
    { k: 'del', state: r >= 5 ? 'done' : 'next', title: 'Entregado', sub: 'En la dirección indicada' },
  ]
})
const eta = computed(() => {
  const e = order.value?.estimatedDelivery
  if (!e || !/^\d{4}-\d{2}-\d{2}/.test(e)) return ''
  return new Date(`${e.slice(0, 10)}T12:00:00`).toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })
})
const lastCheck = computed(() => (checkedAt.value ? timeAgo(checkedAt.value, now.value) : '—'))

const copied = ref(false)
const link = computed(() => `${location.origin}${location.pathname}#/tracking/${id.value}`)
async function copy(text: string) {
  try { await navigator.clipboard.writeText(text); copied.value = true; setTimeout(() => (copied.value = false), 2000) } catch { /* sin permiso */ }
}
async function share() {
  if (navigator.share) { try { await navigator.share({ title: 'Mi pedido BubuShopia', url: link.value }); return } catch { /* cancelado */ } }
  await copy(link.value)
}
const telegram = computed(() => `https://t.me/poloprintpe?text=${encodeURIComponent(`Hola, consulto por mi pedido ${id.value}`)}`)
const newCart = () => { store.resetOrder(); router.push('/design') }
</script>

<template>
  <main class="tk">
    <div class="sr" role="status" aria-live="polite">{{ announce }}</div>

    <!-- Sin número: búsqueda -->
    <section v-if="!id" class="card lookup">
      <Icon name="search" :size="28" class="lic" />
      <h1>Sigue tu pedido</h1>
      <p>Escribe el número que te dimos al terminar tu compra. Lo ves aquí, sin iniciar sesión.</p>
      <OrderLookup autofocus />
    </section>

    <!-- Cargando -->
    <section v-else-if="state === 'loading'" class="card skel" aria-busy="true" aria-label="Cargando tu pedido">
      <div class="sk s1" /><div class="sk s2" /><div class="sk s3" />
      <p v-if="isNew" class="reg">Registrando tu pedido…</p>
    </section>

    <!-- No encontrado / error -->
    <section v-else-if="state === 'notfound' || state === 'error'" class="card lookup">
      <Icon name="alert" :size="28" class="lic bad" />
      <h1>{{ state === 'notfound' ? 'No encontramos ese pedido' : 'No pudimos consultar tu pedido' }}</h1>
      <p>{{ message }}</p>
      <button v-if="state === 'error'" class="btn btn-primary mb" @click="load">Reintentar</button>
      <OrderLookup :error="''" />
    </section>

    <!-- Pedido -->
    <template v-else-if="order">
      <header class="head">
        <p v-if="isNew" class="eyebrow ok"><Icon name="check" :size="16" /> ¡Pedido recibido! Guarda este número</p>
        <p v-else class="eyebrow">Seguimiento de pedido</p>
        <div class="idrow">
          <h1 class="oid">{{ order.id }}</h1>
          <button class="ic" :aria-label="copied ? 'Copiado' : 'Copiar número de pedido'" @click="copy(order.id)"><Icon :name="copied ? 'check' : 'copy'" :size="18" /></button>
        </div>
      </header>

      <section class="hero card" :class="[TONE[order.status], { flash }]" aria-labelledby="st-h">
        <span class="hic"><Icon :name="ICON[order.status]" :size="30" /></span>
        <div class="htx">
          <h2 id="st-h">{{ STATUS_TITLE[order.status] }}</h2>
          <p>{{ STATUS_TEXT[order.status] }}</p>
          <p v-if="order.status === 'rejected' && reason" class="why"><b>Motivo:</b> {{ reason }}</p>
          <p v-if="eta && order.status !== 'delivered' && order.status !== 'rejected'" class="eta"><Icon name="truck" :size="16" /> Entrega estimada: <b>{{ eta }}</b></p>
        </div>
      </section>

      <section v-if="order.status !== 'rejected'" class="card tl" aria-label="Avance del pedido">
        <ol>
          <li v-for="s in steps" :key="s.k" :class="s.state">
            <span class="dot" aria-hidden="true"><Icon v-if="s.state === 'done'" name="check" :size="16" /><i v-else-if="s.state === 'now'" /></span>
            <div class="tx">
              <p class="t">{{ s.title }}<span v-if="s.state === 'now'" class="sr"> (paso actual)</span></p>
              <p v-if="s.sub && s.state !== 'done' || (s.k === 'rec' && s.sub)" class="sb">{{ s.sub }}</p>
            </div>
          </li>
        </ol>
      </section>
      <section v-else class="card next">
        <h3>¿Qué hacemos ahora?</h3>
        <p>Envíanos tu comprobante correcto por Telegram con tu número de pedido y retomamos tu compra donde quedó.</p>
        <a :href="telegram" target="_blank" rel="noopener" class="btn btn-primary"><Icon name="external" :size="18" /> Escribir por Telegram</a>
      </section>

      <section v-if="order.lines.length" class="card sum" aria-label="Resumen del pedido">
        <h3>Tu pedido</h3>
        <ul>
          <template v-for="(l, i) in order.lines" :key="i">
            <li v-if="l.diseno && l.diseno !== order.lines[i - 1]?.diseno" class="dl">Diseño {{ l.diseno }}</li>
            <li><i :style="{ background: l.hex }" aria-hidden="true" /><span>{{ l.qty }} × {{ l.size }} · {{ l.colorName }}</span></li>
          </template>
        </ul>
        <p v-if="order.total" class="tt"><span>Total pagado</span><b>{{ money(order.total) }}</b></p>
        <p v-if="order.dept" class="dp">Envío a {{ order.dept }}</p>
      </section>

      <p class="live" :class="{ off: paused || isFinal }">
        <span v-if="!isFinal && !paused" class="pulse" aria-hidden="true" />
        <span v-if="isFinal">Este pedido ya terminó. Revisado {{ lastCheck }}.</span>
        <span v-else-if="paused">Pausamos la actualización automática. Revisado {{ lastCheck }}.</span>
        <span v-else>Se actualiza solo · revisado {{ lastCheck }}</span>
        <button class="rf" :disabled="refreshing" @click="check(true)"><Icon name="reset" :size="15" :class="{ sp: refreshing }" /> Actualizar</button>
      </p>
      <p v-if="message && state === 'ok'" class="warn" role="alert">{{ message }}</p>

      <div class="acts">
        <a :href="telegram" target="_blank" rel="noopener" class="btn btn-ghost">Consultar por Telegram</a>
        <button class="btn btn-ghost" @click="share"><Icon name="copy" :size="16" /> {{ copied ? 'Enlace copiado' : 'Compartir seguimiento' }}</button>
      </div>
      <div class="more">
        <button class="btn btn-primary" @click="newCart"><Icon name="shirt" :size="18" /> Crear otro polo</button>
        <router-link to="/tracking" class="lnk">Buscar otro pedido</router-link>
      </div>
    </template>
  </main>
</template>

<style scoped>
.tk { max-width: 600px; margin: 0 auto; padding: 28px 16px 64px; display: flex; flex-direction: column; gap: 14px; }
.card { background: var(--bg2); border: 1px solid var(--bd); border-radius: var(--radius-lg); padding: 20px; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
.lookup { text-align: center; display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 32px 22px; }
.lookup :deep(.ol) { text-align: left; margin-top: 8px; max-width: 460px; width: 100%; }
.lic { color: var(--pr); } .lic.bad { color: var(--err); }
.lookup h1 { font-size: 24px; }
.lookup p { max-width: 42ch; }
.mb { margin-bottom: 8px; }

.skel { display: flex; flex-direction: column; gap: 12px; }
.sk { border-radius: 10px; background: linear-gradient(90deg, var(--bg3) 25%, var(--bd) 50%, var(--bg3) 75%); background-size: 200% 100%; animation: sh 1.4s infinite; }
.s1 { height: 28px; width: 60%; } .s2 { height: 96px; } .s3 { height: 160px; }
.reg { text-align: center; font-size: 13px; }
@keyframes sh { to { background-position: -200% 0; } }

.head { text-align: center; padding-top: 6px; }
.eyebrow { font-size: 13px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: var(--txt2); }
.eyebrow.ok { display: inline-flex; align-items: center; gap: 6px; color: var(--ok); text-transform: none; font-size: 15px; letter-spacing: 0; }
.idrow { display: flex; align-items: center; justify-content: center; gap: 4px; margin-top: 4px; }
.oid { font-family: ui-monospace, 'SF Mono', Menlo, monospace; font-size: clamp(18px, 5.4vw, 26px); letter-spacing: .02em; line-height: 1.2; overflow-wrap: anywhere; color: var(--txt); }
.ic { width: 44px; height: 44px; border: none; background: transparent; color: var(--txt2); border-radius: 10px; display: inline-flex; align-items: center; justify-content: center; }
.ic:hover { background: var(--bg3); color: var(--txt); }

.hero { display: grid; grid-template-columns: 56px 1fr; gap: 14px; align-items: start; border-width: 1px; }
.hic { width: 56px; height: 56px; border-radius: 16px; display: inline-flex; align-items: center; justify-content: center; }
.htx h2 { font-size: 20px; line-height: 1.25; margin-bottom: 4px; }
.htx p { font-size: 14.5px; }
.why, .eta { margin-top: 8px; color: var(--txt); }
.eta { display: flex; align-items: center; gap: 6px; }
.hero.wait { border-color: color-mix(in srgb, var(--warn) 45%, transparent); background: color-mix(in srgb, var(--warn) 9%, var(--bg2)); }
.hero.wait .hic { background: color-mix(in srgb, var(--warn) 20%, transparent); color: var(--warn); }
.hero.ok { border-color: color-mix(in srgb, var(--ok) 45%, transparent); background: color-mix(in srgb, var(--ok) 8%, var(--bg2)); }
.hero.ok .hic { background: color-mix(in srgb, var(--ok) 20%, transparent); color: var(--ok); }
.hero.go { border-color: color-mix(in srgb, var(--pr) 45%, transparent); background: color-mix(in srgb, var(--pr) 8%, var(--bg2)); }
.hero.go .hic { background: color-mix(in srgb, var(--pr) 20%, transparent); color: var(--pr-text); }
.hero.bad { border-color: color-mix(in srgb, var(--err) 50%, transparent); background: color-mix(in srgb, var(--err) 8%, var(--bg2)); }
.hero.bad .hic { background: color-mix(in srgb, var(--err) 20%, transparent); color: var(--err); }
.hero.flash { animation: flash 2.4s ease; }
@keyframes flash { 0%, 100% { box-shadow: none; } 20%, 60% { box-shadow: 0 0 0 4px color-mix(in srgb, var(--pr) 35%, transparent); } }

.tl ol { list-style: none; margin: 0; padding: 0; }
.tl li { position: relative; display: grid; grid-template-columns: 32px 1fr; gap: 14px; padding-bottom: 20px; }
.tl li:last-child { padding-bottom: 0; }
.tl li:not(:last-child)::before { content: ''; position: absolute; left: 15px; top: 32px; bottom: 0; width: 2px; background: var(--bd2); }
.tl li.done:not(:last-child)::before { background: var(--ok); }
.dot { width: 32px; height: 32px; border-radius: 50%; border: 2px solid var(--bd2); background: var(--bg2); display: inline-flex; align-items: center; justify-content: center; color: var(--txt3); }
.tl .done .dot { background: var(--ok); border-color: var(--ok); color: var(--on-ok); }
.tl .now .dot { border-color: var(--pr); }
.tl .now .dot i { width: 12px; height: 12px; border-radius: 50%; background: var(--pr); animation: pulse 1.4s ease-in-out infinite; }
.tx { padding-top: 4px; }
.t { font-weight: 700; color: var(--txt); line-height: 1.3; }
.tl .next .t { color: var(--txt3); font-weight: 600; }
.sb { font-size: 13px; color: var(--txt2); }
.tl .next .sb { color: var(--txt3); }
@keyframes pulse { 50% { transform: scale(1.35); opacity: .6; } }

.next h3, .sum h3 { font-size: 15px; margin-bottom: 8px; }
.next .btn { margin-top: 12px; min-height: 48px; gap: 8px; }
.sum ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.sum li { display: flex; align-items: center; gap: 10px; font-size: 15px; color: var(--txt); }
.sum li i { width: 16px; height: 16px; border-radius: 50%; border: 1px solid var(--bd2); flex-shrink: 0; }
.sum .dl { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .07em; color: var(--txt3); margin-top: 4px; }
.tt { display: flex; justify-content: space-between; margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--bd); color: var(--txt2); }
.tt b { font-size: 18px; color: var(--txt); font-variant-numeric: tabular-nums; }
.dp { font-size: 13px; margin-top: 6px; }

.live { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 4px 10px; font-size: 13px; text-align: center; }
.pulse { width: 8px; height: 8px; border-radius: 50%; background: var(--ok); animation: pulse 1.6s ease-in-out infinite; }
.rf { display: inline-flex; align-items: center; gap: 6px; min-height: 40px; padding: 0 10px; border: none; background: transparent; color: var(--pr-text); font-size: 13px; font-weight: 600; }
.rf:disabled { opacity: .6; }
.sp { animation: spin .8s linear infinite; }
.warn { text-align: center; color: var(--warn); font-size: 13px; }
.acts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.acts .btn { min-height: 48px; font-size: 14px; white-space: normal; text-align: center; }
.more { display: flex; flex-direction: column; align-items: center; gap: 4px; margin-top: 8px; }
.more .btn { min-height: 52px; width: 100%; gap: 8px; }
.lnk { min-height: 44px; display: inline-flex; align-items: center; color: var(--pr-text); font-size: 14px; text-decoration: underline; text-underline-offset: 3px; }
.ic:focus-visible, .rf:focus-visible, .lnk:focus-visible { outline: 2px solid var(--ac); outline-offset: 2px; }
@media (max-width: 420px) { .acts { grid-template-columns: 1fr; } }
@media (prefers-reduced-motion: reduce) { .sk, .pulse, .tl .now .dot i, .sp, .hero.flash { animation: none; } }
</style>
