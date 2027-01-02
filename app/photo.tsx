import { makeStamp } from './print-art'
import {
  capturePose,
  compose,
  type Capture,
  type PrintSet,
} from './session-media'

import { printLayout as layout } from './print-layout'
import { useEffect, useState, useRef } from 'react'
import {
  Camera,
  RefreshCw,
  SwitchCamera,
  ImagePlus,
  Timer,
  Image as Pic,
} from './icons'
import { niceDate, photos } from './shared'
import { shrink, ink } from './files'
import type { Album } from '../lib/model'
const filters = [
  ['Asli', 'none'],
  ['Lembut', 'brightness(1.07) contrast(.92) saturate(1.08) blur(.45px)'],
  ['Cerah', 'brightness(1.13) saturate(1.05) contrast(.97)'],
  ['Film', 'sepia(.29) saturate(1.24) contrast(.95)'],
  ['Monokrom', 'grayscale(1) contrast(1.15)'],
]
export function Stamp({
  template = 0,
  album,
  color,
  count,
}: {
  template?: number
  album: Album
  color: string
  count: number
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const { w, footer } = layout(count)
  useEffect(() => {
    let keep = true
    makeStamp(album, color, count, template)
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
  }, [album, color, count, w, footer, template])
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

export function Photo({
  album,
  count,
  changeCount,
  color,
  template,
  demo,
  done,
  back,
}: {
  album: Album
  count: number
  changeCount: (n: number) => void
  color: string
  template: number
  demo: boolean
  done: (set: PrintSet) => void
  back: () => void
}) {
  const [pics, setPics] = useState<(Capture & { url: string })[]>([])
  const [face, setFace] = useState('user')
  const [filter, select] = useState(0)
  const [error, err] = useState('')
  const [busy, setBusy] = useState('')
  const [timer, wait] = useState(0)
  const [exposure, snap] = useState(0)
  const [delay, setDelay] = useState(false)
  const [cam, setCam] = useState(false)
  const live = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const request = useRef(0)
  const files = useRef<HTMLInputElement>(null)
  const alive = useRef(true)
  const urls = useRef(new Set<string>())
  const { pw, ph, gap, pad, w } = layout(count)
  function stop() {
    request.current++
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
    setCam(false)
  }
  async function enable(mode: string) {
    stop()
    const token = request.current
    setBusy('Menyiapkan kamera…')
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
          setBusy('')
          err('Kamera terputus. Aktifkan lagi atau unggah foto.')
        }
      })
      if (live.current) live.current.srcObject = s
      setCam(true)
    } catch {
      if (token === request.current)
        err('Izinkan kamera di browser, atau pilih foto dari galeri HP.')
    } finally {
      if (token === request.current) setBusy('')
    }
  }
  useEffect(() => {
    alive.current = true
    void enable('user')
    function hide() {
      stop()
      wait(0)
      setBusy('')
    }
    window.addEventListener('pagehide', hide)
    return () => {
      window.removeEventListener('pagehide', hide)
      alive.current = false
      stop()
      urls.current.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [])
  async function finish(items: Capture[]) {
    stop()
    setBusy('Menyiapkan foto, GIF, dan klip…')
    try {
      const result = await compose(
        items,
        album,
        color,
        filters[filter][1],
        template,
      )
      if (alive.current) done(result)
    } catch {
      err('Hasil belum bisa dibuat. Coba lagi atau ulangi fotonya.')
    } finally {
      setBusy('')
    }
  }
  async function add(items: Capture[]) {
    if (!alive.current) return
    const next = [
      ...pics,
      ...items.map((item) => {
        const url = URL.createObjectURL(item.still)
        urls.current.add(url)
        return { ...item, url }
      }),
    ]
    setPics(next)
    err('')
    if (next.length === count) await finish(next)
    else setBusy('')
  }
  function undo() {
    const last = pics.at(-1)
    if (!last || busy) return
    URL.revokeObjectURL(last.url)
    urls.current.delete(last.url)
    setPics(pics.slice(0, -1))
    err('')
  }
  async function shoot() {
    const v = live.current
    if (!v?.videoWidth || v.readyState < 2)
      return err('Kamera belum siap. Coba lagi sebentar.')
    const token = request.current
    const valid = () =>
      alive.current && token === request.current && !!stream.current
    err('')
    setBusy('Bersiap…')
    try {
      for (let i = delay ? 3 : 0; i > 0; i--) {
        wait(i)
        await new Promise((resolve) => window.setTimeout(resolve, 1000))
        if (!valid()) return
      }
      wait(0)
      snap((n) => n + 1)
      setBusy('Tahan pose sebentar…')
      const pose = await capturePose(v, face === 'user', valid)
      if (valid()) await add([pose])
    } catch {
      if (valid()) {
        err('Foto belum tertangkap. Coba lagi.')
        setBusy('')
      }
    }
  }
  async function fromFiles(raw: File[]) {
    if (!raw.length) return
    setBusy('Membuka foto…')
    try {
      const items: Capture[] = []
      for (const f of raw.slice(0, count - pics.length)) {
        items.push({ still: await shrink(f), motion: [] })
      }
      await add(items)
    } catch (e) {
      err((e as Error).message)
      setBusy('')
    }
  }
  async function examples() {
    setBusy('Membuka contoh…')
    try {
      const items = await Promise.all(
        [0, 1, 6, 3].slice(pics.length, count).map(
          async (i) =>
            new File([await (await fetch(photos[i])).blob()], 'demo.webp', {
              type: 'image/webp',
            }),
        ),
      )
      await fromFiles(items)
    } catch {
      err('Foto contoh belum termuat. Coba lagi.')
      setBusy('')
    }
  }
  const full = pics.length === count
  return (
    <div className="studio guestStudio">
      <div className="studioLeft">
        <div
          className={'photoprint grid' + count}
          style={{ background: color, color: ink(color) }}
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
                key={i}
                className="shot"
                style={{ aspectRatio: pw + '/' + ph }}
              >
                {pics[i] ? (
                  <img
                    src={pics[i].url}
                    style={{ filter: filters[filter][1] }}
                    alt={'Foto ' + (i + 1)}
                  />
                ) : (
                  <>
                    <Pic />
                    <b>{i + 1}</b>
                  </>
                )}
              </div>
            ))}
          </div>
          <Stamp
            album={album}
            color={color}
            count={count}
            template={template}
          />
        </div>
      </div>
      <div className="settings">
        {!pics.length && (
          <div className="poseCount" role="group" aria-label="Jumlah foto">
            <span>Jumlah foto</span>
            {[1, 2, 3, 4].map((n) => (
              <button
                key={n}
                disabled={!!busy && busy !== 'Menyiapkan kamera…'}
                aria-pressed={count === n}
                onClick={() => changeCount(n)}
              >
                {n}
              </button>
            ))}
          </div>
        )}
        <div
          className="viewfinder"
          hidden={!cam}
          style={{ aspectRatio: pw + '/' + ph }}
        >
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
          {timer > 0 && <strong key={timer}>{timer}</strong>}
          {exposure > 0 && (
            <span
              key={'shot' + exposure}
              className="cameraExposure"
              aria-hidden="true"
            />
          )}
        </div>
        <div className="capture">
          {busy && <p role="status">{busy}</p>}
          {error && <p role="alert">{error}</p>}
          {full && busy ? null : full ? (
            <button
              className="btn sun"
              disabled={!!busy}
              onClick={() => finish(pics)}
            >
              Proses foto
            </button>
          ) : cam ? (
            <div className="buttons">
              <button
                aria-label="Timer 3 detik"
                aria-pressed={delay}
                className="iconbtn timer"
                disabled={!!busy}
                onClick={() => setDelay(!delay)}
              >
                <Timer />
              </button>
              <button disabled={!!busy} className="btn sun" onClick={shoot}>
                <Camera />
                Jepret {pics.length + 1} / {count}
              </button>
              <button
                className="iconbtn"
                disabled={!!busy}
                aria-label="Ganti kamera"
                onClick={() => enable(face === 'user' ? 'environment' : 'user')}
              >
                <SwitchCamera />
              </button>
            </div>
          ) : (
            <button
              className="btn sun"
              disabled={!!busy}
              onClick={() => enable(face)}
            >
              <Camera />
              Aktifkan kamera
            </button>
          )}
          <input
            type="file"
            ref={files}
            hidden
            multiple
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              void fromFiles(Array.from(e.target.files || []))
              e.target.value = ''
            }}
          />
          <div className="choices">
            {!full && (
              <button
                disabled={!!busy && busy !== 'Menyiapkan kamera…'}
                className="textlink"
                onClick={() => {
                  if (!cam) {
                    stop()
                    setBusy('')
                  }
                  files.current?.click()
                }}
              >
                <ImagePlus size={17} />
                Unggah foto
              </button>
            )}
            {pics.length > 0 && (
              <button className="textlink" disabled={!!busy} onClick={undo}>
                <RefreshCw size={16} />
                Ulangi terakhir
              </button>
            )}
            {demo && !full && (
              <button
                className="textlink"
                disabled={!!busy && busy !== 'Menyiapkan kamera…'}
                onClick={() => {
                  stop()
                  void examples()
                }}
              >
                Pakai foto contoh
              </button>
            )}
          </div>
        </div>
        <fieldset>
          <legend>Filter</legend>
          <div className="choices">
            {filters.map(([f], i) => (
              <button
                key={f}
                aria-pressed={i === filter}
                disabled={!!busy}
                onClick={() => select(i)}
              >
                {f}
              </button>
            ))}
          </div>
        </fieldset>
        <button
          className="textlink"
          disabled={!!busy && busy !== 'Menyiapkan kamera…'}
          onClick={back}
        >
          Ganti bingkai
        </button>
      </div>
    </div>
  )
}
