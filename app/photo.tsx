import './stamp.css'
import { useEffect, useState, useRef } from 'react'
import {
  Camera,
  RefreshCw,
  SwitchCamera,
  ImagePlus,
  Timer,
  Check,
  Image as Pic,
} from './icons'
import { niceDate, photos } from './shared'
import { blob, loadImage, shrink, ink } from './files'
import type { Album } from '../lib/model'
const filters = [
  ['Asli', 'none'],
  ['Lembut', 'brightness(1.07) contrast(.92) saturate(1.08) blur(.45px)'],
  ['Cerah', 'brightness(1.13) saturate(1.05) contrast(.97)'],
  ['Film', 'sepia(.29) saturate(1.24) contrast(.95)'],
  ['Monokrom', 'grayscale(1) contrast(1.15)'],
]
function draw(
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
function layout(n: number) {
  const cols = n === 4 ? 2 : 1,
    w = n === 3 ? 660 : 1000,
    pad = 30,
    gap = 20,
    pw = (w - pad * 2 - gap * (cols - 1)) / cols,
    ph = n === 1 ? 1070 : n === 2 ? 645 : n === 3 ? 400 : 495
  const rows = n / cols,
    footer = n === 3 ? 158 : 205,
    h = pad + rows * ph + (rows - 1) * gap + footer
  return { cols, w, pad, gap, pw, ph, h, footer }
}
// Keep the studio preview and exported JPEG on the same pixel grid.
async function makeStamp(album: Album, color: string, count: number) {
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
  g.font = 'italic 500 ' + Math.round(w * 0.082) + 'px Wedding'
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

function Stamp({
  album,
  color,
  count,
}: {
  album: Album
  color: string
  count: number
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const { w, footer } = layout(count)
  useEffect(() => {
    let keep = true
    makeStamp(album, color, count)
      .then((stamp) => {
        if (!keep || !canvas.current) return
        const c = canvas.current.getContext('2d')!
        c.clearRect(0, 0, w, footer)
        c.drawImage(stamp, 0, 0)
      })
      .catch(() => {})
    return () => {
      keep = false
    }
  }, [album, color, count, w, footer])
  return (
    <canvas
      ref={canvas}
      className="photoMeta"
      width={w}
      height={footer}
      role="img"
      aria-label={album.title + ' ' + niceDate(album.date)}
    />
  )
}

async function printPhoto(
  pics: string[],
  album: Album,
  color: string,
  filter: string,
) {
  const [imgs, stamp] = await Promise.all([
      Promise.all(pics.map(loadImage)),
      makeStamp(album, color, pics.length),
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
async function makeGif(
  pics: string[],
  album: Album,
  color: string,
  filter: string,
) {
  const { GIFEncoder, quantize, applyPalette } = await import('gifenc')
  const gif = GIFEncoder()
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  for (const src of pics) {
    const frame = await createImageBitmap(
      await printPhoto([src], album, color, filter),
    )
    canvas.width = 400
    canvas.height = Math.round((400 * frame.height) / frame.width)
    context.drawImage(frame, 0, 0, canvas.width, canvas.height)
    frame.close()
    const data = context.getImageData(0, 0, canvas.width, canvas.height).data
    const palette = quantize(data, 256)
    gif.writeFrame(applyPalette(data, palette), canvas.width, canvas.height, {
      palette,
      delay: 600,
    })
  }
  gif.finish()
  return new Blob([gif.bytes()], { type: 'image/gif' })
}
export function Photo({
  gif = false,
  album,
  start,
  done,
}: {
  album: Album
  gif?: boolean
  start: number
  done: (b: Blob) => void
}) {
  const [count, setCount] = useState(gif ? 3 : start),
    [pics, setPics] = useState<string[]>([]),
    [cam, setCam] = useState(false),
    [face, setFace] = useState('user'),
    [filter, select] = useState(0),
    [frame, setFrame] = useState(0),
    [error, err] = useState(''),
    [busy, setBusy] = useState(false),
    [timer, wait] = useState(0),
    [delay, setDelay] = useState(false)
  const studio = useRef<HTMLDivElement>(null),
    live = useRef<HTMLVideoElement>(null),
    stream = useRef<MediaStream | null>(null),
    request = useRef(0),
    timeout = useRef<number>(0),
    files = useRef<HTMLInputElement>(null),
    alive = useRef(true),
    urls = useRef<string[]>([])
  const choices = [album.colors[2], '#fffefa', '#413434', '#b85674', '#f9e8ea']
  const filled = pics.length === count,
    { pw, ph, gap, pad, w } = layout(count)
  function stop() {
    request.current++
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
    setCam(false)
  }
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      stream.current?.getTracks().forEach((t) => t.stop())
      clearTimeout(timeout.current)
      urls.current.forEach((t) => URL.revokeObjectURL(t))
    }
  }, [])
  useEffect(() => {
    if (cam && live.current) {
      live.current.srcObject = stream.current
      if (window.matchMedia('(max-width: 730px)').matches)
        studio.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
    }
  }, [cam, face])
  useEffect(() => {
    // Drop discarded captures as soon as the user retakes or shortens a strip.
    urls.current = urls.current.filter((url) => {
      if (pics.includes(url)) return true
      URL.revokeObjectURL(url)
      return false
    })
  }, [pics])
  useEffect(() => {
    window.addEventListener('pagehide', stop)
    return () => window.removeEventListener('pagehide', stop)
  }, [])
  async function enable(mode: string) {
    stop()
    const token = request.current
    setBusy(true)
    err('')
    setFace(mode)
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: mode },
          width: { ideal: 1600 },
          height: { ideal: 1200 },
        },
        audio: false,
      })
      if (!alive.current || token !== request.current) {
        s.getTracks().forEach((t) => t.stop())
        return
      }
      stream.current = s
      s.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (alive.current && stream.current === s) {
          stop()
          err('Kamera terputus. Aktifkan lagi atau unggah foto.')
        }
      })
      setCam(true)
    } catch {
      err(
        'Kamera belum bisa dibuka. Izinkan kamera di browser, unggah foto, atau pakai foto contoh.',
      )
    } finally {
      setBusy(false)
    }
  }
  function add(src: string) {
    setPics((old) => [...old, src].slice(0, count))
    err('')
    if (pics.length + 1 >= count) stop()
  }
  async function shoot() {
    const v = live.current
    if (!v?.videoWidth) {
      err('Kamera belum siap. Coba lagi sebentar.')
      return
    }
    setBusy(true)
    if (delay)
      for (let i = 3; i > 0; i--) {
        wait(i)
        await new Promise((r) => {
          timeout.current = window.setTimeout(r, 1000)
        })
      }
    wait(0)
    if (!alive.current || !stream.current || !v.videoWidth) {
      setBusy(false)
      return
    }
    try {
      const c = document.createElement('canvas')
      c.width = v.videoWidth
      c.height = v.videoHeight
      const g = c.getContext('2d')!
      if (face === 'user') {
        g.translate(c.width, 0)
        g.scale(-1, 1)
      }
      g.drawImage(v, 0, 0)
      const capture = await blob(c)
      if (!alive.current) return
      const src = URL.createObjectURL(capture)
      urls.current.push(src)
      add(src)
    } catch {
      err('Tidak bisa mengambil foto. Coba lagi.')
    } finally {
      setBusy(false)
    }
  }
  async function fromFiles(raw: FileList | null) {
    if (!raw?.length) return
    setBusy(true)
    err('')
    try {
      const resized: Blob[] = []
      for (const f of Array.from(raw).slice(0, count - pics.length)) {
        resized.push(await shrink(f))
        if (!alive.current) return
      }
      const items = resized.map((file) => URL.createObjectURL(file))
      urls.current.push(...items)
      setPics([...pics, ...items])
      if (pics.length + items.length >= count) stop()
    } catch (e) {
      err((e as Error).message)
    } finally {
      setBusy(false)
      if (files.current) files.current.value = ''
    }
  }
  async function finish() {
    setBusy(true)
    try {
      const output = await (gif ? makeGif : printPhoto)(
        pics,
        album,
        choices[frame],
        filters[filter][1],
      )
      if (alive.current) done(output)
    } catch {
      err('Foto belum berhasil dibuat. Coba ganti foto.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="studio" ref={studio}>
      <div className="studioLeft">
        <div
          className={'photoprint grid' + count}
          style={{ background: choices[frame], color: ink(choices[frame]) }}
        >
          <div
            className="shots"
            style={{
              padding: (100 * pad) / w + '% ' + (100 * pad) / w + '% 0',
              gap: (100 * gap) / w + 'cqw',
            }}
          >
            {Array.from({ length: count }, (_, i) => (
              <div
                className="shot"
                key={i}
                style={{ aspectRatio: pw + '/' + ph }}
              >
                {pics[i] ? (
                  <img
                    src={pics[i]}
                    style={{ filter: filters[filter][1] }}
                    alt={'Foto ' + (i + 1)}
                  />
                ) : i === pics.length && cam ? (
                  <>
                    <video
                      ref={live}
                      autoPlay
                      playsInline
                      muted
                      style={{
                        filter: filters[filter][1],
                        transform: face === 'user' ? 'scaleX(-1)' : 'none',
                      }}
                    />
                    {timer > 0 && <strong>{timer}</strong>}
                  </>
                ) : (
                  <>
                    <Pic />
                    <b>{i + 1}</b>
                  </>
                )}
              </div>
            ))}
          </div>
          <Stamp album={album} color={choices[frame]} count={count} />
        </div>
      </div>
      <div className="settings">
        <div className="capture">
          {filled ? (
            <button className="btn sun" disabled={busy} onClick={finish}>
              {busy ? 'Memproses…' : gif ? 'Buat GIF' : 'Cetak Foto'}
            </button>
          ) : (
            <>
              {cam ? (
                <div className="buttons">
                  <button
                    aria-label="Timer 3 detik"
                    aria-pressed={delay}
                    className="iconbtn timer"
                    disabled={busy}
                    onClick={() => setDelay(!delay)}
                  >
                    <Timer />
                  </button>
                  <button disabled={busy} className="btn sun" onClick={shoot}>
                    <Camera />
                    {timer || 'Jepret'} {!timer && pics.length + 1}
                  </button>
                  <button
                    className="iconbtn"
                    disabled={busy}
                    aria-label="Ganti kamera"
                    onClick={() =>
                      enable(face === 'user' ? 'environment' : 'user')
                    }
                  >
                    <SwitchCamera />
                  </button>
                </div>
              ) : (
                <button
                  disabled={busy}
                  className="btn navy"
                  onClick={() => enable(face)}
                >
                  <Camera />
                  {busy ? 'Menyiapkan…' : 'Aktifkan Kamera'}
                </button>
              )}
              <input
                hidden
                ref={files}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => fromFiles(e.target.files)}
              />
              <button
                disabled={busy}
                className="btn outline"
                onClick={() => files.current?.click()}
              >
                <ImagePlus />
                Unggah Foto
              </button>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="choices">
            {pics.length > 0 && (
              <button
                disabled={busy}
                className="textlink"
                onClick={() => setPics(pics.slice(0, -1))}
              >
                <RefreshCw size={17} />
                Ulangi foto terakhir
              </button>
            )}
            {!filled && (
              <button
                disabled={busy}
                className="textlink"
                onClick={() => {
                  setPics([
                    ...pics,
                    ...[0, 1, 6, 3]
                      .slice(pics.length, count)
                      .map((i) => photos[i]),
                  ])
                  stop()
                  err('')
                }}
              >
                Pakai foto contoh
              </button>
            )}
          </div>
        </div>
        {gif ? (
          <h3>GIF · Ambil tiga pose</h3>
        ) : (
          <fieldset>
            <legend>Jumlah foto</legend>
            <div className="choices">
              {[1, 2, 3, 4].map((n) => (
                <button
                  disabled={busy}
                  key={n}
                  aria-pressed={n === count}
                  onClick={() => {
                    setCount(n)
                    setPics(pics.slice(0, n))
                    if (pics.length >= n) stop()
                  }}
                >
                  {n} foto
                </button>
              ))}
            </div>
          </fieldset>
        )}
        <fieldset>
          <legend>Warna bingkai</legend>
          <div className="choices swatches">
            {choices.map((c, i) => (
              <button
                key={i}
                aria-label={
                  ['Tema acara', 'Putih', 'Espresso', 'Fuchsia', 'Pink muda'][i]
                }
                disabled={busy}
                aria-pressed={i === frame}
                onClick={() => setFrame(i)}
                style={{ background: c, color: ink(c) }}
              >
                {i === frame && <Check size={19} />}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Filter</legend>
          <div className="choices">
            {filters.map(([f], i) => (
              <button
                key={i}
                disabled={busy}
                aria-pressed={i === filter}
                onClick={() => select(i)}
              >
                {f}
              </button>
            ))}
          </div>
        </fieldset>
      </div>
    </div>
  )
}
