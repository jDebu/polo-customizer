<template>
  <div class="landing">

    <!-- Hero -->
    <section class="hero">
      <div class="hero-bg">
        <div class="hero-glow-r" />
        <div class="hero-glow-g" />
      </div>
      <div class="container hero-content">
        <div class="hero-text">
          <div class="hero-eyebrow">🔥 Estampado de alta calidad</div>
          <h1>Diseña tu polo<br/><span class="red">único.</span></h1>
          <p>
            Sube tu imagen, posiciónala en 3D sobre el polo y recíbelo en casa.
            Envío a todo el Perú · Yape y Plin.
          </p>
          <div class="hero-cta">
            <router-link to="/design" class="btn btn-primary btn-lg">
              🎨 Crear mi polo ahora
            </router-link>
            <a href="#designs" class="btn btn-ghost btn-lg">Ver diseños populares</a>
          </div>
          <div class="hero-stats">
            <div class="stat"><span>⚡</span> Envío express Lima</div>
            <div class="stat"><span>🛡️</span> 100% seguro</div>
            <div class="stat"><span>🎨</span> Calidad premium</div>
          </div>
        </div>
        <div class="hero-preview">
          <div class="hcarousel" @mouseenter="pauseSlides()" @mouseleave="resumeSlides()">
            <div
              v-for="(s, i) in slides" :key="s.key"
              class="hslide" :class="{ active: i === curI }"
            >
              <img :src="s.src" :alt="s.caption" />
              <div class="hslide-cap">
                <b>{{ s.caption }}</b>
                <span>{{ s.sub }}</span>
              </div>
            </div>

            <!-- Mini polo: la foto del slide impresa en el pecho -->
            <div class="polo-card" aria-hidden="true">
              <svg viewBox="-40 -4 80 80">
                <defs>
                  <clipPath id="pc-clip"><rect x="-18" y="14" width="36" height="48" rx="1" /></clipPath>
                </defs>
                <!-- Silueta real del molde (mangas + torso) -->
                <path :d="poloPath" fill="#eceef2" stroke="#bfc4cf" stroke-width="1"/>
                <!-- Foto estampada en la zona máx. 36×48 cm (top: 14 cm) -->
                <image
                  v-if="slides.length"
                  :href="slides[curI].src" :xlink:href="slides[curI].src"
                  x="-18" y="14" width="36" height="48"
                  clip-path="url(#pc-clip)" preserveAspectRatio="xMidYMid slice"
                />
                <!-- Cuello rib -->
                <path :d="collarPath" fill="#d4d8e2" stroke="#bfc4cf" stroke-width="0.6"/>
                <!-- Placket + botones -->
                <line x1="0" y1="11.5" x2="0" y2="20" stroke="#bfc4cf" stroke-width="0.8"/>
                <circle cx="0" cy="14" r="0.7" fill="#bfc4cf"/>
                <circle cx="0" cy="17.5" r="0.7" fill="#bfc4cf"/>
              </svg>
              <div class="pc-tag"><i>✺</i> tu foto → tu polo</div>
            </div>

            <div class="hdots">
              <button
                v-for="(s, i) in slides" :key="'d' + i"
                :class="{ on: i === curI }"
                :aria-label="'Ver foto ' + (i + 1)"
                @click="go(i)"
              />
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Seguimiento de pedido -->
    <section class="track-section" id="seguimiento" aria-labelledby="trk-h">
      <div class="container track-inner">
        <div>
          <h2 id="trk-h">¿Ya hiciste tu pedido?</h2>
          <p>Mira en qué paso va: validación del pago, producción y envío. Solo necesitas tu número de pedido.</p>
        </div>
        <OrderLookup />
      </div>
    </section>

    <!-- Features bar -->
    <section class="features-bar">
      <div class="container features-grid">
        <div class="feature">
          <span class="f-icon">📐</span>
          <div>
            <div class="f-title">Visor 3D</div>
            <div class="f-desc">Rota y mueve tu diseño en tiempo real</div>
          </div>
        </div>
        <div class="feature">
          <span class="f-icon">🚚</span>
          <div>
            <div class="f-title">Envío Lima S/15</div>
            <div class="f-desc">Olva Courier, cobertura nacional</div>
          </div>
        </div>
        <div class="feature">
          <span class="f-icon">📱</span>
          <div>
            <div class="f-title">Paga con Yape/Plin</div>
            <div class="f-desc">Rápido, seguro y sin comisión</div>
          </div>
        </div>
        <div class="feature">
          <span class="f-icon">✅</span>
          <div>
            <div class="f-title">Confirmación inmediata</div>
            <div class="f-desc">Te avisamos por Telegram en minutos</div>
          </div>
        </div>
      </div>
    </section>

    <!-- Popular designs -->
    <section class="designs-section" id="designs">
      <div class="container">
        <div class="section-header">
          <h2>Diseños populares</h2>
          <p>Selecciona uno y personaliza el polo directamente</p>
        </div>
        <div class="designs-grid">
          <div
            v-for="d in store.popularDesigns"
            :key="d.id"
            class="design-card card card-hover"
            @click="pickDesign(d.id, d.designUrl, d.thumbnailUrl)"
          >
            <div class="design-thumb">
              <svg viewBox="-40 -4 80 80" class="design-polo" role="img" :aria-label="'Polo ' + d.name">
                <defs>
                  <clipPath :id="'dc-' + d.id">
                    <rect x="-18" y="14" width="36" height="48" rx="1" />
                  </clipPath>
                </defs>
                <path :d="poloPath" :fill="d.poloColor === 'dark' ? '#272b35' : '#eceef2'" :stroke="d.poloColor === 'dark' ? '#14161c' : '#bfc4cf'" stroke-width="1"/>
                <image
                  :href="d.designUrl"
                  x="-18" y="14" width="36" height="48"
                  :clip-path="'url(#dc-' + d.id + ')'" preserveAspectRatio="xMidYMid slice"
                />
                <path :d="collarPath" :fill="d.poloColor === 'dark' ? '#191c24' : '#d4d8e2'" :stroke="d.poloColor === 'dark' ? '#14161c' : '#bfc4cf'" stroke-width="0.6"/>
                <line x1="0" y1="11.5" x2="0" y2="20" :stroke="d.poloColor === 'dark' ? '#14161c' : '#bfc4cf'" stroke-width="0.8"/>
                <circle cx="0" cy="14" r="0.7" :fill="d.poloColor === 'dark' ? '#14161c' : '#bfc4cf'"/>
                <circle cx="0" cy="17.5" r="0.7" :fill="d.poloColor === 'dark' ? '#14161c' : '#bfc4cf'"/>
              </svg>
              <div class="design-overlay">
                <span>Usar este diseño →</span>
              </div>
            </div>
            <div class="design-info">
              <span class="design-name">{{ d.name }}</span>
              <div class="design-tags">
                <span v-for="t in d.tags.slice(0,3)" :key="t" class="tag">{{ t }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- TikTok inspiration -->
    <section class="tiktok-section">
      <div class="container">
        <div class="section-header">
          <h2>Viral en TikTok 🔥</h2>
          <p>Estos diseños están arrasando — úsalos o inspírate</p>
        </div>
        <div class="tiktok-grid">
          <div class="tiktok-embed card">
            <div class="ttplayer" @click="ttPlaying = !ttPlaying">
              <video
                ref="ttVideo"
                :src="ttSrc"
                loop playsinline preload="metadata"
                @click.stop="ttPlaying = !ttPlaying"
              />
              <div v-if="!ttPlaying" class="tt-play">
                <span>▶</span>
              </div>

              <!-- Stats rail estilo TikTok -->
              <div class="tt-stats" @click.stop>
                <div class="tt-stat">
                  <span class="tt-stat-ic">❤️</span>
                  <b>{{ ttStats.likes }}</b>
                </div>
                <div class="tt-stat">
                  <span class="tt-stat-ic">💬</span>
                  <b>{{ ttStats.comments }}</b>
                </div>
                <div class="tt-stat">
                  <span class="tt-stat-ic">↗️</span>
                  <b>{{ ttStats.shares }}</b>
                </div>
              </div>

              <!-- Caption inferior -->
              <div class="tt-cap" @click.stop>
                <b>@chevichenk</b>
                <p>Polo Cristian Maiden 🔥</p>
                <a
                  href="https://www.tiktok.com/@chevichenk/video/7698177491541839120"
                  target="_blank" rel="noopener"
                  class="tt-link"
                >Ver en TikTok ↗</a>
              </div>
            </div>
          </div>
          <div class="tiktok-info">
            <h3>¿Viste algo que quieres en tu polo?</h3>
            <p>
              Puedes subir capturas, screenshots de TikTok, fotos de arte o cualquier
              imagen en alta resolución. Nuestro equipo revisa cada pedido para
              garantizar la calidad del estampado.
            </p>
            <ul class="tips-list">
              <li>✓ Mínimo recomendado: 1200 × 1200 px</li>
              <li>✓ Formato: JPG, PNG o WebP</li>
              <li>✓ Fondo transparente (PNG) para mejor resultado</li>
              <li>✓ Colores vibrantes para stampado por calor</li>
            </ul>
            <router-link to="/design" class="btn btn-primary mt-16">
              Empezar mi diseño →
            </router-link>
          </div>
        </div>
      </div>
    </section>

    <!-- CTA final -->
    <section class="cta-section">
      <div class="container text-center">
        <h2>¿Listo para crear tu polo?</h2>
        <p class="mt-8">Solo 4 pasos: diseña → elige talla → paga → recibe.</p>
        <router-link to="/design" class="btn btn-accent btn-lg mt-24">
          🎨 Diseñar ahora — es gratis
        </router-link>
      </div>
    </section>

    <footer class="lf">
      <span>© BubuShopia · Estampado a pedido</span>
      <router-link to="/tracking">Seguimiento de pedido</router-link>
      <router-link to="/admin/login" class="adm">Acceso administrador</router-link>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import OrderLookup from '../components/OrderLookup.vue'
import { useRouter } from 'vue-router'
import { useStore } from '../store/index'
import { bodyOutline } from '../data/molds'
import { useLanding } from '../store/landing'

const store = useStore()
const landing = useLanding()
const router = useRouter()

// Silueta del polo: la misma que usa el editor 2D (talla M, vista frontal)
const poloPath = bodyOutline('M', 'front')
// Cuello tipo polo: banda sobre el cuello del outline (drop 11.5 cm en talla M)
const collarPath = [
  'M -10 0',
  'C -10 8.28 -5.5 11.5 0 11.5',
  'C 5.5 11.5 10 8.28 10 0',
  'L 10.8 -1.4',
  'C 10.8 6.3 6.2 9.4 0 9.4',
  'C -6.2 9.4 -10.8 6.3 -10.8 -1.4',
  'Z',
].join(' ')

// ── Hero carousel (administrable desde el panel) ──────
const slides = computed(() => landing.slides)
const cur = ref(0)
const curI = computed(() => Math.min(cur.value, Math.max(0, slides.value.length - 1)))
let timer: ReturnType<typeof setInterval> | undefined

function tick() { const n = slides.value.length; if (n) cur.value = (cur.value + 1) % n }
function pauseSlides() { if (timer) { clearInterval(timer); timer = undefined } }
function resumeSlides() { if (!timer) timer = setInterval(tick, 5000) }
function go(i: number) { cur.value = i; pauseSlides(); resumeSlides() }

onMounted(resumeSlides)
onUnmounted(() => { pauseSlides(); ttVideo.value?.pause() })

// ── TikTok video card (video local) ────────────────────
const ttVideo = ref<HTMLVideoElement>()
const ttSrc = `${import.meta.env.BASE_URL}viral_tiktok/cristian-maiden.mp4`
const _ttPlaying = ref(false)
const ttPlaying = computed({
  get: () => _ttPlaying.value,
  set(v) {
    _ttPlaying.value = v
    const el = ttVideo.value
    // El clic es el gesto del usuario: permite reproducir con sonido
    if (el) { v ? (el.muted = false, void el.play()) : el.pause() }
  },
})
// Stats de muestra (sin API pública gratuita de TikTok para estos datos)
const ttStats = { likes: '10.9K', comments: '266', shares: '4243' }

function pickDesign(id: string, designUrl: string, _thumb: string) {
  store.setPopularDesign(id, designUrl)
  router.push('/design')
}

</script>

<style scoped>
/* ── Hero ──────────────────────────────────────────────── */
.hero {
  position: relative; overflow: hidden;
  padding: 80px 0 60px;
  min-height: 90vh; display: flex; align-items: center;
}
.hero-bg {
  position: absolute; inset: 0; pointer-events: none;
}
.hero-glow-r {
  position: absolute; width: 600px; height: 600px;
  background: radial-gradient(circle, rgba(47,95,232,0.20) 0%, transparent 70%);
  top: -100px; right: -100px; border-radius: 50%;
}
.hero-glow-g {
  position: absolute; width: 400px; height: 400px;
  background: radial-gradient(circle, rgba(34,255,122,0.1) 0%, transparent 70%);
  bottom: -50px; left: -50px; border-radius: 50%;
}
.hero-content {
  display: grid; grid-template-columns: 1fr 1fr; gap: 60px; align-items: center;
  position: relative; z-index: 1;
}
.hero-eyebrow {
  font-size: 13px; font-weight: 600; color: var(--pr-text);
  letter-spacing: 0.08em; text-transform: uppercase;
  margin-bottom: 16px;
}
.hero-text h1 { margin-bottom: 20px; }
.hero-text p { font-size: 17px; margin-bottom: 32px; color: var(--txt2); max-width: 440px; }
.hero-cta { display: flex; gap: 12px; flex-wrap: wrap; margin-bottom: 32px; }
.hero-stats { display: flex; gap: 20px; flex-wrap: wrap; }
.stat {
  font-size: 13px; color: var(--txt2); display: flex; align-items: center; gap: 6px;
}
.stat span { font-size: 16px; }

/* ── Hero carousel ───────────────────────────────────────── */
.hero-preview { display: flex; justify-content: center; }
.hcarousel {
  position: relative; width: min(430px, 100%); aspect-ratio: 4 / 5;
  filter: drop-shadow(0 24px 70px rgba(47,95,232,0.22));
}
.hslide {
  position: absolute; inset: 0;
  border-radius: 22px; overflow: hidden;
  opacity: 0; transition: opacity 0.9s ease;
  box-shadow: 0 30px 90px rgba(0,0,0,0.55);
}
.hslide.active { opacity: 1; }
.hslide img { display: block; width: 100%; height: 100%; object-fit: cover; }
.hslide.active img { animation: hzoom 6.5s ease-out forwards; }
@keyframes hzoom { from { transform: scale(1.10); } to { transform: scale(1); } }
.hslide::after {
  content: ''; position: absolute; inset: 0;
  background: linear-gradient(180deg, rgba(0,0,0,0.10) 0%, transparent 42%, rgba(0,0,0,0.72) 100%);
}
.hslide-cap {
  position: absolute; left: 22px; right: 24px; bottom: 44px; z-index: 2; color: #fff;
}
.hslide-cap b { display: block; font-size: 16px; margin-bottom: 2px; }
.hslide-cap span { font-size: 12.5px; color: rgba(255,255,255,0.78); }

/* Mini polo card: la misma foto impresa */
.polo-card {
  position: absolute; right: -20px; bottom: 96px; width: 124px; z-index: 4;
  background: var(--bg2); border: 1px solid var(--bd); border-radius: 16px;
  padding: 10px 10px 6px; transform: rotate(4deg);
  box-shadow: 0 18px 50px rgba(0,0,0,0.5);
}
.polo-card svg { display: block; width: 100%; height: auto; }
.pc-tag {
  display: flex; align-items: center; justify-content: center; gap: 5px;
  font-size: 10.5px; font-weight: 600; color: var(--txt2);
  padding-top: 6px; white-space: nowrap;
}
.pc-tag i { color: var(--pr); font-style: normal; font-size: 11px; }

/* Dots */
.hdots {
  position: absolute; left: 22px; bottom: 20px; z-index: 5;
  display: flex; gap: 7px;
}
.hdots button {
  width: 22px; height: 4px; border-radius: 2px; border: none; padding: 0;
  background: rgba(255,255,255,0.35); cursor: pointer;
  transition: all 0.25s;
}
.hdots button.on { width: 34px; background: #fff; }

/* ── Features bar ────────────────────────────────────────── */
.features-bar {
  border-top: 1px solid var(--bd); border-bottom: 1px solid var(--bd);
  padding: 24px 0; background: var(--bg2);
}
.features-grid {
  display: grid; grid-template-columns: repeat(4, 1fr); gap: 24px;
}
.feature {
  display: flex; gap: 12px; align-items: flex-start;
}
.f-icon { font-size: 24px; flex-shrink: 0; }
.f-title { font-weight: 600; font-size: 14px; }
.f-desc { font-size: 12px; color: var(--txt2); margin-top: 2px; }

/* ── Popular designs ─────────────────────────────────────── */
.designs-section { padding: 80px 0; }
.section-header { margin-bottom: 40px; }
.section-header h2 { margin-bottom: 8px; }
.section-header p { color: var(--txt2); }
.designs-grid {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 20px;
}
.design-card { padding: 0; overflow: hidden; cursor: pointer; transition: transform 0.2s; }
.design-card:hover { transform: translateY(-4px); }
.design-thumb {
  position: relative; aspect-ratio: 1; overflow: hidden; background: var(--bg3);
  display: flex; align-items: center; justify-content: center;
  background: radial-gradient(circle at 50% 38%, color-mix(in srgb, var(--pr) 9%, var(--bg3)) 0%, var(--bg3) 72%);
}
.design-polo { width: 76%; height: auto; filter: drop-shadow(0 12px 26px rgba(0,0,0,0.4)); }
.design-overlay {
  position: absolute; inset: 0;
  background: color-mix(in srgb, var(--pr) 90%, transparent);
  display: flex; align-items: center; justify-content: center;
  opacity: 0; transition: opacity 0.2s;
}
.design-card:hover .design-overlay { opacity: 1; }
.design-overlay span { color: var(--on-pr); font-weight: 600; font-size: 14px; }
.design-info { padding: 12px 14px; }
.design-name { font-size: 13px; font-weight: 500; display: block; margin-bottom: 6px; }
.design-tags { display: flex; gap: 4px; flex-wrap: wrap; }
.tag {
  font-size: 11px; padding: 2px 7px;
  background: var(--bg3); border: 1px solid var(--bd);
  border-radius: 999px; color: var(--txt2);
}

/* ── TikTok section ──────────────────────────────────────── */
.tiktok-section { padding: 80px 0; background: var(--bg2); border-top: 1px solid var(--bd); }
.tiktok-grid {
  display: grid; grid-template-columns: 1fr 1.5fr; gap: 48px; align-items: center;
}
.tiktok-embed { display: flex; align-items: center; justify-content: center; }

/* Player estilo TikTok con video local */
.ttplayer {
  position: relative; width: min(280px, 100%); aspect-ratio: 9 / 16;
  border-radius: 14px; overflow: hidden; margin: 16px 0;
  background: #000; cursor: pointer;
  box-shadow: 0 24px 60px rgba(0,0,0,0.5);
}
.ttplayer video {
  display: block; width: 100%; height: 100%; object-fit: cover;
}
.ttplayer::after {
  content: ''; position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(180deg, transparent 55%, rgba(0,0,0,0.72) 100%);
}
.tt-play {
  position: absolute; inset: 0; z-index: 3;
  display: flex; align-items: center; justify-content: center;
}
.tt-play span {
  width: 64px; height: 64px; border-radius: 50%;
  background: rgba(0,0,0,0.55); backdrop-filter: blur(4px);
  color: #fff; font-size: 24px;
  display: flex; align-items: center; justify-content: center;
  padding-left: 5px;
}
.tt-stats {
  position: absolute; right: 10px; bottom: 110px; z-index: 4;
  display: flex; flex-direction: column; gap: 14px;
}
.tt-stat {
  display: flex; flex-direction: column; align-items: center; gap: 2px;
  color: #fff; font-size: 11px;
}
.tt-stat-ic { font-size: 22px; filter: drop-shadow(0 2px 6px rgba(0,0,0,0.6)); }
.tt-stat b { font-size: 11px; text-shadow: 0 1px 4px rgba(0,0,0,0.8); }
.tt-cap {
  position: absolute; left: 12px; right: 56px; bottom: 12px; z-index: 4; color: #fff;
}
.tt-cap b { font-size: 13px; }
.tt-cap p { font-size: 11.5px; color: rgba(255,255,255,0.82); margin: 3px 0 7px; }
.tt-link {
  font-size: 11px; color: #fff; font-weight: 600;
  background: rgba(255,255,255,0.16); border: 1px solid rgba(255,255,255,0.3);
  padding: 4px 10px; border-radius: 999px; text-decoration: none;
}
.tiktok-info h3 { font-size: 1.3rem; margin-bottom: 12px; }
.tiktok-info p { margin-bottom: 16px; }
.tips-list {
  list-style: none; display: flex; flex-direction: column; gap: 8px;
}
.tips-list li { font-size: 14px; color: var(--txt2); }

/* ── CTA section ─────────────────────────────────────────── */
.cta-section {
  padding: 100px 0;
  background: linear-gradient(180deg, transparent, color-mix(in srgb, var(--pr) 6%, transparent));
}

/* ── Responsive ──────────────────────────────────────────── */
@media (max-width: 900px) {
  .hero-content { grid-template-columns: 1fr; gap: 40px; }
  .hero-preview { justify-content: center; }
  .hcarousel { width: min(360px, 100%); }
  .polo-card { right: 6px; bottom: 80px; width: 96px; }
  .features-grid { grid-template-columns: repeat(2, 1fr); }
  .tiktok-grid { grid-template-columns: 1fr; }
}
@media (max-width: 600px) {
  .hero { padding: 60px 0 40px; min-height: auto; }
  .hcarousel { width: min(300px, 100%); aspect-ratio: 1 / 1; }
  .polo-card { width: 84px; bottom: 64px; }
  .hslide-cap { left: 16px; right: 16px; bottom: 36px; }
  .hdots { left: 16px; bottom: 16px; }
  .features-grid { grid-template-columns: 1fr 1fr; gap: 16px; }
  .hero-cta { flex-direction: column; }
}

.track-section { background: var(--bg2); border-block: 1px solid var(--bd); padding: 32px 0; }
.track-inner { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; align-items: center; }
.track-section h2 { font-size: 24px; margin-bottom: 6px; }
.track-section p { max-width: 46ch; }
@media (max-width: 800px) { .track-inner { grid-template-columns: 1fr; gap: 16px; } }

.lf { display: flex; flex-wrap: wrap; gap: 8px 20px; align-items: center; justify-content: center; padding: 28px 16px calc(28px + env(safe-area-inset-bottom, 0px)); border-top: 1px solid var(--bd); font-size: 13px; color: var(--txt2); }
.lf a { color: var(--txt2); min-height: 44px; display: inline-flex; align-items: center; text-decoration: underline; text-underline-offset: 3px; }
.lf a:hover { color: var(--txt); }
.lf .adm { color: var(--txt3); }
</style>
