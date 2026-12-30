# Plan: multi-diseño por pedido, edición desde datos de envío, orden de diseños populares y audio del video TikTok

Cuatro mejoras sobre el flujo `design → order → payment`. La primera reestructura el
modelo de diseño; la segunda consume ese modelo en checkout; las dos últimas son
cambios acotados en admin y landing.

---

## 1. Varios diseños por pedido (máx. 10)

### Modelo de datos

Hoy hay **un solo** `design: DesignConfig` y una lista global `lines: OrderLine[]`
(`store/index.ts:59-81`). Para N diseños cada uno con sus variantes:

```ts
// types.ts — nueva envoltura
export interface DesignEntry {
  id: string                    // 'd1', 'd2'… (estable durante toda la sesión)
  config: DesignConfig          // lo que hoy es `design` (color, manga, placedImages, popularDesignId…)
  lines: OrderLine[]            // variantes talla·color·cantidad DE ESTE diseño
  linesTouched: boolean
  renderCaptures: string[]      // los 4 renders 3D de este diseño
}
```

En el store:

- `designs = ref<DesignEntry[]>` con una entrada inicial (`d1`) que hereda el estado actual.
- `activeDesignId = ref<string>`.
- **`design` pasa a ser `computed(() => activeEntry.config)`** — los componentes
  (`MoldEditor`, `PoloViewer3D`, `DesignControls`, `OrderSummary`) siguen usando
  `store.design.*` sin cambios porque el objeto referenciado es el mismo y las
  mutaciones `store.design.x = …` escriben sobre `activeEntry.config`.
- Todas las acciones del store que hoy leen `design.value` pasan a leer
  `active().config` (mismo resultado para el diseño activo).
- Las `lines` globales se mueven **dentro de cada entry** (`entry.lines`). Se
  conserva `lines` como computed al entry activo solo para compatibilidad interna;
  la UI de checkout iterará `store.designs`.
- `MAX_DESIGNS = 10`.

Nuevas acciones:

```ts
addDesign(): DesignEntry        // crea entry vacío (color/manga heredan del activo) y lo activa
removeDesign(id): void          // mínimo 1 diseño; si era el activo, activa el anterior
duplicateDesign(id): void       // opcional: copia config + imágenes (sin lines) → "Diseño 2" como punto de partida
setActiveDesign(id): void       // solo cambia activeDesignId; el editor se repinta solo
```

`ensureLines/addLine/updateLine/removeLine/mergeLines` se mueven a operar sobre
`entry.lines` (firma extra `designId` o se llaman con el entry activo según contexto:
en checkout siempre se indica el designId).

### UI en DesignView

- Barra de pestañas de diseños justo encima de `MoldNav` (zona `.a-nav`) o como fila
  en `dv-head`: `Diseño 1 · Diseño 2 · [+]` — clicable, activa remarcada, botón `×`
  por pestaña para eliminar (con confirmación si tiene imágenes), `+` deshabilitado
  en 10.
- Mismo editor para todas: al cambiar `activeDesignId`, `MoldEditor`/`PoloViewer3D`
  re-renderizan con el config activo (ya son reactivos a `store.design`).
- `canProceed` exige que **todo** diseño tenga ≥1 imagen o `popularDesignId`
  (un diseño vacío no puede pasar a checkout; mensaje: "El diseño 3 no tiene imágenes").
- `tryProceed` captura renders **por diseño**: para cada entry se activa, se espera
  un tick y `viewer.captureViews()` → `entry.renderCaptures` (la captura es asíncrona;
  hay que serializar el recorrido por diseños antes de `router.push('/order')`).
- Guard `requiresDesign` (`router.ts:34`): `designs.every(d => d.config.placedImages.length || d.config.popularDesignId)`.

### Punto de atención

- `setPopularDesign` agrega la imagen `pop-*` al diseño **activo**.
- `factor`/`sizeId` siguen siendo globales (`orderItem.size` = talla de referencia
  del editor); las variantes reales viven en `entry.lines`.

## 2. Datos de envío: N diseños × variantes + edición por lápiz

### OrderLines.vue → sección por diseño

Hoy `OrderLines` itera `store.lines` (una sola lista). Se reestructura:

- `v-for="(d, di) in store.designs"`: por cada entry un bloque con:
  - Encabezado: `MiniPolo` del color del diseño (o el render `renderCaptures[0]` como
    miniatura si existe), título **Diseño {di+1}** y botón lápiz `Icon name="edit"`
    → `store.setActiveDesign(d.id); router.push('/design')`.
  - Sus `d.lines` con los mismos controles (talla, color, cantidad, trash) usando
    `updateLine(d.id, lineId, patch)` / `removeLine(d.id, lineId)`.
  - Botón "Agregar otra talla o color" por diseño → `addLine(d.id)`.
  - El color por defecto de nuevas líneas sale de `d.config.poloColor` (no del global).
- El aviso "Máximo X variantes" se mantiene pero **por diseño** (`MAX_LINES` por entry).
- La validación de `next()` en `OrderView.vue:181` pasa a iterar todas las líneas de
  todos los diseños; duplicados se avisan dentro de cada bloque.
- `OrderSummary.vue`: cambia `hasFront/hasBack` a iterar `store.designs`; total =
  suma de piezas de todos los diseños.

### Order y submitOrder

- `Order.design: DesignConfig` → `designs: { config: DesignConfig; lines: OrderLine[]; renderUrls: string[]; designImageUrls: string[] }[]`.
  Conservar `design` opcional para órdenes viejas (TrackingView/AdminOrdersView
  mostrarán `order.designs ?? [order.design]`).
- `submitOrder` (`store/index.ts:348+`):
  - `designs` plano para upload con label por diseño:
    `{ src, label: 'd1-front' }` por imagen de cada entry — `uploadOrderAssets` ya
    acepta el array plano; solo cambian los `label`/`name` (`{orderId}-d{n}-design-{i}`).
  - `renders`: concatenar `entry.renderCaptures` por diseño con nombre
    `render-d{n}-{frente|espalda|derecha|izquierda}` (extender `RENDER_NAMES` en
    `storage.ts` o prefijar por diseño).
  - `meta.estampados` pasa a agrupar por diseño:
    `estampados: [{ diseno: 1, color_polo, manga, variantes, items: [{molde, archivo, …cm}] }, …]`
    para que producción sepa qué estampa va en qué polo.
- `createOrder`/Sheets: el JSON del pedido se anida igual; revisar que la hoja/plantilla
  tolere `lines` por diseño (admin orders muestra variantes → adaptar lectura).
- `resetOrder()` resetea `designs` a una sola entry vacía.

## 3. Admin: reordenar "Diseños populares"

Cambio pequeño en `AdminLandingView.vue` — el patrón ya existe para el carrusel
(`moveSlide` en líneas 75-79 con botones ↑/↓ en 163-164):

```ts
function moveDesign(i: number, dir: -1 | 1) {
  const j = i + dir
  if (j < 0 || j >= draft.value.designs.length) return
  const [d] = draft.value.designs.splice(i, 1)
  draft.value.designs.splice(j, 0, d)
}
```

- En el `<li>` de `draft.designs` (línea ~177) agregar el mismo `.ops` con
  ↑/↓ deshabilitados en extremos + el botón trash existente.
- El orden ya se persiste: `sanitize()`/`serialize()` conservan el array tal cual y
  `publish()` lo sube a `landing.json`; el landing renderiza en orden de array.
- Costo estimado: ~15 líneas template + ~6 líneas script. Sin cambios en backend.

## 4. Audio del video TikTok

### Causa

`LandingView.vue:186`: el `<video>` lleva el atributo **`muted` fijo** en el template.
El setter de `ttPlaying` (línea 304-311) solo hace `el.play()`/`el.pause()` —
nunca quita el mute, así que el video tiene pista de audio pero suena a nada.
No es un problema de permisos del navegador: el autoplay con sonido sí estaría
bloqueado, pero aquí el video ni siquiera intenta sonar porque `muted` es un
atributo estático.

### Fix

- Quitar `muted` del template y desmutear al reproducir:

```ts
set(v) {
  _ttPlaying.value = v
  const el = ttVideo.value
  if (el) {
    if (v) { el.muted = false; void el.play() }  // el clic ES el gesto del usuario → permitido
    else el.pause()
  }
}
```

- El clic en el player es un **gesto de usuario**, así que `muted=false` + `play()`
  funciona sin que el navegador lo bloquee. No hace falta pedir permisos.
- Opcional UX: al pausar/cerrar, `el.muted` puede quedarse en false (solo afecta
  cuando suena de nuevo, que ya depende del clic). Considerar `volume = 0.8` para
  que no salga al 100 %.
- Verificar que `public/viral_tiktok/cristian-maiden.mp4` es el mismo archivo con
  pista de audio (el mp4 referenciado sí la tiene).

## Orden sugerido de implementación

1. **Fase A (rápida, independiente)**: punto 3 (orden admin) + punto 4 (audio) — ~30 líneas en total.
2. **Fase B (modelo)**: `types.ts` + `store/index.ts` — `DesignEntry`, computed `design`, acciones, lines por diseño, `ensureLines` por entry.
3. **Fase C (design UI)**: pestañas en `DesignView`, `canProceed` multi, captura de renders por diseño, guard del router.
4. **Fase D (checkout UI)**: `OrderLines` por diseño + lápiz de edición, `OrderSummary` multi, validaciones.
5. **Fase E (submit/admin)**: `Order.designs`, `submitOrder` por diseño, meta `estampados` agrupado, TrackingView/AdminOrdersView compatibles con órdenes viejas.

Riesgos principales: la captura de renders por diseño (serializar `captureViews` con
cambios de `activeDesignId` — el 3D debe terminar de re-renderizar antes de capturar;
posible `await nextTick()` + pequeño delay por diseño), y el volumen de subida
(10 diseños × (imágenes + 4 renders) puede superar el tiempo de upload — el progreso
`submitProgress` ya muestra done/total y escalará solo).

## Verificación

- `npx vue-tsc --noEmit` + `npm run build` limpios.
- Flujo manual: 2 diseños (frente+espalda en uno, manga en otro) → cada uno con 2
  variantes → editar diseño 1 desde el lápiz en /order → volver → pagar → el JSON del
  pedido debe listar `designs[2]` con sus `lines` y `estampados` por diseño.
- Admin portada: reordenar diseños → Guardar → el landing refleja el nuevo orden.
- Landing: clic en el TikTok player → se escucha el audio.
