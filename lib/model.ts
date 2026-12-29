import { z } from 'zod'
const short = z.string().trim().min(1).max(100)
export const formSchema = z
  .object({
    name: short,
    phone: z.string().regex(/^(?:\+?62|0)8[0-9]{7,12}$/),
    email: z.string().email().max(140),
    address: z.string().trim().min(3).max(350),
    kind: short,
    first: short,
    nick: short,
    second: z.string().max(100),
    otherNick: z.string().max(100),
    place: z.string().trim().min(3).max(350),
    date: z.string().date(),
    theme: short,
    colors: z.array(z.string().regex(/^#[0-9a-f]{6}$/i)).length(3),
    note: z.string().max(800),
    pack: z.number().int().min(0).max(3),
    privateAlbum: z.boolean().default(false),
    agreement: z.literal(true),
  })
  .refine(
    (v) =>
      !['Pernikahan', 'Lamaran'].includes(v.kind) ||
      !!(v.second.trim() && v.otherNick.trim()),
  )
export type Booking = z.infer<typeof formSchema>
export type Order = Booking & {
  id: string
  event: string
  viewer?: string
  price?: number
  code: string
  time: string
  proof: boolean
  terms: string
}
export type Album = {
  locked?: boolean
  title: string
  date: string
  cover: string
  colors: string[]
}
export type Entry = {
  id: string
  type: 'Foto' | 'Video' | 'Suara' | 'Ucapan' | 'GIF'
  src: string
  author: string
  note: string
  ext: string
}
export function today() {
  const date = new Date()
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}
export function caption(a: string, b: string) {
  return [a, b]
    .map((v) => v.trim())
    .filter(Boolean)
    .join(' & ')
}
