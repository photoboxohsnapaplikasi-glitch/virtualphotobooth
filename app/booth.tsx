import './flows.css'
import { service, base } from './paths'
import {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  useCallback,
} from 'react'
import {
  Camera,
  MailOpen,
  Download,
  BookHeart,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  CalendarDays,
  MessageSquareHeart,
} from './icons'
import { wa, niceDate, SubHeader, themes, photos, Modal } from './shared'
import Cover from './cover'
import { GuestSession } from './guest-session'
import { caption, type Album, type Entry, today } from '../lib/model'
const tabs = ['Galeri', 'Buku kenangan', 'Dinding ucapan']
function Post({ entry: e }: { entry: Entry }) {
  return (
    <div className="post">
      {['Foto', 'GIF'].includes(e.type) ? (
        <img src={e.src} alt={'Foto dari ' + e.author} loading="lazy" />
      ) : e.type === 'Video' ? (
        <video
          playsInline
          controls
          preload="none"
          aria-label={e.type + ' dari ' + e.author}
          src={e.src}
        />
      ) : e.type === 'Suara' ? (
        <audio
          controls
          src={e.src}
          preload="none"
          aria-label={'Pesan suara dari ' + e.author}
        />
      ) : (
        <MailOpen size={40} />
      )}
      {e.note && <p>{e.note}</p>}
      <div>
        <b>{e.author}</b>
        {e.src && e.type !== 'Ucapan' && (
          <a
            aria-label={'Unduh ' + e.type.toLowerCase()}
            className="iconbtn"
            download={'ohsnap-' + e.id + '.' + e.ext}
            href={e.src}
          >
            <Download size={20} />
          </a>
        )}
      </div>
    </div>
  )
}
function DemoClock({
  deadline,
  expire,
}: {
  deadline: number
  expire: () => void
}) {
  const remaining = () => Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
  const [seconds, tick] = useState(remaining)
  useEffect(() => {
    const update = () => {
      const left = remaining()
      tick(left)
      if (!left) expire()
    }
    const interval = window.setInterval(update, 1000)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', update)
    }
  }, [deadline, expire])
  return (
    <>
      Demo · {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
    </>
  )
}

export default function Booth({ guest = false }: { guest?: boolean }) {
  const query = new URLSearchParams(location.search)
  const guided = !guest && (query.get('guest') === '1' || query.has('layout'))
  const exampleName = (
    new URLSearchParams(location.hash.slice(1)).get('title') || ''
  )
    .trim()
    .slice(0, 48)
  const theme = themes[Number(query.get('theme'))] || themes[0]
  const [mode, view] = useState(guest ? 'loading' : guided ? 'cover' : 'intro'),
    [album, setAlbum] = useState<Album>({
      title: guided && exampleName ? exampleName : 'Nara & Arka',
      date: guided ? today() : '',
      colors: theme.c,
      cover: base + 'photos/ceremony.webp',
    }),
    [a, first] = useState(
      guided ? exampleName.split(' & ')[0].slice(0, 24) : '',
    ),
    [b, second] = useState(
      guided ? (exampleName.split(' & ')[1] || '').slice(0, 24) : '',
    ),
    [date, setDate] = useState(''),
    [entries, save] = useState<Entry[]>([]),
    [error, err] = useState(''),
    [tab, choose] = useState(0),
    [page, flip] = useState(0),
    [zoom, setZoom] = useState<Entry>()
  const [phone, setPhone] = useState('')
  const [deadline, begin] = useState(() => (guided ? Date.now() + 900000 : 0))
  const [refreshing, setRefreshing] = useState(false)
  const pending = useRef<AbortController | null>(null)
  const viewer = query.get('viewer') || ''
  const layout = Number(query.get('layout'))
  const start = [1, 2, 3, 4].includes(layout) ? layout : undefined
  const access = viewer ? '&viewer=' + encodeURIComponent(viewer) : ''
  const id = useRef(''),
    urls = useRef<string[]>([]),
    title = useRef<HTMLHeadingElement>(null)
  const expire = useCallback(() => {
    urls.current.splice(0).forEach((url) => URL.revokeObjectURL(url))
    save([])
    setZoom(undefined)
    begin(0)
    view('expired')
  }, [])
  async function refresh(init = false) {
    pending.current?.abort()
    const controller = new AbortController()
    pending.current = controller
    setRefreshing(true)
    try {
      const res = await fetch(
        '/api/event?id=' +
          encodeURIComponent(id.current) +
          access +
          (init ? '&summary=1' : ''),
        { cache: 'no-store', signal: controller.signal },
      )
      if (!res.ok) throw Error()
      const v = (await res.json()) as {
        album: Album
        entries?: Entry[]
        count?: number
      }
      if (controller.signal.aborted) return
      setAlbum(v.album)
      if (v.entries) save(v.entries)
      err('')
      if (init) view('cover')
    } catch {
      if (controller.signal.aborted) return
      err(
        'Album belum bisa dibuka. Periksa tautan atau koneksi lalu coba lagi.',
      )
      if (init) view('error')
    } finally {
      if (pending.current === controller) {
        pending.current = null
        setRefreshing(false)
      }
    }
  }
  useEffect(() => {
    if (guest) {
      id.current = new URLSearchParams(location.search).get('id') || ''
      refresh(true)
    } else setDate(today())
    return () => {
      pending.current?.abort()
      urls.current.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [])
  useEffect(() => {
    if (guest && mode === 'gallery') {
      refresh()
      const t = window.setInterval(() => {
        if (!document.hidden && !pending.current) refresh()
      }, 15000)
      return () => {
        clearInterval(t)
        pending.current?.abort()
      }
    }
  }, [mode, guest])
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    title.current?.focus({ preventScroll: true })
  }, [mode])
  function go(m: string) {
    err('')
    view(m)
  }
  const demoTitle = caption(a, b) || 'Nara & Arka'
  const heading = (s: string) => (
    <h1 ref={title} tabIndex={-1}>
      {s}
    </h1>
  )
  const shown = tab === 2 ? entries.filter((e) => e.note) : entries
  return (
    <>
      <SubHeader
        title={
          guest ? (
            'Album acara'
          ) : deadline ? (
            <DemoClock deadline={deadline} expire={expire} />
          ) : (
            'Mode demo'
          )
        }
      />
      <main
        className={'flow paper' + (mode === 'cover' ? ' guestFlow' : '')}
        style={mode === 'gallery' ? { backgroundColor: album.colors[2] } : {}}
      >
        {mode === 'expired' && (
          <div className="panel center">
            {heading('Demo selesai')}
            <p>Sesi 15 menit berakhir. Kiriman demo sudah dihapus.</p>
            <a className="btn navy" href={service('booking')}>
              Booking sekarang
            </a>
          </div>
        )}
        {mode === 'loading' && (
          <p className="center" role="status">
            Membuka album…
          </p>
        )}
        {mode === 'error' && (
          <div className="panel center">
            <p role="alert">{error}</p>
            <button
              className="btn navy"
              disabled={refreshing}
              onClick={() => refresh(true)}
            >
              Coba Lagi
            </button>
          </div>
        )}
        {mode === 'intro' && (
          <div className="opener">
            <Cover album={{ ...album, title: demoTitle, date }} />
            <form
              className="panel"
              onSubmit={(e) => {
                e.preventDefault()
                if (!deadline) begin(Date.now() + 900000)
                setAlbum({ ...album, title: demoTitle, date })
                go('cover')
              }}
            >
              <span className="script">
                {start ? 'Demo format ' + start + ' foto' : 'Demo photobooth'}
              </span>
              {heading('Buku tamu kalian')}
              <p>
                Tulis nama kalian untuk melihatnya di sampul dan bingkai foto.
                Kosongkan untuk mencoba dengan nama contoh.
              </p>
              <div className="two">
                <label className="field">
                  Nama kamu
                  <input
                    value={a}
                    onChange={(e) => first(e.target.value)}
                    placeholder="Nara"
                    maxLength={24}
                  />
                </label>
                <label className="field">
                  Nama pasangan
                  <input
                    value={b}
                    onChange={(e) => second(e.target.value)}
                    placeholder="Arka"
                    maxLength={24}
                  />
                </label>
              </div>
              <label className="field">
                Tanggal acara
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>
              <label className="field">
                WhatsApp (opsional)
                <input
                  name="phone"
                  autoComplete="tel"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="08…"
                  maxLength={16}
                />
              </label>
              <a
                className="textlink"
                href={wa(
                  'Halo Ohsnap! Saya ingin konsultasi untuk ' +
                    demoTitle +
                    (date ? ' pada ' + niceDate(date) : '') +
                    (phone ? '. WhatsApp saya ' + phone : ''),
                )}
              >
                Konsultasi via WhatsApp
              </a>
              <p>
                Coba selama 15 menit. Pilih 1–4 foto, rekam video dan suara,
                lalu unduh hasilnya satu per satu.
              </p>
              <button className="btn sun" type="submit">
                <BookHeart />
                Mulai Demo
              </button>
              <small>
                Hasil demo hanya ada di tab ini sampai halaman dimuat ulang atau
                ditutup.
              </small>
            </form>
          </div>
        )}
        {mode === 'cover' && (
          <GuestSession
            album={album}
            event={guest ? id.current : undefined}
            start={start}
            gallery={() => {
              flip(0)
              choose(0)
              go('gallery')
            }}
            refresh={() => refresh(true)}
            edit={guest ? undefined : () => go('intro')}
            remember={(items) => {
              urls.current.push(...items.map((item) => item.src))
              save((old) => [...items, ...old])
            }}
          />
        )}
        {mode === 'gallery' && (
          <div className="panel wide albumPanel center">
            <span className="script">Album {guest ? 'acara' : 'demo'}</span>
            {heading(album.title)}
            {guest && entries.length > 0 && tab === 1 && (
              <button
                className="textlink noprint"
                onClick={() => window.print()}
              >
                Cetak buku / Simpan PDF
              </button>
            )}
            <div className="choices switch">
              {tabs.map((t, i) => (
                <button
                  key={t}
                  aria-pressed={tab === i}
                  onClick={() => {
                    choose(i)
                    flip(0)
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
            {error && <p role="alert">{error}</p>}
            {refreshing && !entries.length ? (
              <p className="empty" role="status">
                Memuat galeri…
              </p>
            ) : error && !entries.length ? null : !shown.length ? (
              <p className="empty">
                {tab === 2
                  ? 'Belum ada ucapan. Tulis pesan pertama, yuk!'
                  : 'Album ini masih kosong. Jadilah yang pertama mengirim kenangan!'}
              </p>
            ) : tab === 1 ? (
              <>
                <div className="printonly">
                  {shown.map((e) => (
                    <article key={e.id}>
                      {['GIF', 'Foto'].includes(e.type) ? (
                        <img src={e.src} alt={e.type} />
                      ) : (
                        <b>{e.type}</b>
                      )}
                      <p>{e.note}</p>
                      <strong>{e.author}</strong>
                    </article>
                  ))}
                </div>
                <div className="flip">
                  <button
                    className="iconbtn"
                    disabled={!page}
                    aria-label="Sebelumnya"
                    onClick={() => flip(page - 1)}
                  >
                    <ChevronLeft />
                  </button>
                  <div key={page}>
                    <Post entry={shown[page] || shown[0]} />
                    <span>
                      {page + 1} / {shown.length}
                    </span>
                  </div>
                  <button
                    className="iconbtn"
                    disabled={page >= shown.length - 1}
                    aria-label="Berikutnya"
                    onClick={() => flip(page + 1)}
                  >
                    <ChevronRight />
                  </button>
                </div>
              </>
            ) : (
              <div className={'wall ' + (tab === 2 ? 'wishes' : '')}>
                {shown.map((e) => (
                  <div className="memory" key={e.id}>
                    {tab === 2 ? (
                      <>
                        <MessageSquareHeart />
                        <p>{e.note}</p>
                        <b>{e.author}</b>
                      </>
                    ) : (
                      <>
                        <Post entry={e} />
                        {['Foto', 'GIF'].includes(e.type) && (
                          <button
                            className="zoom"
                            aria-label={'Perbesar foto ' + e.author}
                            onClick={() => setZoom(e)}
                          />
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
            <div className="buttons">
              <button className="btn sun" onClick={() => go('cover')}>
                <Camera />
                Tambah Momen
              </button>
              {!guest ? (
                <a className="btn outline" href={service('booking')}>
                  <CalendarDays />
                  Booking
                </a>
              ) : (
                <button
                  className="textlink"
                  disabled={refreshing}
                  onClick={() => refresh()}
                >
                  <RefreshCw size={18} />
                  Muat ulang
                </button>
              )}
            </div>
            {zoom && (
              <Modal label="Foto tamu" close={() => setZoom(undefined)}>
                <img
                  className="zoomed"
                  alt={'Foto ' + zoom.author}
                  src={zoom.src}
                />
              </Modal>
            )}
          </div>
        )}
      </main>
    </>
  )
}
