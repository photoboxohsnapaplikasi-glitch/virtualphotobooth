import { printLayout as layout } from './print-layout'
import { niceDate } from './shared'
import { blob, loadImage, ink } from './files'
import type { Album } from '../lib/model'
export function draw(
  c: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const factor = Math.max(w / img.width, h / img.height)
  const pw = w / factor,
    ph = h / factor
  c.drawImage(
    img,
    (img.width - pw) / 2,
    (img.height - ph) / 2,
    pw,
    ph,
    x,
    y,
    w,
    h,
  )
}
// Keep the studio preview and exported JPEG on the same pixel grid.
export async function makeStamp(
  album: Album,
  color: string,
  count: number,
  template = 0,
) {
  const { w, footer, pad } = layout(count)
  await Promise.allSettled([
    document.fonts.load('italic 500 36px Wedding'),
    document.fonts.load('500 26px DM'),
  ])
  const stamp = document.createElement('canvas')
  stamp.width = w
  stamp.height = footer
  const g = stamp.getContext('2d')!
  g.imageSmoothingQuality = 'high'
  g.fillStyle = ink(color)
  g.textAlign = 'center'
  if (template === 1) {
    g.fillRect(pad, footer * 0.08, w - 2 * pad, 2)
    g.fillRect(pad, footer * 0.91, w - 2 * pad, 2)
  } else if (template === 2) {
    for (let x = pad; x < w - pad; x += (w - pad * 2) / 18) {
      g.fillRect(x, footer * 0.05, w * 0.027, footer * 0.044)
    }
  }
  g.font =
    template === 2
      ? '600 ' + Math.round(w * 0.056) + 'px DM'
      : (template === 1 ? '500 ' : 'italic 500 ') +
        Math.round(w * 0.082) +
        'px Wedding'
  g.fillText(album.title, w / 2, footer * 0.51, w * 0.92)
  g.font = '500 ' + Math.round(w * 0.026) + 'px DM'
  g.fillText(
    niceDate(album.date) || 'VIRTUAL PHOTOBOOTH BY OHSNAP',
    w / 2,
    footer * 0.815,
    w * 0.92,
  )
  return stamp
}

export async function printPhoto(
  pics: string[],
  album: Album,
  color: string,
  filter: string,
  template = 0,
) {
  const [imgs, stamp] = await Promise.all([
      Promise.all(pics.map(loadImage)),
      makeStamp(album, color, pics.length, template),
    ]),
    { cols, w, pad, gap, pw, ph, h, footer } = layout(pics.length)
  const output = document.createElement('canvas')
  output.width = w
  output.height = h
  const g = output.getContext('2d')!
  g.fillStyle = color
  g.fillRect(0, 0, w, h)
  g.filter = filter
  imgs.forEach((img, i) =>
    draw(
      g,
      img,
      pad + (i % cols) * (pw + gap),
      pad + Math.floor(i / cols) * (ph + gap),
      pw,
      ph,
    ),
  )
  g.filter = 'none'
  g.drawImage(stamp, 0, h - footer)
  return await blob(output)
}
