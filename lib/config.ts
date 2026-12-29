import { z } from 'zod'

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
export const settingsSchema = z.object({
  title: z.string().trim().min(1).max(24),
  highlight: z.string().trim().min(1).max(28),
  description: z.string().trim().min(1).max(180),
  whatsapp: z.string().regex(/^(62\d{8,14})?$/),
  prices: z.array(z.number().int().positive().max(1000000000)).length(4),
  booking: z.boolean(),
})
export type Settings = z.infer<typeof settingsSchema>
export const defaults: Settings = {
  title: 'Satu hari,',
  highlight: 'seribu cerita.',
  description:
    'Kumpulkan foto, video, dan ucapan dari setiap tamu dalam satu buku kenangan digital. Cukup pindai QR, tanpa perlu aplikasi.',
  whatsapp: '',
  prices: packages.map((p) => p.price),
  booking: true,
}
