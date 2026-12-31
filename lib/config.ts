import type { z } from 'zod'
import type { settingsSchema } from './validation'

export const packages = [
  {
    name: 'Mini',
    price: 200000,
    features: [
      'QR digital untuk tamu',
      'Bingkai klasik',
      'Album digital bersama',
    ],
  },
  {
    name: 'Pop',
    price: 275000,
    features: [
      'Semua fitur Mini',
      'Bingkai sesuai tema acara',
      'Buku foto digital PDF',
    ],
  },
  {
    name: 'Party',
    price: 350000,
    features: ['Semua fitur Pop', 'Kartu QR cetak', 'Buku foto cetak A4'],
  },
  {
    name: 'All In',
    price: 475000,
    features: [
      'Semua fitur Party',
      'Kru pendamping di lokasi',
      'Bantuan tamu selama acara',
    ],
  },
]
export type Settings = z.infer<typeof settingsSchema>
export const defaults: Settings & { live: boolean } = {
  live: false,
  title: 'Satu hari,',
  highlight: 'seribu cerita.',
  description:
    'Kumpulkan foto, video, dan ucapan dari setiap tamu dalam satu buku kenangan digital. Cukup pindai QR, tanpa perlu aplikasi.',
  whatsapp: '',
  prices: packages.map((p) => p.price),
  booking: true,
}
