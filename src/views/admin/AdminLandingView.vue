<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useLanding, defaultLanding, type LandingData, type HeroSlide } from '../../store/landing'
import { useAdmin } from '../../store/admin'
import { useStore } from '../../store/index'
import { driveEnabled } from '../../lib/drive'
import type { PopularDesign } from '../../store/types'
import Icon from '../../components/Icon.vue'

const landing = useLanding()
const admin = useAdmin()
const store = useStore()

const clone = (d: LandingData): LandingData => JSON.parse(JSON.stringify(d))
const draft = ref<LandingData>(clone(landing.data))
const saving = ref(false)
const progress = ref('')
const formError = ref('')

onMounted(async () => {
  if (landing.loaded) return
  const before = JSON.stringify({ s: draft.value.slides, d: draft.value.designs })
  await landing.load()
  // Si no se tocó nada mientras cargaba, se parte de lo vigente en Drive
  if (JSON.stringify({ s: draft.value.slides, d: draft.value.designs }) === before) draft.value = clone(landing.data)
})

const strip = (d: LandingData) => JSON.stringify({ s: d.slides, d: d.designs })
const dirty = computed(() => strip(draft.value) !== strip(landing.data))

/* Imagen → JPEG comprimido (máx. 1200 px); se sube a Drive al guardar */
function pickImage(cb: (dataUrl: string) => void) {
  const inp = document.createElement('input')
  inp.type = 'file'
  inp.accept = 'image/png,image/jpeg,image/webp'
  inp.onchange = async () => {
    const f = inp.files?.[0]
    if (!f) return
    try { cb(await compressImage(f)) }
    catch (e) { admin.toast(e instanceof Error ? e.message : 'No se pudo leer la imagen', 'err') }
  }
  inp.click()
}

function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) { reject(new Error('Debe ser una imagen (PNG, JPG o WebP).')); return }
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const MAX = 1200
      const k = Math.min(1, MAX / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.max(1, Math.round(img.width * k))
      c.height = Math.max(1, Math.round(img.height * k))
      c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL('image/jpeg', 0.82))
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('No se pudo leer la imagen.')) }
    img.src = url
  })
}

/* ── Slides ── */
function addSlide() {
  if (draft.value.slides.length >= 8) { formError.value = 'Máximo 8 fotos en el carrusel.'; return }
  formError.value = ''
  draft.value.slides.push({
    key: `slide-${Date.now().toString(36)}`,
    src: '', caption: '', sub: '',
  })
}
const delSlide = (i: number) => draft.value.slides.splice(i, 1)
function moveSlide(i: number, dir: -1 | 1) {
  const j = i + dir
  if (j < 0 || j >= draft.value.slides.length) return
  const [s] = draft.value.slides.splice(i, 1)
  draft.value.slides.splice(j, 0, s)
}
const setSlideImg = (s: HeroSlide) => pickImage(u => { s.src = u })

/* ── Diseños ── */
function addDesign() {
  if (draft.value.designs.length >= 12) { formError.value = 'Máximo 12 diseños.'; return }
  formError.value = ''
  draft.value.designs.push({
    id: `diseno-${Date.now().toString(36)}`,
    name: '', thumbnailUrl: '', designUrl: '', tags: [], poloColor: 'light',
  })
}
const delDesign = (i: number) => draft.value.designs.splice(i, 1)
function moveDesign(i: number, dir: -1 | 1) {
  const j = i + dir
  if (j < 0 || j >= draft.value.designs.length) return
  const [d] = draft.value.designs.splice(i, 1)
  draft.value.designs.splice(j, 0, d)
}
const setDesignImg = (d: PopularDesign) => pickImage(u => { d.designUrl = u; d.thumbnailUrl = u })
const tagsStr = (d: PopularDesign) => d.tags.join(', ')
function setTags(d: PopularDesign, v: string) {
  d.tags = v.split(',').map(t => t.trim()).filter(Boolean).slice(0, 4)
}

/* ── Guardar ── */
const valid = computed(() =>
  draft.value.slides.length > 0 && draft.value.slides.every(s => s.src && s.caption.trim()) &&
  draft.value.designs.length > 0 && draft.value.designs.every(d => d.designUrl && d.name.trim()),
)
const canSave = computed(() => dirty.value && valid.value && !saving.value)

async function save() {
  if (!canSave.value) return
  saving.value = true
  formError.value = ''
  try {
    if (driveEnabled) {
      await landing.publish(clone(draft.value), store.adminToken, (d, t) => { progress.value = `Subiendo ${d}/${t}…` })
      admin.toast('Portada publicada en Drive. Todos la ven.')
    } else if (landing.commit(clone(draft.value))) {
      admin.toast('Guardado solo en este navegador (falta VITE_DRIVE_URL).', 'err')
    } else {
      admin.toast('No cabe en el navegador: usa imágenes más ligeras o menos diseños.', 'err')
      return
    }
    draft.value = clone(landing.data)
  } catch (e) {
    formError.value = e instanceof Error ? e.message : 'No se pudo publicar'
    admin.toast('No se publicó: ' + formError.value, 'err')
  } finally {
    saving.value = false
    progress.value = ''
  }
}
const discard = () => { draft.value = clone(landing.data); formError.value = '' }
function resetDefaults() {
  draft.value = clone(defaultLanding())
  admin.toast('Valores de fábrica cargados. Guarda para aplicarlos.')
}
</script>

<template>
  <div class="lnd">
    <header class="ph">
      <h2>Portada</h2>
      <p>Carrusel principal y diseños populares de la página de inicio.</p>
    </header>

    <div class="warn card" role="note">
      <Icon name="alert" :size="18" />
      <span v-if="driveEnabled">Al guardar, las imágenes y textos se publican en Drive (carpeta <code>Portada</code>) y los ve todo el mundo.</span>
      <span v-else>Drive no está configurado (<code>VITE_DRIVE_URL</code>): los cambios solo se guardan en este navegador.</span>
    </div>

    <!-- Carrusel -->
    <section class="card" aria-labelledby="sl-h">
      <h3 id="sl-h">Carrusel de portada</h3>
      <ul class="rows">
        <li v-for="(s, i) in draft.slides" :key="s.key">
          <button class="thumb" :aria-label="`Cambiar imagen del slide ${i + 1}`" @click="setSlideImg(s)">
            <img v-if="s.src" :src="s.src" alt="" />
            <Icon v-else name="photo" :size="22" />
          </button>
          <div class="flds">
            <input v-model="s.caption" placeholder="Título (ej. El doble de amor)" maxlength="60" :aria-label="`Título del slide ${i + 1}`" />
            <input v-model="s.sub" placeholder="Subtítulo (ej. sus gemelos en el polo de papá)" maxlength="80" :aria-label="`Subtítulo del slide ${i + 1}`" />
          </div>
          <div class="ops">
            <button :disabled="i === 0" aria-label="Subir" @click="moveSlide(i, -1)">↑</button>
            <button :disabled="i === draft.slides.length - 1" aria-label="Bajar" @click="moveSlide(i, 1)">↓</button>
            <button class="del" :aria-label="`Eliminar slide ${i + 1}`" @click="delSlide(i)"><Icon name="trash" :size="18" /></button>
          </div>
        </li>
      </ul>
      <button class="btn btn-ghost add" @click="addSlide"><Icon name="plus" :size="16" /> Agregar foto</button>
      <p class="hint">Toca la miniatura para cambiar la imagen. Máximo 8 fotos.</p>
    </section>

    <!-- Diseños populares -->
    <section class="card" aria-labelledby="dz-h">
      <h3 id="dz-h">Diseños populares</h3>
      <ul class="rows">
        <li v-for="(d, i) in draft.designs" :key="d.id">
          <button class="thumb" :class="{ dark: d.poloColor === 'dark' }" :aria-label="`Cambiar imagen de ${d.name || 'diseño'}`" @click="setDesignImg(d)">
            <img v-if="d.designUrl" :src="d.designUrl" alt="" />
            <Icon v-else name="photo" :size="22" />
          </button>
          <div class="flds">
            <input v-model="d.name" placeholder="Nombre (ej. Shiba Feliz)" maxlength="60" :aria-label="`Nombre del diseño ${i + 1}`" />
            <input :value="tagsStr(d)" placeholder="etiquetas, separadas, por comas" maxlength="90"
                   :aria-label="`Etiquetas del diseño ${i + 1}`" @change="setTags(d, ($event.target as HTMLInputElement).value)" />
          </div>
          <select v-model="d.poloColor" class="polo-sel" :aria-label="`Color del polo para ${d.name || 'diseño'}`">
            <option value="light">Polo claro</option>
            <option value="dark">Polo oscuro</option>
          </select>
          <div class="ops">
            <button :disabled="i === 0" aria-label="Subir" @click="moveDesign(i, -1)">↑</button>
            <button :disabled="i === draft.designs.length - 1" aria-label="Bajar" @click="moveDesign(i, 1)">↓</button>
            <button class="del" :aria-label="`Eliminar ${d.name || 'diseño'}`" @click="delDesign(i)"><Icon name="trash" :size="18" /></button>
          </div>
        </li>
      </ul>
      <button class="btn btn-ghost add" @click="addDesign"><Icon name="plus" :size="16" /> Agregar diseño</button>
      <p class="hint">La imagen se estampa en el pecho del polo de la tarjeta y al hacer clic entra directo al editor.</p>
    </section>

    <p v-if="formError" class="bad" role="alert">{{ formError }}</p>
    <p v-if="!valid && draft.slides.length && draft.designs.length" class="bad" role="alert">
      Completa imagen + nombre en todas las filas antes de guardar.
    </p>
    <button class="btn btn-ghost reset" @click="resetDefaults"><Icon name="reset" :size="16" /> Restaurar valores de fábrica</button>

    <div v-if="dirty" class="savebar" role="region" aria-label="Cambios sin guardar">
      <p><b>Sin guardar</b></p>
      <div class="sb-a">
        <button class="btn btn-ghost" :disabled="saving" @click="discard">Descartar</button>
        <button class="btn btn-primary" :disabled="!canSave" @click="save">
          <span v-if="saving" class="spin" aria-hidden="true" /><Icon v-else name="save" :size="16" />
          {{ saving ? (progress || 'Guardando…') : driveEnabled ? 'Publicar cambios' : 'Guardar cambios' }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.lnd { display: flex; flex-direction: column; gap: 16px; max-width: 980px; padding-bottom: 80px; }
.ph h2 { font-size: 28px; font-weight: 800; letter-spacing: -.02em; }
.ph p { color: var(--txt2); font-size: 14px; margin-top: 2px; }
.warn { display: flex; gap: 8px; align-items: center; padding: 12px 14px; border-color: rgba(255,179,64,.4); color: #ffb340; font-size: 14px; }
.warn code { font-size: 12px; }
.card { background: var(--bg2); border: 1px solid var(--bd); border-radius: 16px; padding: 18px; }
.card h3 { font-size: 15px; font-weight: 700; margin: 0 0 12px; }
.hint { font-size: 13px; color: var(--txt2); line-height: 1.5; margin-top: 10px; }
.bad { color: var(--err); font-size: 13px; }

.rows { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.rows li { display: grid; grid-template-columns: 64px minmax(0, 1fr) auto auto; gap: 10px; align-items: center; }
.thumb {
  width: 64px; height: 64px; border-radius: 10px; overflow: hidden; border: 1px dashed var(--bd2);
  background: var(--bg3); color: var(--txt3); display: flex; align-items: center; justify-content: center;
  cursor: pointer; padding: 0;
}
.thumb.dark { background: #14161c; }
.thumb img { width: 100%; height: 100%; object-fit: cover; }
.flds { display: flex; flex-direction: column; gap: 6px; }
.flds input { min-height: 40px; }
.polo-sel { min-height: 44px; }
.ops { display: flex; gap: 4px; align-items: center; }
.ops button {
  width: 40px; height: 40px; border: none; border-radius: 10px; background: transparent;
  color: var(--txt2); font-size: 16px; cursor: pointer;
  display: inline-flex; align-items: center; justify-content: center;
}
.ops button:disabled { opacity: .3; cursor: default; }
.ops .del { color: #ff8a8a; }
.ops .del:hover { background: rgba(255,138,138,.1); }
.add { margin-top: 14px; min-height: 46px; gap: 6px; }
.reset { align-self: flex-start; min-height: 44px; gap: 6px; color: var(--txt2); }

.savebar { position: fixed; z-index: 90; left: 0; right: 0; bottom: calc(62px + env(safe-area-inset-bottom, 0px)); display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 14px; background: #1c1c1c; border-top: 1px solid var(--bd2); box-shadow: 0 -10px 30px rgba(0,0,0,.45); }
.savebar p { font-size: 14px; }
.sb-a { display: flex; gap: 8px; }
.sb-a .btn { min-height: 46px; gap: 6px; }
.spin { width: 16px; height: 16px; border-radius: 50%; border: 2px solid rgba(255,255,255,.35); border-top-color: #fff; animation: spin .7s linear infinite; }

@media (min-width: 961px) { .savebar { left: 240px; bottom: 0; padding: 12px 32px; } }
@media (max-width: 960px) {
  .ph h2 { display: none; }
  .rows li { grid-template-columns: 64px minmax(0, 1fr) auto; }
  .rows li .polo-sel { grid-column: 2; }
  .sb-a .btn { padding: 0 14px; }
}
@media (prefers-reduced-motion: reduce) { .spin { animation-duration: 2s; } }
</style>
