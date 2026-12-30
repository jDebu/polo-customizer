/**
 * Polo Customizer · Subida de archivos de pedidos a Google Drive
 * ───────────────────────────────────────────────────────────────
 * Proyecto de Apps Script INDEPENDIENTE del que escribe en la hoja de cálculo.
 *
 * Estructura que crea dentro de tu carpeta raíz (ROOT_FOLDER_ID):
 *   Pedidos/
 *     2026-11/
 *       PP-MIB2K9X-4F7A/
 *         voucher.jpg
 *         diseno-1-frontal.png
 *         render-frente.jpg  render-espalda.jpg  render-derecha.jpg  render-izquierda.jpg
 *         pedido.json
 *
 * y, AL LADO de Pedidos (misma carpeta padre), la portada editable desde el admin:
 *   Portada/
 *     landing.json        textos y enlaces del carrusel y de los diseños populares
 *     slide-xxxx.jpg  diseno-xxxx.jpg ...
 *
 * Propiedades del script (Configuración del proyecto → Propiedades de la secuencia de comandos):
 *   ROOT_FOLDER_ID  ID de la carpeta raíz (lo escribe crearCarpetaRaiz() o lo pegas tú)
 *   API_TOKEN       texto secreto; el mismo que pones en VITE_DRIVE_TOKEN
 *   PUBLIC_LINKS    "true" (por defecto) = enlace visible para quien lo tenga; "false" = solo tú
 *   ADMIN_TOKEN     el mismo PIN/clave del admin que en el script de la hoja: protege la edición de la portada
 *   (opcional) LANDING_FOLDER_ID  si no existe, se crea «Portada» junto a «Pedidos»
 */

const CFG = {
  MAX_BYTES: 5 * 1024 * 1024,          // tamaño máximo por archivo
  MAX_FILES_PER_ORDER: 110,            // hasta 10 diseños × (6 imgs + 4 renders) + voucher + pedido.json
  TZ: 'America/Lima',
  ALLOWED_IMAGES: { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' },
  ORDER_ID_RE: /^PP-[A-Z0-9]+-[A-Z0-9]{4}$/,
  LANDING_JSON: 'landing.json',
  LANDING_MAX_JSON: 60000,             // caracteres máximos del JSON de portada
  LANDING_MAX_FILES: 60,               // tope de imágenes en Portada/
  PERIOD_RE: /^\d{4}-(0[1-9]|1[0-2])$/,
}

/* ═════════ Se ejecutan UNA vez a mano desde el editor ═════════ */

/** Opción A (recomendada): crea «Polo Customizer / Pedidos» en Mi unidad y guarda su ID. */
function crearCarpetaRaiz() {
  const app = getOrCreate_(DriveApp.getRootFolder(), 'Polo Customizer')
  const pedidos = getOrCreate_(app, 'Pedidos')
  props_().setProperty('ROOT_FOLDER_ID', pedidos.getId())
  Logger.log('Carpeta raíz lista: ' + pedidos.getUrl())
  crearCarpetaPortada()
}

/** Crea «Portada» al lado de «Pedidos» (misma carpeta padre). Ejecútala una vez si ya tenías Pedidos. */
function crearCarpetaPortada() {
  const f = landingFolder_()
  Logger.log('Carpeta de portada lista: ' + f.getUrl())
}

/** Comprueba la configuración y fuerza la pantalla de permisos de Drive. */
function verificarConfiguracion() {
  const p = props_()
  if (!p.getProperty('API_TOKEN')) throw new Error('Falta la propiedad API_TOKEN')
  const id = p.getProperty('ROOT_FOLDER_ID')
  if (!id) throw new Error('Falta ROOT_FOLDER_ID: ejecuta crearCarpetaRaiz() o pega el ID de tu carpeta')
  const f = DriveApp.getFolderById(id)
  Logger.log('OK · carpeta raíz: «' + f.getName() + '» → ' + f.getUrl())
  if (!p.getProperty('ADMIN_TOKEN')) Logger.log('⚠ Falta ADMIN_TOKEN: sin él no se podrá editar la portada desde el admin')
  Logger.log('Portada: ' + landingFolder_().getUrl())
}

/* ═════════ Web app ═════════ */

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || ''
  if (action === 'landing') return json_({ ok: true, landing: readLanding_() }) // público: lo lee la tienda
  return json_({ ok: true, service: 'polo-drive-uploader' }) // sirve para probar la URL en el navegador
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents)
    // Edición de portada: solo con el PIN de admin (el API_TOKEN va en el JavaScript público de la tienda)
    if (body.action === 'uploadLanding' || body.action === 'saveLanding') {
      checkAdmin_(body.token)
      return json_(body.action === 'uploadLanding' ? uploadLanding_(body) : saveLanding_(body.landing))
    }

    const token = props_().getProperty('API_TOKEN')
    if (!token) throw new Error('Servidor sin API_TOKEN configurado')
    if (body.token !== token) throw new Error('No autorizado')

    if (body.action === 'uploadFile') return json_(uploadFile_(body))
    throw new Error('Acción desconocida')
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message ? err.message : err) })
  }
}

function uploadFile_(b) {
  const orderId = String(b.orderId || '')
  if (!CFG.ORDER_ID_RE.test(orderId)) throw new Error('orderId inválido')
  const period = CFG.PERIOD_RE.test(String(b.period || ''))
    ? b.period
    : Utilities.formatDate(new Date(), CFG.TZ, 'yyyy-MM')

  const bytes = Utilities.base64Decode(String(b.data || ''))
  if (!bytes.length) throw new Error('Archivo vacío')
  if (bytes.length > CFG.MAX_BYTES) throw new Error('El archivo supera ' + (CFG.MAX_BYTES / 1048576) + ' MB')

  // Formato por contenido real (no por lo que diga el navegador)
  let name = sanitize_(b.name)
  let mime
  if (name === 'pedido.json') {
    JSON.parse(Utilities.newBlob(bytes).getDataAsString()) // lanza error si no es JSON válido
    mime = 'application/json'
  } else {
    mime = detectImage_(bytes)
    if (!mime) throw new Error('Formato no permitido: solo PNG, JPG o WebP')
    name = stripExt_(name) + '.' + CFG.ALLOWED_IMAGES[mime]
  }

  const lock = LockService.getScriptLock() // evita carpetas duplicadas si llegan subidas en paralelo
  lock.waitLock(25000)
  let folder
  try { folder = orderFolder_(period, orderId) } finally { lock.releaseLock() }

  if (countFiles_(folder) >= CFG.MAX_FILES_PER_ORDER) throw new Error('Demasiados archivos en este pedido')

  // Idempotente: si se reintenta, reemplaza el archivo con el mismo nombre
  const same = folder.getFilesByName(name)
  while (same.hasNext()) same.next().setTrashed(true)

  const file = folder.createFile(Utilities.newBlob(bytes, mime, name))
  if (props_().getProperty('PUBLIC_LINKS') !== 'false') {
    try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW) } catch (_) { /* política del dominio */ }
  }
  const id = file.getId()
  return {
    ok: true,
    folderUrl: folder.getUrl(),
    file: {
      id: id, name: name, size: bytes.length,
      url: 'https://drive.google.com/file/d/' + id + '/view',
      thumb: 'https://drive.google.com/thumbnail?id=' + id + '&sz=w1600',
    },
  }
}

/* ═════════ Portada (carrusel + diseños populares) ═════════ */

function checkAdmin_(t) {
  const real = props_().getProperty('ADMIN_TOKEN')
  if (!real) throw new Error('El servidor no tiene ADMIN_TOKEN configurado')
  const cache = CacheService.getScriptCache()
  if (Number(cache.get('fails') || 0) >= 8) throw new Error('Demasiados intentos. Espera 10 minutos.')
  if (String(t || '') !== real) {
    cache.put('fails', String(Number(cache.get('fails') || 0) + 1), 600)
    throw new Error('No autorizado')
  }
}

function landingFolder_() {
  const p = props_()
  const saved = p.getProperty('LANDING_FOLDER_ID')
  if (saved) { try { return DriveApp.getFolderById(saved) } catch (_) { /* se recrea */ } }
  const rootId = p.getProperty('ROOT_FOLDER_ID')
  if (!rootId) throw new Error('Servidor sin ROOT_FOLDER_ID configurado')
  const parents = DriveApp.getFolderById(rootId).getParents()
  const parent = parents.hasNext() ? parents.next() : DriveApp.getRootFolder()
  const f = getOrCreate_(parent, 'Portada')
  p.setProperty('LANDING_FOLDER_ID', f.getId())
  return f
}

function readLanding_() {
  const cache = CacheService.getScriptCache()
  const hit = cache.get('landing')
  if (hit) { try { return JSON.parse(hit) } catch (_) { /* sigue */ } }
  const it = landingFolder_().getFilesByName(CFG.LANDING_JSON)
  if (!it.hasNext()) return null
  const txt = it.next().getBlob().getDataAsString()
  try { cache.put('landing', txt, 300) } catch (_) { /* demasiado grande para caché */ }
  try { return JSON.parse(txt) } catch (_) { return null }
}

function uploadLanding_(b) {
  const bytes = Utilities.base64Decode(String(b.data || ''))
  if (!bytes.length) throw new Error('Archivo vacío')
  if (bytes.length > CFG.MAX_BYTES) throw new Error('El archivo supera ' + (CFG.MAX_BYTES / 1048576) + ' MB')
  const mime = detectImage_(bytes)
  if (!mime) throw new Error('Formato no permitido: solo PNG, JPG o WebP')
  const name = stripExt_(sanitize_(b.name)) + '.' + CFG.ALLOWED_IMAGES[mime]

  const lock = LockService.getScriptLock()
  lock.waitLock(25000)
  try {
    const folder = landingFolder_()
    if (countFiles_(folder) >= CFG.LANDING_MAX_FILES) throw new Error('Portada llena: borra imágenes viejas de la carpeta Portada en Drive')
    const file = folder.createFile(Utilities.newBlob(bytes, mime, name))
    try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW) } catch (_) { /* política del dominio */ }
    const id = file.getId()
    return {
      ok: true,
      file: {
        id: id, name: name, size: bytes.length,
        url: 'https://drive.google.com/file/d/' + id + '/view',
        // lh3 permite usarla en <img> y en canvas (CORS abierto); la imagen debe ser pública
        img: 'https://lh3.googleusercontent.com/d/' + id + '=w1600',
      },
    }
  } finally { lock.releaseLock() }
}

function saveLanding_(l) {
  if (!l || typeof l !== 'object' || !Array.isArray(l.slides) || !Array.isArray(l.designs)) throw new Error('Portada inválida')
  if (l.slides.length < 1 || l.slides.length > 8) throw new Error('El carrusel admite de 1 a 8 fotos')
  if (l.designs.length < 1 || l.designs.length > 12) throw new Error('Los diseños admiten de 1 a 12')
  const clean = { slides: l.slides, designs: l.designs, updatedAt: new Date().toISOString() }
  const txt = JSON.stringify(clean)
  if (txt.length > CFG.LANDING_MAX_JSON) throw new Error('La portada es demasiado grande (¿imágenes sin subir?)')
  if (/data:image/.test(txt)) throw new Error('Hay imágenes sin subir a Drive')

  const lock = LockService.getScriptLock()
  lock.waitLock(25000)
  try {
    const folder = landingFolder_()
    const same = folder.getFilesByName(CFG.LANDING_JSON)
    if (same.hasNext()) same.next().setContent(txt)
    else folder.createFile(CFG.LANDING_JSON, txt, 'application/json')
    CacheService.getScriptCache().remove('landing')
  } finally { lock.releaseLock() }
  return { ok: true, landing: clean }
}

/* ═════════ Utilidades ═════════ */

function props_() { return PropertiesService.getScriptProperties() }

function orderFolder_(period, orderId) {
  const rootId = props_().getProperty('ROOT_FOLDER_ID')
  if (!rootId) throw new Error('Servidor sin ROOT_FOLDER_ID configurado')
  const month = getOrCreate_(DriveApp.getFolderById(rootId), period)
  return getOrCreate_(month, orderId)
}

function getOrCreate_(parent, name) {
  const it = parent.getFoldersByName(name)
  return it.hasNext() ? it.next() : parent.createFolder(name)
}

function countFiles_(folder) {
  let n = 0
  const it = folder.getFiles()
  while (it.hasNext()) { it.next(); n++ }
  return n
}

function sanitize_(s) {
  return String(s || 'archivo').replace(/[^\w.\-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 80) || 'archivo'
}
function stripExt_(n) { return n.replace(/\.[A-Za-z0-9]{1,5}$/, '') }

/** Los bytes de Apps Script son con signo: se enmascara con & 0xff. */
function detectImage_(bytes) {
  const g = function (i) { return bytes[i] & 0xff }
  if (g(0) === 0x89 && g(1) === 0x50 && g(2) === 0x4e && g(3) === 0x47) return 'image/png'
  if (g(0) === 0xff && g(1) === 0xd8 && g(2) === 0xff) return 'image/jpeg'
  if (g(0) === 0x52 && g(1) === 0x49 && g(2) === 0x46 && g(3) === 0x46 &&
      g(8) === 0x57 && g(9) === 0x45 && g(10) === 0x42 && g(11) === 0x50) return 'image/webp'
  return null
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON)
}
