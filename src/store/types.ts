export type SleeveType = 'short' | 'long'
export type PaymentMethod = 'yape' | 'plin'
export type OrderStatus =
  | 'pending_validation'
  | 'confirmed'
  | 'in_production'
  | 'shipped'
  | 'delivered'
  | 'rejected'

/** Posición y tamaño en CM DE REFERENCIA (talla M), relativos a la esquina sup. izq. del límite del molde. */
export interface ImageState {
  x: number         // cm ref desde borde izq. del límite
  y: number         // cm ref desde borde sup. del límite
  width: number     // cm ref
  height: number    // cm ref
  rotation: number  // grados
  flipH: boolean
}

export type { PanelId } from '../data/molds'
import type { PanelId } from '../data/molds'

export interface PlacedImage {
  id: string
  src: string
  file: File | null
  panel: PanelId
  state: ImageState
  natW: number      // píxeles originales
  natH: number
}

export interface DesignConfig {
  poloColor: string
  sleeveType: SleeveType
  popularDesignId: string | null
  placedImages: PlacedImage[]   // up to 6
  activePanel: PanelId
  activeImageId: string | null
}

/** Un diseño del pedido: config del editor + sus variantes + renders 3D capturados. */
export interface DesignEntry {
  id: string
  config: DesignConfig
  lines: OrderLine[]            // variantes talla·color·cantidad DE ESTE diseño
  linesTouched: boolean
  renderCaptures: string[]
}

/** Una variante del pedido: misma estampa, distinta talla/color/cantidad. */
export interface OrderLine {
  id: string
  size: 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL'
  color: string      // hex del polo
  quantity: number
}

export interface OrderItem {
  size: 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL'
  quantity: number
  pricePerUnit: number
}

export interface DeliveryInfo {
  recipientName: string
  dni: string
  phone: string
  department: string
  province: string
  district: string
  address: string
  reference: string
  rate: number
}

export interface PaymentInfo {
  method: PaymentMethod
  voucherFile: File | null
  voucherUrl: string | null  // URL tras la subida (Drive o ImgBB)
}

/** Un diseño dentro del pedido ya registrado: su config, sus variantes y sus URLs subidas. */
export interface OrderDesign {
  config: DesignConfig
  lines: OrderLine[]
  designImageUrls: string[]
  renderUrls: string[]
}

export interface Order {
  orderId: string
  createdAt: string
  design: DesignConfig        // primer diseño (compat con pedidos de un solo diseño)
  designs?: OrderDesign[]     // todos los diseños del pedido, en orden
  item: OrderItem
  delivery: DeliveryInfo
  payment: PaymentInfo
  status: OrderStatus
  statusUpdatedAt: string
  lines?: OrderLine[]        // variantes talla · color · cantidad (planas, todos los diseños)
  estimatedDelivery: string | null
  adminNotes: string
  designImageUrls: string[]  // URLs de todas las imágenes subidas (plano por diseño)
  renderUrls: string[]       // URLs de renders (plano por diseño: 4 por diseño)
  folderUrl?: string         // carpeta del pedido en Google Drive
}

export interface PopularDesign {
  id: string
  name: string
  thumbnailUrl: string
  designUrl: string
  tags: string[]
  /** Color de tela del polo en el mockup de la tarjeta (por defecto claro). */
  poloColor?: 'light' | 'dark'
}

export type InteractionMode = 'transform' | 'rotate'
