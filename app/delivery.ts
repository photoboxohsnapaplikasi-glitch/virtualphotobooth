import type { Entry } from '../lib/model'
import type { Variant } from '../lib/keepsake'
import type { PrintSet } from './session-media'

export type Delivery = Entry & { variant: Variant; file: Blob }
export function packageSession(
  set: PrintSet,
  author: string,
  video?: Blob,
  voice?: Blob,
  note = '',
) {
  const files: Delivery[] = []
  function add(variant: Variant, type: Entry['type'], file: Blob) {
    const ext = file.type
      .split(';')[0]
      .split('/')[1]
      .replace('jpeg', 'jpg')
      .replace('mpeg', 'mp3')
      .replace('plain', 'txt')
    files.push({
      id: crypto.randomUUID(),
      variant,
      type,
      author,
      file,
      ext,
      src: URL.createObjectURL(file),
      note: type === 'Ucapan' ? note : '',
    })
  }
  add('framed', 'Foto', set.framed)
  set.original.forEach((item, i) =>
    add(('original' + (i + 1)) as Variant, 'Foto', item),
  )
  add('gif', 'GIF', set.gif)
  add('live', set.live.type === 'image/gif' ? 'GIF' : 'Video', set.live)
  if (video) add('movie', 'Video', video)
  if (voice) add('voice', 'Suara', voice)
  if (note) add('note', 'Ucapan', new Blob([note], { type: 'text/plain' }))
  return files
}
export async function sendFile(
  event: string,
  item: Delivery,
  signal: AbortSignal,
) {
  const form = new FormData()
  for (const key of ['author', 'type', 'variant', 'note'] as const)
    form.set(key, item[key])
  form.set('id', event)
  if (item.type !== 'Ucapan')
    form.set('file', item.file, item.variant + '.' + item.ext)
  const response = await fetch('/api/event', {
    method: 'POST',
    body: form,
    signal,
  })
  if (response.status === 409)
    throw Error('Buku tamu ditutup. Hubungi penyelenggara.')
  if (response.status === 429)
    throw Error('Album sedang ramai. Coba lagi dalam satu menit.')
  if (response.status === 503 || response.status === 507)
    throw Error(
      'Penyimpanan acara belum tersedia. Coba lagi atau hubungi penyelenggara.',
    )
  if (!response.ok || !(await response.json()).key)
    throw Error('Unggahan belum dikonfirmasi.')
}
