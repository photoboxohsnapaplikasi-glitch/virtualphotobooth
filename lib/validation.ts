import { z } from 'zod'

export const settingsSchema = z.object({
  title: z.string().trim().min(1).max(24),
  highlight: z.string().trim().min(1).max(28),
  description: z.string().trim().min(1).max(180),
  whatsapp: z.string().regex(/^(62\d{8,14})?$/),
  prices: z.array(z.number().int().positive().max(1000000000)).length(4),
  booking: z.boolean(),
})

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
