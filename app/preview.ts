import type { Order, Entry } from '../lib/model'
import { config, base } from './paths'

export const example: Order & {
  active: number
  registered: number
  status: string
  paid: number
  count: number
  bytes: number
} = {
  id: 'contoh',
  code: 'OS-CONTOH',
  name: 'Nara',
  email: 'contoh@example.com',
  phone: '—',
  address: '—',
  kind: 'Pernikahan',
  first: 'Nara',
  nick: 'Nara',
  second: 'Arka',
  otherNick: 'Arka',
  place: 'Bandung',
  date: '2027-12-18',
  theme: 'Ohsnap',
  colors: ['#734554', '#bf6181', '#fff5f8'],
  note: '',
  pack: 1,
  agreement: true,
  event: 'contoh',
  proof: false,
  terms: 'Contoh',
  time: '',
  privateAlbum: true,
  active: 1,
  registered: 1,
  status: 'Dikonfirmasi',
  paid: config.prices[1],
  count: 3,
  bytes: 0,
}
export const exampleEntries: Entry[] = [
  {
    author: 'Alya',
    note: 'Terima kasih sudah mengajak kami merayakan hari ini.',
    src: base + 'photos/friends0.webp',
    id: '1',
    type: 'Foto',
    ext: 'webp',
  },
  {
    author: 'Dara',
    note: 'Semoga selalu ada waktu untuk tertawa bersama.',
    src: '',
    id: '2',
    type: 'Ucapan',
    ext: 'txt',
  },
  {
    author: 'Nisa',
    note: '',
    src: base + 'photos/gallery1.webp',
    id: '3',
    type: 'Foto',
    ext: 'webp',
  },
]
