import './guest-session.css'
import { Bouquet, Ink, Petals } from './stationery'
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookHeart,
  Camera,
  Check,
  Download,
  Images,
  Printer,
  RotateCcw,
  Video,
} from 'lucide-react'
import type { Album, Entry } from '../lib/model'
import { assetNames } from '../lib/keepsake'
import { packageSession, sendFile, type Delivery } from './delivery'
import { Photo, Stamp } from './photo'
import { printLayout } from './print-layout'
import { Recorder } from './recorder'
import { niceDate, photos } from './shared'
import { ink } from './files'
import { service } from './paths'
import type { PrintSet } from './session-media'

type Props = {
  album: Album
  event?: string
  start?: number
  gallery: () => void
  edit?: () => void
  refresh: () => void
  remember: (items: Entry[]) => void
}
const templates = ['Romansa', 'Klasik', 'Film']
const stages = ['Bingkai', 'Foto', 'Video', 'Pesan', 'Hasil']
function Book({
  album,
  sign,
  edit,
  refresh,
  gallery,
  demo,
  initialName,
}: {
  initialName: string
  album: Album
  sign: (name: string) => void
  edit?: () => void
  refresh: () => void
  gallery: () => void
  demo: boolean
}) {
  const [name, setName] = useState(initialName)
  const [replay, restart] = useState(0)
  const [opened, open] = useState(
    () =>
      !!initialName ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [revealed, reveal] = useState(opened)
  useEffect(() => {
    if (revealed) return
    const first = setTimeout(() => open(true), 2100)
    const second = setTimeout(() => reveal(true), 3060)
    return () => {
      clearTimeout(first)
      clearTimeout(second)
    }
  }, [revealed])
  function skip() {
    open(true)
    reveal(true)
  }
  return (
    <div
      className={
        'theatre' + (opened ? ' isOpen' : '') + (revealed ? ' isReady' : '')
      }
      style={
        {
          '--ribbon': album.colors[0],
          '--sheet': album.colors[2],
        } as CSSProperties
      }
    >
      <Bouquet className="gardenStart" />
      <Bouquet className="gardenEnd" />
      {opened && <Petals />}
      {!revealed && (
        <div className="revealScene">
          <div className="drape left" />
          <div className="drape right" />
          <button className="skipScene" onClick={skip}>
            Lewati animasi <ArrowRight size={16} />
          </button>
        </div>
      )}
      <div className="guestBook" key={replay}>
        <div className="bookLeaf" aria-hidden="true">
          <div className="bookFront" style={{ color: ink(album.colors[2]) }}>
            <span>Buku tamu</span>
            <img src={album.cover} alt="" />
            <strong>{album.title}</strong>
            <span>{niceDate(album.date)}</span>
          </div>
          <div className="bookBack">
            <img src={album.cover} alt="" />
            <em>{album.title}</em>
            <span>{niceDate(album.date)}</span>
          </div>
        </div>
        <form
          className="inscription"
          inert={!revealed}
          onSubmit={(e) => {
            e.preventDefault()
            if (name.trim() && !album.closed) sign(name.trim())
          }}
        >
          <span className="silkMarker" aria-hidden="true" />
          <img className="bookPortrait" src={album.cover} alt="Sampul acara" />
          <p>Selamat datang di buku tamu</p>
          <h1>{album.title}</h1>
          <p>{niceDate(album.date)}</p>
          {album.closed ? (
            <>
              <p role="status">Buku tamu sedang ditutup untuk kiriman baru.</p>
              <button className="textlink" type="button" onClick={refresh}>
                Periksa lagi
              </button>
            </>
          ) : (
            <>
              <label
                className={'guestSignature' + (name.trim() ? ' signed' : '')}
              >
                Nama kamu
                <input
                  name="author"
                  value={name}
                  maxLength={40}
                  required
                  autoComplete="off"
                  placeholder="Tulis namamu di sini"
                  onChange={(e) => setName(e.target.value)}
                />
                {name.trim() && <Ink />}
              </label>
              <button className="btn sun" disabled={!name.trim()}>
                Mulai sesi foto <ArrowRight size={18} />
              </button>
              <small>
                {demo
                  ? 'Ini demo. Hasil hanya tersimpan sementara di tab ini.'
                  : album.locked
                    ? 'Saat dicetak, hasil dan pesan tersimpan otomatis di album privat penyewa.'
                    : 'Saat dicetak, hasil dan pesan bisa dilihat semua pemegang tautan acara.'}
              </small>
            </>
          )}
          <div className="buttons">
            {!album.locked && !demo && (
              <button type="button" className="textlink" onClick={gallery}>
                <Images size={17} />
                Lihat galeri
              </button>
            )}
            <button
              type="button"
              className="textlink replayBook"
              onClick={() => {
                open(false)
                reveal(false)
                restart((n) => n + 1)
              }}
            >
              <RotateCcw size={15} /> Ulangi animasi
            </button>
            {edit && (
              <button type="button" className="textlink" onClick={edit}>
                Edit sampul demo
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}

function TemplateSample({
  album,
  color,
  styleId,
  count,
}: {
  album: Album
  color: string
  styleId: number
  count: number
}) {
  const { pw, ph, w, pad, gap } = printLayout(count)
  return (
    <span className={'photoprint grid' + count} style={{ background: color }}>
      <span
        className="shots"
        style={{
          padding: (100 * pad) / w + '% ' + (100 * pad) / w + '% 0',
          gap: (100 * gap) / w + 'cqw',
        }}
      >
        {[0, 1, 2, 6].slice(0, count).map((i) => (
          <span className="shot" key={i} style={{ aspectRatio: pw + '/' + ph }}>
            <img
              alt=""
              src={photos[i].replace('/photos/', '/photos/preview/')}
            />
          </span>
        ))}
      </span>
      <Stamp count={count} album={album} color={color} template={styleId} />
    </span>
  )
}

function Clip({ file }: { file: Blob }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    const url = URL.createObjectURL(file)
    setSrc(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  if (!src) return null
  return file.type.startsWith('audio') ? (
    <audio controls src={src} />
  ) : file.type.startsWith('video') ? (
    <video controls playsInline src={src} />
  ) : (
    <img src={src} alt="Pratinjau foto berbingkai" />
  )
}

function Finish({
  items,
  event,
  album,
  restart,
  gallery,
  burst,
}: {
  items: Delivery[]
  event?: string
  album: Album
  restart: () => void
  gallery: () => void
  burst: boolean
}) {
  const [selected, choose] = useState(0)
  const [saved, save] = useState(event ? 0 : items.length)
  const [error, fail] = useState('')
  const [attempt, retry] = useState(0)
  const cursor = useRef(0)
  const current = items[selected]
  useEffect(() => {
    if (!event) return
    const controller = new AbortController()
    async function run(eventId: string) {
      fail('')
      for (; cursor.current < items.length; ) {
        const timeout = window.setTimeout(() => controller.abort(), 75000)
        try {
          await sendFile(eventId, items[cursor.current], controller.signal)
          save(++cursor.current)
        } catch (e) {
          fail(
            e instanceof Error && e.name === 'Error'
              ? e.message
              : 'Koneksi terputus. Jangan tutup tab ini.',
          )
          return
        } finally {
          clearTimeout(timeout)
        }
      }
    }
    void run(event)
    return () => controller.abort()
  }, [event, items, attempt])
  const complete = saved === items.length
  const exhibit = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (complete) return
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [complete])
  return (
    <div className="delivery">
      <div className="exhibit" ref={exhibit}>
        <Petals />
        <div className="printer" key={selected}>
          {current.type === 'Ucapan' ? (
            <blockquote>{current.note}</blockquote>
          ) : current.type === 'Video' ? (
            <video
              controls
              autoPlay
              muted={current.variant === 'live'}
              playsInline
              loop={current.variant === 'live'}
              src={current.src}
            />
          ) : current.type === 'Suara' ? (
            <audio controls src={current.src} />
          ) : (
            <img src={current.src} alt={assetNames[current.variant]} />
          )}
        </div>
        <button
          className="btn outline"
          disabled={!complete}
          onClick={() => window.print()}
        >
          <Printer size={18} />
          Cetak ke printer
        </button>
      </div>
      <div className="downloads">
        <h1>
          Kenanganmu, <em>{current.author}.</em>
        </h1>
        {!event ? (
          <p>Demo ini hanya tersimpan di tab ini.</p>
        ) : complete ? (
          <p role="status" className="saved">
            <Check size={18} />
            Semua hasil tersimpan di album acara.
          </p>
        ) : error ? (
          <div role="alert">
            {error} {saved} dari {items.length} tersimpan.
            <button
              className="textlink"
              onClick={() => {
                fail('')
                retry((n) => n + 1)
              }}
            >
              Coba simpan lagi
            </button>
          </div>
        ) : (
          <div role="status">
            <p>
              Menyimpan {saved + 1} dari {items.length}. Tetap di halaman ini.
            </p>
            <progress value={saved} max={items.length} />
          </div>
        )}
        <p className="fileHint">
          Ketuk judul untuk melihat hasil, atau unduh file satu per satu.
        </p>
        {items.map((entry, i) => (
          <div className="downloadRow" key={entry.id}>
            <button
              aria-pressed={i === selected}
              onClick={() => {
                choose(i)
                if (window.innerWidth <= 730)
                  exhibit.current?.scrollIntoView({ block: 'start' })
              }}
            >
              {assetNames[entry.variant]}{' '}
              <small>{entry.ext.toUpperCase()}</small>
            </button>
            <a
              download={
                'OhSnap-' +
                entry.variant +
                '-' +
                entry.id.slice(-6) +
                '.' +
                entry.ext
              }
              href={entry.src}
              aria-label={'Unduh ' + assetNames[entry.variant]}
            >
              <Download size={17} />
              Unduh
            </a>
          </div>
        ))}
        <small>
          {burst
            ? 'Live Photo berupa klip gerak berbingkai.'
            : 'Foto unggahan dibuat menjadi animasi berbingkai.'}
        </small>
        {complete && (
          <div className="buttons">
            <button className="btn sun" onClick={restart}>
              <BookHeart size={18} />
              Tamu berikutnya
            </button>
            {!album.locked && (
              <button className="textlink" onClick={gallery}>
                Lihat galeri
              </button>
            )}
            {!event && (
              <a className="textlink" href={service('booking')}>
                Pesan photobooth
              </a>
            )}
          </div>
        )}
      </div>
      <img className="sessionPrint" src={items[0].src} alt="Foto siap cetak" />
    </div>
  )
}

export function GuestSession({
  album,
  event,
  start,
  edit,
  refresh,
  gallery,
  remember,
}: Props) {
  const [stage, go] = useState(-1)
  const [name, sign] = useState('')
  const [template, pick] = useState(0)
  const [count, setCount] = useState(start ?? 3)
  const [set, photosReady] = useState<PrintSet>()
  const [video, setVideo] = useState<Blob>()
  const [voice, setVoice] = useState<Blob>()
  const [note, write] = useState('')
  const [recording, lock] = useState(false)
  const [items, deliver] = useState<Delivery[]>([])
  const [next, again] = useState(0)
  const area = useRef<HTMLDivElement>(null)
  const colors = [album.colors[2], '#fffdfa', '#31232b', '#b85674', '#f9e8ea']
  const [shade, tint] = useState(0)
  const color = colors[shade]
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    area.current?.focus({ preventScroll: true })
  }, [stage])
  useEffect(
    () => () => {
      if (event) items.forEach((item) => URL.revokeObjectURL(item.src))
    },
    [event, items],
  )
  function reset() {
    photosReady(undefined)
    setVideo(undefined)
    setVoice(undefined)
    write('')
    deliver([])
    pick(0)
    tint(0)
    setCount(start ?? 3)
    sign('')
    again((n) => n + 1)
    go(-1)
  }
  function finish() {
    if (!set || recording || items.length) return
    const result = packageSession(set, name, video, voice, note.trim())
    if (!event) remember(result.map(({ file, ...e }) => e))
    deliver(result)
    go(4)
  }
  if (stage === -1)
    return (
      <Book
        key={next}
        initialName={name}
        album={album}
        gallery={gallery}
        edit={edit}
        refresh={refresh}
        demo={!event}
        sign={(s) => {
          sign(s)
          go(0)
        }}
      />
    )
  return (
    <div className={'guestDesk step' + stage} tabIndex={-1} ref={area}>
      <ol className="sessionProgress" aria-label="Tahap sesi foto">
        {stages.map((s, i) => (
          <li
            key={s}
            aria-current={i === stage ? 'step' : undefined}
            className={i <= stage ? 'reached' : ''}
          >
            {s}
          </li>
        ))}
      </ol>
      {stage === 0 && (
        <div className="templateChooser">
          <h1>
            Pilih <em>bingkaimu.</em>
          </h1>
          <p>
            {album.title} · {name}
          </p>
          <div className="templates">
            {templates.map((style, i) => (
              <button
                key={style}
                aria-label={style}
                aria-pressed={template === i}
                onClick={() => {
                  pick(i)
                  tint(i)
                }}
              >
                <span className="samplePaper" key={count}>
                  <TemplateSample
                    album={album}
                    count={count}
                    color={template === i ? color : colors[i]}
                    styleId={i}
                  />
                </span>
                <span>
                  {style}
                  {template === i && <Check size={16} />}
                </span>
              </button>
            ))}
          </div>
          <div className="frameOptions">
            <fieldset>
              <legend>Jumlah foto</legend>
              <div className="choices">
                {[1, 2, 3, 4].map((n) => (
                  <button
                    aria-pressed={count === n}
                    key={n}
                    onClick={() => setCount(n)}
                  >
                    {n} foto
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>Warna bingkai</legend>
              <div className="choices swatches">
                {colors.map((c, i) => (
                  <button
                    key={i}
                    aria-label={
                      [
                        'Tema acara',
                        'Putih',
                        'Espresso',
                        'Fuchsia',
                        'Pink muda',
                      ][i]
                    }
                    aria-pressed={shade === i}
                    onClick={() => tint(i)}
                    style={{ background: c, color: ink(c) }}
                  >
                    {shade === i && <Check size={17} />}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
          <div className="buttons">
            <button className="textlink" onClick={() => go(-1)}>
              <ArrowLeft size={16} />
              Ganti nama
            </button>
            <button className="btn sun" onClick={() => go(1)}>
              <Camera size={19} />
              Buka kamera
            </button>
          </div>
        </div>
      )}
      {stage === 1 && (
        <>
          <h1>
            Siap, <em>{name}?</em>
          </h1>
          <Photo
            album={album}
            color={color}
            count={count}
            changeCount={setCount}
            template={template}
            demo={!event}
            back={() => go(0)}
            done={(result) => {
              photosReady(result)
              go(2)
            }}
          />
        </>
      )}
      {(stage === 2 || stage === 3) && set && (
        <div className="messageGrid">
          <div className="proof">
            <Clip file={set.framed} />
            <button
              className="textlink"
              disabled={recording}
              onClick={() => {
                photosReady(undefined)
                go(1)
              }}
            >
              <RotateCcw size={16} />
              Ulangi foto
            </button>
          </div>
          <div className="messagePane" key={stage}>
            {stage === 2 ? (
              <>
                <h1>
                  Video <em>ucapan.</em>
                </h1>
                <Recorder
                  key="video"
                  video
                  demo={!event}
                  recording={lock}
                  done={(file) => {
                    setVideo(file)
                    go(3)
                  }}
                />
                <button
                  className="textlink"
                  disabled={recording}
                  onClick={() => {
                    setVideo(undefined)
                    go(3)
                  }}
                >
                  Lewati video <ArrowRight size={16} />
                </button>
              </>
            ) : (
              <>
                <h1>
                  Pesan <em>untuk mereka.</em>
                </h1>
                {voice ? (
                  <div className="voiceReview">
                    <Clip file={voice} />
                    <button
                      className="textlink"
                      onClick={() => setVoice(undefined)}
                    >
                      Rekam ulang
                    </button>
                  </div>
                ) : (
                  <Recorder
                    key="voice"
                    video={false}
                    demo={!event}
                    recording={lock}
                    done={setVoice}
                  />
                )}
                <label className="field">
                  Catatan (opsional)
                  <textarea
                    value={note}
                    rows={3}
                    maxLength={240}
                    placeholder={'Untuk ' + album.title + '…'}
                    onChange={(e) => write(e.target.value)}
                  />
                </label>
                <small>
                  {!event
                    ? 'Hasil demo hanya tersimpan sementara.'
                    : album.locked
                      ? 'Hasil dan pesan otomatis disimpan ke album privat saat dicetak.'
                      : 'Hasil dan pesan akan dibagikan ke galeri terbuka acara.'}
                </small>
                <button
                  className="btn sun finishSession"
                  disabled={recording}
                  onClick={finish}
                >
                  <Printer size={18} />
                  Cetak foto
                </button>
                <button
                  className="textlink"
                  disabled={recording}
                  onClick={() => go(2)}
                >
                  <Video size={16} />
                  {video ? 'Ulangi video' : 'Tambah video'}
                </button>
              </>
            )}
          </div>
        </div>
      )}
      {stage === 4 && set && (
        <Finish
          items={items}
          event={event}
          album={album}
          gallery={gallery}
          restart={reset}
          burst={set.burst}
        />
      )}
    </div>
  )
}
