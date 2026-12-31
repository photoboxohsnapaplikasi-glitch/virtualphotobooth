import './flows.css'
import { service, base } from './paths'
import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react'
import {
  Video,
  Camera,
  Mic,
  MailOpen,
  Images,
  Download,
  BookHeart,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  CalendarDays,
  Check,
  MessageSquareHeart,
  Send,
  RotateCcw,
} from './icons'
import { wa, niceDate, SubHeader, themes, photos, Modal } from './shared'
import Cover from './cover'
import { Photo } from './photo'
import { Recorder } from './recorder'
import { caption, type Album, type Entry, today } from '../lib/model'
type Kind = Entry['type']
const tabs = ['Galeri', 'Buku kenangan', 'Dinding ucapan']
const kinds = ['Foto', 'Video', 'Suara', 'Ucapan', 'GIF'] as const
const icons = [Camera, Video, Mic, MailOpen, Images]
function Post({ entry: e }: { entry: Entry }) {
  return (
    <div className="post">
      {['Foto', 'GIF'].includes(e.type) ? (
        <img src={e.src} alt={'Foto dari ' + e.author} loading="lazy" />
      ) : e.type === 'Video' ? (
        <video playsInline controls preload="none" aria-label={e.type + ' dari ' + e.author} src={e.src} />
      ) : e.type === 'Suara' ? (
        <audio controls src={e.src} preload="none" aria-label={'Pesan suara dari ' + e.author} />
      ) : (
        <MailOpen size={40} />
      )}
      {e.note && <p>{e.note}</p>}
      <div>
        <b>{e.author}</b>
        {!e.src.startsWith('blob:') && e.src && (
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
function DemoClock({ deadline, expire }: { deadline: number; expire: () => void }) {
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
  return <>Demo · {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</>
}

export default function Booth({ guest = false }: { guest?: boolean }) {
  const [mode, view] = useState(guest ? 'loading' : 'intro'),
    [album, setAlbum] = useState<Album>({
      title: 'Nara & Arka',
      date: '',
      colors: themes[0].c,
      cover: base + 'photos/ceremony.webp',
    }),
    [a, first] = useState(''),
    [b, second] = useState(''),
    [date, setDate] = useState(''),
    [name, sign] = useState(''),
    [text, note] = useState(''),
    [entries, save] = useState<Entry[]>([]),
    [kind, setKind] = useState<Kind>('Foto'),
    [file, setFile] = useState<Blob>(),
    [preview, show] = useState(''),
    [working, busy] = useState(false),
    [error, err] = useState(''),
    [tab, choose] = useState(0),
    [page, flip] = useState(0),
    [zoom, setZoom] = useState<Entry>(),
    [success, notice] = useState(false)
  const [phone, setPhone] = useState('')
  const [deadline, begin] = useState(0)
  const [count, setCount] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const pending = useRef<AbortController | null>(null)
  const query = new URLSearchParams(location.search)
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
    setFile(undefined)
    show('')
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
        '/api/event?id=' + encodeURIComponent(id.current) + access + (init ? '&summary=1' : ''),
        { cache: 'no-store', signal: controller.signal },
      )
      if (!res.ok) throw Error()
      const v = (await res.json()) as { album: Album; entries?: Entry[]; count?: number }
      if (controller.signal.aborted) return
      setAlbum(v.album)
      if (v.entries) save(v.entries)
      setCount(v.count ?? v.entries?.length ?? 0)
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
    if (mode === 'review' && preview) {
      // Only a saved demo entry needs its local URL after leaving the review.
      if (guest || m !== 'gallery') {
        URL.revokeObjectURL(preview)
        urls.current = urls.current.filter((url) => url !== preview)
      }
      setFile(undefined)
      show('')
    }
    err('')
    view(m)
    notice(false)
  }
  function open(k: Kind) {
    setKind(k)
    setFile(undefined)
    show('')
    note('')
    go(k === 'Ucapan' ? 'review' : 'create')
  }
  function ready(f: Blob) {
    if (deadline && Date.now() >= deadline) return
    const url = URL.createObjectURL(f)
    urls.current.push(url)
    setFile(f)
    show(url)
    go('review')
  }
  const ext =
    file?.type
      .split(';')[0]
      .split('/')[1]
      .replace('jpeg', 'jpg')
      .replace('mpeg', 'mp3') || 'txt'
  const sample: Entry = {
    src: preview,
    id: 'hasil',
    author: name.trim() || 'Tamu',
    note: text.trim(),
    type: kind,
    ext,
  }
  async function send() {
    if (working || (kind === 'Ucapan' && !text.trim())) return
    busy(true)
    err('')
    try {
      const key = crypto.randomUUID()
      if (guest) {
        const data = new FormData()
        data.append('type', kind)
        data.append('id', id.current)
        data.append('note', sample.note)
        data.append('author', sample.author)
        if (file) data.append('file', file, 'hasil.' + ext)
        const res = await fetch('/api/event', { method: 'POST', body: data })
        if (res.status === 409 || res.status === 507) {
          err(res.status === 409 ? 'Buku tamu sedang ditutup. Hubungi penyelenggara.'
            : 'Penyimpanan penuh. Hubungi admin sebelum mengirim ulang.')
          return
        }
        if (!res.ok) throw Error()
        const result = (await res.json()) as { key: string }
        if (album.locked) {
          go('thanks')
          return
        }
        setCount((total) => total + 1)
        save((v) => [
          {
            ...sample,
            src: file
              ? '/api/event?id=' + id.current + '&file=' + result.key + access
              : '',
            id: result.key,
          },
          ...v,
        ])
      } else save((v) => [{ ...sample, id: key }, ...v])
      flip(0)
      choose(0)
      go('gallery')
      notice(true)
    } catch {
      err(
        'Kiriman belum tersimpan. Periksa koneksi atau pendekkan ucapan lalu coba lagi.',
      )
    } finally {
      busy(false)
    }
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
          guest
            ? 'Album acara'
            : deadline
              ? <DemoClock deadline={deadline} expire={expire} />
              : 'Mode demo'
        }
      />
      <main
        className="flow paper"
        style={mode !== 'intro' ? { backgroundColor: album.colors[2] } : {}}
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
        {mode === 'thanks' && (
          <div className="panel center">
            {heading('Terima kasih!')}
            <p>Kirimanmu sudah masuk ke galeri privat.</p>
            <button className="btn navy" onClick={() => go('menu')}>
              Tambah Momen
            </button>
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
            <button className="btn navy" disabled={refreshing} onClick={() => refresh(true)}>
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
              <span className="script">{start ? 'Demo format ' + start + ' foto' : 'Demo photobooth'}</span>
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
                  name="phone" autoComplete="tel"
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
                15 menit · 3 foto, 1 video (10 detik), 1 pesan suara (15 detik),
                2 ucapan, dan 1 GIF. Unduhan tersedia di album acara.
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
          <div className="openbook center">
            <button
              className="bookbtn"
              aria-label="Buka buku tamu"
              onClick={() => go('menu')}
            >
              <Cover album={album} />
            </button>
            <button className="btn sun" onClick={() => go('menu')}>
              <BookHeart />
              Mulai
            </button>
            {!guest && (
              <button className="textlink" onClick={() => go('intro')}>
                Edit sampul
              </button>
            )}
          </div>
        )}
        {mode === 'menu' && (
          <div className="panel center menuPanel">
            <span className="script">
              {niceDate(album.date) || 'Hari spesial kita'}
            </span>
            {heading(album.title)}
            <p>{album.closed ? 'Buku tamu sedang ditutup untuk kiriman baru.' : 'Kenangan apa yang ingin kamu bagikan?'}</p>
            {album.closed && <button className="textlink" onClick={() => refresh(true)}>Periksa lagi</button>}
            <div className="modes">
              {kinds.map((k, i) => {
                const I = icons[i]
                const remaining =
                  [3, 1, 1, 2, 1][i] -
                  entries.filter((e) => e.type === k).length
                return (
                  <button
                    disabled={album.closed || (!guest && remaining <= 0)}
                    key={k}
                    onClick={() => open(k)}
                  >
                    <I size={32} />
                    <b>
                      {['Foto', 'Video', 'Pesan Suara', 'Ucapan', 'GIF'][i]}
                    </b>
                    <small>
                      {
                        [
                          start ? 'Format ' + start + ' foto' : '1–4 foto',
                          'Rekam 10 detik',
                          'Rekam 15 detik',
                          'Tulis pesan',
                          '3 pose bergerak',
                        ][i]
                      }
                    </small>
                    {!guest && (
                      <small>
                        {remaining > 0 ? 'Sisa ' + remaining : 'Kuota habis'}
                      </small>
                    )}
                  </button>
                )
              })}
            </div>
            <div className="buttons">
              {!album.locked && (
                <button
                  className="btn navy"
                  onClick={() => go('gallery')}
                >
                  <Images />
                  Lihat Galeri ({guest ? count : entries.length})
                </button>
              )}
              <button className="textlink" onClick={() => go('cover')}>
                Lihat sampul
              </button>
            </div>
            {!guest && (
              <div className="demoInfo">
                Mode demo · Hasil hanya tersimpan di tab ini.{' '}
                <a href={service('booking')} className="textlink">
                  Booking
                </a>
              </div>
            )}
          </div>
        )}
        {mode === 'create' && (
          <div
            key={kind}
            className={
              'panel ' + (['Foto', 'GIF'].includes(kind) ? 'wide' : '')
            }
          >
            <div className="tooltitle">
              {heading(
                ['Foto', 'GIF'].includes(kind)
                  ? 'Studio foto'
                  : kind === 'Suara'
                    ? 'Pesan suara'
                    : 'Video ucapan',
              )}
              <button className="textlink" onClick={() => go('menu')}>
                Kembali
              </button>
            </div>
            {['Foto', 'GIF'].includes(kind) ? (
              <Photo
                gif={kind === 'GIF'}
                album={album}
                start={start ?? 1}
                done={ready}
              />
            ) : (
              <Recorder demo={!guest} video={kind === 'Video'} done={ready} />
            )}
          </div>
        )}
        {mode === 'review' && (
          <div className="panel reviewPanel">
            <div className="tooltitle">
              {heading(kind === 'Ucapan' ? 'Tulis ucapan' : 'Lihat hasilmu')}
              <button
                disabled={working}
                className="textlink"
                onClick={() => go('menu')}
              >
                Batal
              </button>
            </div>
            {kind !== 'Ucapan' && (
              <div className="result">
                {['Foto', 'GIF'].includes(kind) ? (
                  <div className="printer">
                    <img src={preview} alt="Hasil photobooth" />
                  </div>
                ) : kind === 'Video' ? (
                  <video src={preview} controls playsInline />
                ) : (
                  <audio src={preview} controls />
                )}
                <div className="buttons">
                  <button
                    className="textlink"
                    disabled={working}
                    onClick={() => go('create')}
                  >
                    <RotateCcw size={17} />
                    Ulangi
                  </button>
                  {guest && (
                    <a
                      className="textlink"
                      download={'OHSNAP.' + ext}
                      href={preview}
                    >
                      <Download size={17} />
                      Unduh
                    </a>
                  )}
                </div>
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                send()
              }}
            >
              <label className="field">
                Nama pengirim (opsional)
                <input
                  name="author" autoComplete="name"
                  placeholder="Tamu"
                  value={name}
                  onChange={(e) => sign(e.target.value)}
                  maxLength={40}
                />
              </label>
              <label className="field">
                Ucapan {kind !== 'Ucapan' && '(opsional)'}
                <textarea
                  rows={3}
                  required={kind === 'Ucapan'}
                  value={text}
                  onChange={(e) => note(e.target.value)}
                  maxLength={240}
                  placeholder={'Untuk ' + album.title + '…'}
                />
              </label>
              <small>
                {guest
                  ? album.locked
                    ? 'Kiriman dikirim ke galeri privat.'
                    : 'Kiriman bisa dilihat pengunjung album ini.'
                  : 'Demo hanya tersimpan sementara di tab ini.'}
              </small>
              {error && <p role="alert">{error}</p>}
              <button
                className="btn sun"
                disabled={working || (kind === 'Ucapan' && !text.trim())}
              >
                <Send />
                {working ? 'Mengirim…' : 'Simpan di buku tamu'}
              </button>
            </form>
          </div>
        )}
        {mode === 'gallery' && (
          <div className="panel wide albumPanel center">
            <span className="script">Album {guest ? 'acara' : 'demo'}</span>
            {heading(album.title)}
            {success && (
              <div role="status" className="success">
                <Check /> Kirimanmu sudah masuk ke galeri{guest ? '' : ' demo'}.
              </div>
            )}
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
              <p className="empty" role="status">Memuat galeri…</p>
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
              <button className="btn sun" onClick={() => go('menu')}>
                <Camera />
                Tambah Momen
              </button>
              {!guest ? (
                <a className="btn outline" href={service('booking')}>
                  <CalendarDays />
                  Booking
                </a>
              ) : (
                <button className="textlink" disabled={refreshing} onClick={() => refresh()}>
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
