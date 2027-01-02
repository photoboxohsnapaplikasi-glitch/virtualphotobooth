import { blob, loadImage } from './files'
import { printLayout } from './print-layout'
import { makeStamp, printPhoto, draw } from './print-art'
import type { Album } from '../lib/model'

export type Capture = { still: Blob; motion: Blob[] }
export type PrintSet = {
  original: Blob[]
  framed: Blob
  gif: Blob
  live: Blob
  burst: boolean
}
const pause = (ms: number) =>
  new Promise((resolve) => window.setTimeout(resolve, ms))

// Sample the same front/back orientation as the still. Never capture audio here.
export async function capturePose(
  video: HTMLVideoElement,
  mirror: boolean,
  valid: () => boolean,
): Promise<Capture> {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  const snap = (max: number) => {
    const ratio = Math.min(
      1,
      max / Math.max(video.videoWidth, video.videoHeight),
    )
    canvas.width = Math.round(video.videoWidth * ratio)
    canvas.height = Math.round(video.videoHeight * ratio)
    if (mirror) ctx.setTransform(-1, 0, 0, 1, canvas.width, 0)
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    return blob(canvas)
  }
  const still = await snap(1920)
  const motion: Blob[] = []
  const started = performance.now()
  for (let i = 0; i < 13; i++) {
    await pause(Math.max(0, started + i * 90 - performance.now()))
    if (!valid() || !video.videoWidth) throw Error('Kamera terputus')
    motion.push(await snap(640))
  }
  return { still, motion }
}
async function decode(file: Blob) {
  const url = URL.createObjectURL(file)
  try {
    return await loadImage(url)
  } finally {
    URL.revokeObjectURL(url)
  }
}
async function animation(frames: HTMLCanvasElement[], delay: number) {
  const { GIFEncoder, quantize, applyPalette } = await import('gifenc')
  const gif = GIFEncoder()
  const c = document.createElement('canvas')
  c.width = 360
  c.height = Math.round((c.width * frames[0].height) / frames[0].width)
  const g = c.getContext('2d', { willReadFrequently: true })!
  for (const frame of frames) {
    g.drawImage(frame, 0, 0, c.width, c.height)
    const pixels = g.getImageData(0, 0, c.width, c.height).data
    const palette = quantize(pixels, 192)
    gif.writeFrame(applyPalette(pixels, palette), c.width, c.height, {
      palette,
      delay,
    })
    await pause(0)
  }
  gif.finish()
  return new Blob([gif.bytes()], { type: 'image/gif' })
}
async function encodeLoop(frames: HTMLCanvasElement[]) {
  const c = document.createElement('canvas')
  c.width = frames[0].width
  c.height = frames[0].height
  const ctx = c.getContext('2d')!
  const stream = c.captureStream(12)
  try {
    const mimeType = ['video/mp4', 'video/webm;codecs=vp8', 'video/webm'].find(
      (m) => MediaRecorder.isTypeSupported(m),
    )
    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 1800000,
    })
    const parts: Blob[] = []
    let timer = 0
    const result = new Promise<Blob>((resolve, reject) => {
      recorder.ondataavailable = (e) => {
        if (e.data.size) parts.push(e.data)
      }
      recorder.onstop = () =>
        parts.length
          ? resolve(
              new Blob(parts, { type: recorder.mimeType || parts[0].type }),
            )
          : reject()
      recorder.onerror = () => reject()
      recorder.start()
      let i = 0
      const render = () => {
        if (i >= frames.length) {
          if (recorder.state === 'recording') recorder.stop()
          return
        }
        ctx.drawImage(frames[i++], 0, 0)
        timer = window.setTimeout(render, 96)
      }
      render()
    })
    let watchdog = 0
    try {
      return await Promise.race([
        result,
        new Promise<never>((_, reject) => {
          watchdog = window.setTimeout(reject, 8000)
        }),
      ])
    } finally {
      clearTimeout(timer)
      clearTimeout(watchdog)
      if (recorder.state === 'recording') recorder.stop()
    }
  } finally {
    stream.getTracks().forEach((t) => t.stop())
  }
}
export async function compose(
  captures: Capture[],
  album: Album,
  color: string,
  filter: string,
  template: number,
): Promise<PrintSet> {
  const original = captures.map((item) => item.still)
  const urls = original.map((file) => URL.createObjectURL(file))
  try {
    const framed = await printPhoto(urls, album, color, filter, template)
    const count = original.length
    const { cols, w, h, gap, pw, ph, pad, footer } = printLayout(count)
    const stamp = await makeStamp(album, color, count, template)
    const stills = await Promise.all(original.map(decode))
    const frames: HTMLCanvasElement[] = []
    const burst = captures.some((c) => c.motion.length)
    for (let k = 0; k < 13; k++) {
      const canvas = document.createElement('canvas')
      canvas.width = 480
      canvas.height = 2 * Math.round((240 * h) / w)
      const g = canvas.getContext('2d')!
      g.scale(canvas.width / w, canvas.height / h)
      g.fillStyle = color
      g.fillRect(0, 0, w, h)
      for (const [i, capture] of captures.entries()) {
        const moving = capture.motion[k]
        const pic = moving ? await decode(moving) : stills[i]
        const x = pad + (i % cols) * (pw + gap),
          y = pad + Math.floor(i / cols) * (ph + gap)
        g.save()
        g.beginPath()
        g.rect(x, y, pw, ph)
        g.clip()
        g.filter = filter
        // Still uploads don't contain temporal data. Use a gentle animated crop.
        const z = moving ? 0 : 0.038 * Math.sin((k / 12) * Math.PI)
        draw(g, pic, x - z * pw, y - z * ph, pw * (1 + 2 * z), ph * (1 + 2 * z))
        g.restore()
      }
      g.drawImage(stamp, 0, h - footer)
      frames.push(canvas)
    }
    const loop = frames.concat(frames.slice(1, -1).reverse())
    const gif = await animation(
      count === 1
        ? [0, 3, 6, 9, 12, 9, 6, 3].map((i) => frames[i])
        : stills.map((pic) => {
            const canvas = document.createElement('canvas')
            canvas.width = 360
            canvas.height = 420
            const ctx = canvas.getContext('2d')!
            ctx.filter = filter
            draw(ctx, pic, 0, 0, 360, 420)
            return canvas
          }),
      count === 1 ? 230 : 570,
    )
    const live = await encodeLoop(loop).catch(() => animation(frames, 100))
    return { original, framed, gif, live, burst }
  } finally {
    urls.forEach((url) => URL.revokeObjectURL(url))
  }
}
