import type { z } from 'zod'
import type { formSchema } from './validation'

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
  live?: boolean
  status?: string
  paid?: number
  history?: { recorded: string; status: string; paid: number }[]
}
export type Album = {
  locked?: boolean
  closed?: boolean
  title: string
  date: string
  cover: string
  colors: string[]
}
export type Entry = {
  variant?: import('./keepsake').Variant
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
