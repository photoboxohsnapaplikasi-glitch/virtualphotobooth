import './wedding.css'
import { Bouquet, Ink, Petals } from './stationery'
import { printLayout } from './print-layout'
import { useState, useEffect, useRef, type KeyboardEvent, type TouchEvent } from 'react'
import {
  ArrowRight,
  ArrowLeft,
  UserRound,
  Menu,
  X,
  Check,
  Plus,
  MessageCircle,
  Camera,
  ScanLine,
  Printer,
  Pause,
  Play,
  Download,
  RotateCcw,
  BookOpen,
  ArrowUpRight,
} from 'lucide-react'
import { Logo, photos, labels, Modal, money, packs, wa, themes } from './shared'
import { coverPhoto, path, service, config } from './paths'
const links = [
  ['Beranda', 'beranda'],
  ['Cara Kerja', 'cara-kerja'],
  ['Galeri', 'galeri'],
  ['Paket', 'paket'],
  ['FAQ', 'faq'],
]
const slides = [
  {
    src: coverPhoto.src,
    alt: 'Pengantin di taman dalam cahaya sore',
  },
  { src: photos[0], alt: labels[0] },
  { src: photos[6], alt: 'Tiga sahabat tertawa di photobooth', position: '62% center' },
  { src: photos[2], alt: labels[2] },
]
const smallPhoto = (src: string) => src.replace('/photos/', '/photos/preview/')

function PrintLayouts() {
  const shots = slides.map(({ src }) => smallPhoto(src))
  const samples = [[3], [0, 1], [1, 2, 3], [2, 3, 0, 1]]
  return (
    <section className="layouts" id="format" aria-labelledby="formatTitle">
      <div className="wrap">
        <div>
          <h2 id="formatTitle">Coba format foto</h2>
          <p>Pilih contoh untuk membuka demo.</p>
        </div>
        <div className="samples">
          {samples.map((frames) => {
            const { w, h, cols, pad, gap, footer } = printLayout(frames.length)
            return (
              <a key={frames.length} href={path('demo') + '?layout=' + frames.length}>
                <span
                  className="layoutSample"
                  aria-hidden="true"
                  style={{
                    aspectRatio: w + ' / ' + h,
                    gridTemplateColumns: 'repeat(' + cols + ', minmax(0, 1fr))',
                    padding: 'calc(var(--sample-height) * ' + (pad / h) + ')',
                    gap: 'calc(var(--sample-height) * ' + (gap / h) + ')',
                    gridTemplateRows: 'repeat(' + (frames.length / cols) + ', minmax(0, 1fr)) ' + 'calc(var(--sample-height) * ' + ((footer - pad - gap) / h) + ')',
                  }}
                >
                  {frames.map((index) => (
                    <img key={index} src={shots[index]} decoding="async" alt="" />
                  ))}
                  <span className="sampleSignature">OhSnap!</span>
                </span>
                {frames.length} foto
              </a>
            )
          })}
        </div>
      </div>
    </section>
  )
}

// Load gallery originals near the viewport, even on browsers whose built-in
// lazy-loading threshold spans several phone screens.
function usePhotoVisibility(margin: number) {
  const [visible, reveal] = useState(!('IntersectionObserver' in window))
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (visible || !ref.current) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) reveal(true)
    }, { rootMargin: margin + 'px' })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [visible, margin])
  return { ref, visible }
}

function usePhotoControls(move: (offset: number) => void) {
  const start = useRef<{ x: number; y: number } | null>(null)
  return {
    onKeyDown(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      if (event.key === 'ArrowLeft') move(-1)
      if (event.key === 'ArrowRight') move(1)
    },
    onTouchStart(event: TouchEvent) {
      const touch = event.touches[0]
      start.current = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null
    },
    onTouchEnd(event: TouchEvent) {
      if (!start.current) return
      const touch = event.changedTouches[0]
      const dx = touch.clientX - start.current.x
      const dy = touch.clientY - start.current.y
      start.current = null
      if (Math.abs(dx) > Math.max(42, Math.abs(dy) * 1.5)) move(dx < 0 ? 1 : -1)
    },
  }
}

function PhotoStrip({ title, palette }: { title: string; palette: number }) {
  const [index, select] = useState(0)
  const [playing, play] = useState(
    () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [visible, setVisible] = useState(false)
  const [printing, setPrinting] = useState(false)
  const [print, setPrint] = useState('')
  const [error, report] = useState(false)
  const opener = useRef<HTMLButtonElement>(null)
  const save = useRef<HTMLAnchorElement>(null)
  const focusDownload = useRef(false)
  const visual = useRef<HTMLDivElement>(null)
  const busy = Boolean(print || printing)
  useEffect(() => {
    if (!visual.current || !('IntersectionObserver' in window)) {
      setVisible(true)
      return
    }
    const preferences = window.matchMedia('(prefers-reduced-motion: reduce)')
    const reduce = () => {
      if (preferences.matches) play(false)
    }
    let onscreen = false
    const update = () => setVisible(onscreen && !document.hidden)
    const observer = new IntersectionObserver(
      ([entry]) => {
        onscreen = entry.intersectionRatio >= 0.35
        update()
      },
      { threshold: 0.35 },
    )
    observer.observe(visual.current)
    document.addEventListener('visibilitychange', update)
    preferences.addEventListener('change', reduce)
    return () => {
      document.removeEventListener('visibilitychange', update)
      preferences.removeEventListener('change', reduce)
      observer.disconnect()
    }
  }, [])
  useEffect(() => {
    if (!playing || !visible || busy) return
    // Wait for the next photo to decode before changing the visible print.
    let active = true
    const timer = window.setTimeout(async () => {
      const next = (index + 1) % slides.length
      const img = new Image()
      img.src = slides[next].src
      try {
        await img.decode()
        if (active) select(next)
      } catch {
        if (active) play(false)
      }
    }, 5200)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [playing, visible, busy, index])
  useEffect(
    () => () => {
      if (print) URL.revokeObjectURL(print)
    },
    [print],
  )
  useEffect(() => {
    if (print && focusDownload.current) {
      save.current?.focus({ preventScroll: true })
      focusDownload.current = false
    }
  }, [print])
  async function develop() {
    play(false)
    report(false)
    setPrinting(true)
    try {
      const { printPhoto } = await import('./print-art')
      const pics = [0, 1, 2].map((n) => slides[(index + n) % slides.length].src)
      const album = { title, colors: themes[palette].c, date: '', cover: pics[0] }
      const blob = await printPhoto(pics, album, album.colors[2], 'none')
      if (visual.current) {
        focusDownload.current = document.activeElement === opener.current
        setPrint(URL.createObjectURL(blob))
      }
    } catch {
      report(true)
    } finally {
      setPrinting(false)
    }
  }
  function back() {
    setPrint('')
    requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }))
  }
  const selected = slides[index]
  const others = slides.filter((frame) => frame !== selected)
  function move(offset: number) {
    play(false)
    if (!busy) select((i) => (i + offset + slides.length) % slides.length)
  }
  const controls = usePhotoControls(move)
  return (
    <div
      ref={visual}
      className={'visual' + (print ? ' developed' : '')}
      role="region"
      aria-label="Inspirasi pernikahan"
      onFocus={(e) => {
        if (!e.target.closest('.slideToggle')) play(false)
      }}
      {...controls}
    >
      <div className="portrait" inert={busy}>
        <div className="keepsakePhoto">
          <img
            className="primary"
            key={selected.src}
            style={{ objectPosition: selected.position }}
            fetchPriority="high"
            src={selected.src}
            srcSet={index === 0 ? coverPhoto.srcSet : undefined}
            sizes={index === 0 ? coverPhoto.sizes : undefined}
            alt={selected.alt}
          />
          <button
            className="slideToggle"
            aria-label={playing ? 'Jeda tayangan foto' : 'Putar tayangan foto'}
            onClick={() => play((on) => !on)}
          >
            {playing ? (
              <Pause size={16} fill="currentColor" />
            ) : (
              <Play size={16} fill="currentColor" />
            )}
          </button>
          <span className="albumHand" aria-hidden="true">
            {title}
          </span>
        </div>
        <div className="filmstrip">
          {others.map((frame, position) => (
            <button
              key={position}
              aria-label={'Tampilkan foto ' + frame.alt}
              onClick={() => {
                play(false)
                select(slides.indexOf(frame))
              }}
            >
              <img src={smallPhoto(frame.src)} decoding="async" alt="" />
            </button>
          ))}
          <span className="printMark" aria-hidden="true">
            OhSnap!
          </span>
        </div>
      </div>
      <Bouquet className="portraitFlowers" />
      {print && (
        <div className="printingPress">
          <div className="roll">
            <img src={print} alt="Contoh strip tiga foto yang siap diunduh" />
          </div>
          <Petals />
        </div>
      )}
      <div className="pagination">
        {print ? (
          <>
            <button className="printAgain" onClick={back}>
              <RotateCcw aria-hidden="true" />
              Kembali
            </button>
            <a className="sampleDownload" ref={save} href={print} download="OhSnap-contoh.jpg">
              <Download size={17} aria-hidden="true" /> Unduh JPG
            </a>
          </>
        ) : (
          <>
            <span className="srOnly" aria-live={playing ? 'off' : 'polite'} aria-atomic="true">
              Foto {index + 1} dari {slides.length}. {selected.alt}
            </span>
            <button aria-label="Foto sebelumnya" disabled={printing} onClick={() => move(-1)}>
              <ArrowLeft aria-hidden="true" />
            </button>
            <span className="photoIndex" aria-hidden="true">
              <b>0{index + 1}</b>
              <span className="track">
                <i style={{ transform: 'scaleX(' + (index + 1) / slides.length + ')' }} />
              </span>
              04
            </span>
            <button aria-label="Foto berikutnya" disabled={printing} onClick={() => move(1)}>
              <ArrowRight aria-hidden="true" />
            </button>
            <button
              className="sampleShutter"
              ref={opener}
              aria-disabled={printing}
              onClick={() => {
                if (!printing) void develop()
              }}
            >
              <Printer aria-hidden="true" />
              {printing ? 'Mencetak…' : 'Cetak contoh'}
            </button>
          </>
        )}
      </div>
      {error && <p role="alert">Foto belum termuat. Periksa koneksi dan coba cetak lagi.</p>}
    </div>
  )
}

const faqs = [
  [
    'Bagaimana tamu mengakses buku tamu?',
    'Pindai kode QR dari pemesan atau buka tautan acara. Isi nama, pilih bingkai, lalu berfoto. Tamu bisa merekam video dan suara, menulis pesan, lalu mencetak atau mengunduh setiap hasilnya. Tamu tidak perlu membuat akun.',
  ],
  [
    'Bisakah saya mencetak kode QR sendiri?',
    'Bisa. Masuk menggunakan kode booking dan kata sandi yang kamu buat, lalu pilih Cetak QR. Kamu juga bisa mengunduh gambar QR untuk undangan.',
  ],
  [
    'Siapa yang bisa melihat isi buku tamu?',
    'Pada galeri privat, hanya pemesan dan admin yang memiliki akses. Galeri terbuka bisa dilihat siapa pun yang memiliki tautan tamu.',
  ],
  [
    'Apakah bisa untuk acara selain pernikahan?',
    'Bisa. Pilih lamaran, ulang tahun, atau tuliskan jenis acaramu saat memesan. Sampul, nama, dan warna bingkai bisa disesuaikan.',
  ],
  [
    'Apakah hasil demo masuk ke galeri acara?',
    'Demo berjalan 15 menit di tab ini. Semua kiriman demo hilang saat sesi berakhir atau halaman dimuat ulang.',
  ],
]
export default function Home({ settings }: { settings: 'pending' | 'ready' | 'error' }) {
  const [sampleName, rename] = useState('')
  const [palette, recolor] = useState(0)
  const title = sampleName.trim() || 'Nara & Arka'
  const demoLink = path('demo') + '?guest=1&theme=' + palette + '#title=' + encodeURIComponent(title)
  const guide = usePhotoVisibility(0)
  const gallery = usePhotoVisibility(300)
  const [menu, toggle] = useState(false),
    [photo, zoom] = useState(-1),
    [current, setCurrent] = useState('beranda')
  function movePhoto(offset: number) {
    zoom((i) => (i + offset + photos.length) % photos.length)
  }
  const { onKeyDown, ...swipe } = usePhotoControls(movePhoto)
  useEffect(() => {
    const update = () => {
      if (
        window.scrollY + window.innerHeight >=
        document.documentElement.scrollHeight - 1
      ) {
        setCurrent('faq')
        return
      }
      setCurrent(
        links
          .filter(
            ([, id]) =>
              document.getElementById(id)!.getBoundingClientRect().top <= 150,
          )
          .at(-1)?.[1] || 'beranda',
      )
    }
    let frame = 0
    const schedule = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        update()
      })
    }
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView()
    update()
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [])
  return (
    <div className="landing" id="beranda">
      <a className="skip" href="#isi">Lewati navigasi</a>
      <header
        className="siteHead"
        onBlur={(e) => {
          if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) {
            toggle(false)
          }
        }}
        onKeyDown={(e) => {
          if (menu && e.key === 'Escape') {
            toggle(false)
            e.currentTarget.querySelector('button')?.focus()
          }
        }}
      >
        <div className="wrap">
          <Logo />
          <button
            className="iconbtn hamburger"
            aria-label="Menu"
            aria-expanded={menu}
            aria-controls="navigation"
            onClick={() => toggle(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
          <nav
            aria-label="Navigasi utama"
            id="navigation"
            className={menu ? 'visible' : ''}
          >
            {links.map(([label, id]) => (
              <a
                key={id}
                href={'#' + id}
                aria-current={current === id ? 'location' : undefined}
                onClick={() => toggle(false)}
              >
                {label}
              </a>
            ))}
          </nav>
          <a className="accountLink" href={service('login')}>
            <UserRound size={17} />
            Masuk
          </a>
        </div>
      </header>
      <main id="isi" tabIndex={-1} onClick={() => toggle(false)}>
        <section className="wrap welcome">
          <div className="welcomeCopy">
            <h1 className={config.title.length > 15 || config.highlight.length > 17 ? 'longTitle' : undefined}>
              {config.title}{' '}
              <em>{config.highlight}<Ink /></em>
            </h1>
            <p className="heroProduct"><Camera size={18} aria-hidden="true"/> Virtual Photobooth</p>
            <p>{config.description}</p>
            <div className="cta">
              <a className="btn sun" href={service('booking')}>Pesan photobooth <ArrowRight size={18} aria-hidden="true" /></a>
              <a className="textlink" href={demoLink}>Coba buku tamu</a>
            </div>
          </div>
          <PhotoStrip title={title} palette={palette} />
        </section>
        <PrintLayouts />
        <section id="cara-kerja" className="wrap section introGuide">
          <h2 className="guideTitle">Dari tamu, <em>untuk kalian.</em></h2>
          <div className="guidePhoto" ref={guide.ref}>
            <a className="sampleAlbum" style={{ background: themes[palette].c[2] }} href={demoLink} aria-label="Buka contoh buku tamu">
              <span className="albumLabel">Buku tamu</span>
              <span className="albumPicture">
                {guide.visible && <img src={photos[5]} decoding="async" alt={labels[5]} />}
              </span>
              <span className="albumName" style={{ color: themes[palette].c[0] }}>{title}</span>
              <span className="albumSample">Contoh sampul</span>
              <Ink key={palette} />
            </a>
            <div className="guestKeepsake" role="group" aria-label="Ilustrasi isi buku tamu">
              <div className="guestSnapshot">
                <div className="guestSnapshotPicture">
                  {guide.visible && <img src={smallPhoto(photos[1])} decoding="async" alt={labels[1]} />}
                </div>
                <span>Foto tamu</span>
              </div>
              <div className="guestNote">
                <span>Contoh ucapan</span>
                <p>Semoga kebahagiaan hari ini selalu kalian kenang.</p>
              </div>
            </div>
            <div className="sampleControls">
              <label>Nama di sampul
                <input value={sampleName} onChange={e => rename(e.target.value)} maxLength={42}
                  placeholder="Nara & Arka" autoComplete="off" />
              </label>
              <div role="group" aria-label="Warna sampul">
                {themes.slice(0, 5).map(({ name, c }, i) => (
                  <button key={name} aria-label={name} title={name} aria-pressed={palette === i}
                    onClick={() => recolor(i)} style={{ color: c[0], backgroundColor: c[2] }}>
                    {palette === i && <Check size={19} />}
                  </button>
                ))}
              </div>
              <a className="btn sun" href={demoLink}>Coba sebagai tamu <ArrowRight size={18}/></a>
            </div>
          </div>
          <div className="guideCopy">
            {[
              [
                'Bagikan kode QR',
                'Cetak QR dari dashboard untuk meja tamu atau bagikan tautannya lewat undangan. Tamu tak perlu instal aplikasi.',
              ],
              [
                'Biarkan tamu bercerita',
                'Lewat HP, tamu bisa berfoto dengan bingkai acara, membuat GIF, merekam video, pesan suara, dan menulis ucapan.',
              ],
              [
                'Buka album berdua',
                'Setelah acara, putar lagi tawa sahabat, baca doa keluarga, dan unduh momen favorit kalian.',
              ],
            ].map(([h, b], i) => {
              const StepIcon = [ScanLine, Camera, BookOpen][i]
              return (
                <div className="step" key={h}>
                  <span className="stepIcon">
                    <StepIcon size={25} strokeWidth={1.5} aria-hidden="true" />
                    <span className="srOnly">Langkah {i + 1}</span>
                  </span>
                  <div>
                    <h3>{h}</h3>
                    <p>{b}</p>
                  </div>
                </div>
              )
            })}
            <a className="textlink" href="#paket">
              Lihat paket acara <ArrowRight size={17} aria-hidden="true" />
            </a>
          </div>
        </section>
        <section className="tint" id="galeri">
          <div className="wrap section">
            <div className="galleryHeading">
              <h2>Cerita di setiap <em>bingkai.</em></h2>
              <a className="textlink galleryLink" href="#format">Pilih format untuk fotomu <ArrowRight size={18} aria-hidden="true" /></a>
            </div>
            <div className="gallery" ref={gallery.ref}>
              {[2, 1, 3, 4].map((i) => (
                <button key={i} onClick={() => zoom(i)} aria-label={labels[i]}>
                  {gallery.visible && (
                    <img decoding="async" src={photos[i]} alt="" />
                  )}
                  <span className="galleryCaption">{labels[i]}<ArrowUpRight size={16} aria-hidden="true" /></span>
                </button>
              ))}
            </div>
          </div>
        </section>
        <section className="wrap section" id="paket">
          <h2>Paket <em>photobooth.</em></h2>
          {settings === 'error' && (
            <p role="alert">
              Harga belum termuat.{' '}
              <button className="textlink" onClick={() => location.reload()}>Coba lagi</button>
            </p>
          )}
          <div className="offers" aria-busy={settings === 'pending'}>
            {packs.map((pack, i) => (
              <article key={i}>
                <div className="offerHeading">
                  <h3>{pack.name}</h3>
                  {settings === 'ready' ? (
                    <strong>{money(pack.price)}</strong>
                  ) : (
                    <p className="priceStatus">
                      {settings === 'pending' ? 'Memuat harga…' : 'Harga belum tersedia'}
                    </p>
                  )}
                </div>
                <ul>
                  {pack.features.map((f) => (
                    <li key={f}>
                      <Check size={16} aria-hidden="true" />
                      {f}
                    </li>
                  ))}
                </ul>
                <a
                  className={'btn ' + (i === packs.length - 1 ? 'sun' : 'outline')}
                  href={service('booking') + '?paket=' + i}
                >
                  Pilih paket {pack.name}
                </a>
              </article>
            ))}
          </div>
          <div className="extras">
            <h3>Undangan digital &amp; dokumentasi</h3>
            {settings === 'ready' && (
              <a
                className="textlink"
                href={wa(
                  'Halo Ohsnap, saya ingin konsultasi tentang undangan digital dan wedding content creator.',
                )}
              >
                {config.whatsapp ? 'Konsultasi WhatsApp' : 'Siapkan pesan WhatsApp'}
                <MessageCircle size={17} aria-hidden="true" />
              </a>
            )}
          </div>
        </section>
        <section className="wrap section answers" id="faq">
          <div>
            <h2>Seputar <em>buku tamu.</em></h2>
          </div>
          <div>
            {faqs.map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <Plus size={19} aria-hidden="true" />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
        <section className="closingInvitation">
          <div className="wrap">
            <div>
              <h2>Simpan cerita <em>hari istimewamu.</em></h2>
              <p>Sesuaikan buku tamu digital dengan acara kalian.</p>
            </div>
            <div className="invitationActions">
              <a className="btn" href={service('booking')}>Mulai pemesanan <ArrowRight size={18} aria-hidden="true" /></a>
              <a className="textlink" href={path('demo')}>Jelajahi demo</a>
            </div>
          </div>
        </section>
      </main>
      <footer>
        <div className="wrap">
          <Logo />
          <span>© {new Date().getFullYear()} Virtual Photobooth by Ohsnap</span>
          <a href={path('demo')}>Demo</a>
          <a href={path('studio')}>Studio pribadi</a>
          <a href={service('login')}>Pemesan</a>
          <a href={service('admin')}>Admin</a>
          {settings === 'ready' && (
            config.whatsapp
              ? <a href={wa('Halo, saya ingin bertanya tentang Ohsnap.')}>WhatsApp</a>
              : <a href={wa('Coba buku tamu OhSnap! ' + location.origin + path())}>Bagikan via WhatsApp</a>
          )}
        </div>
      </footer>
      {photo >= 0 && (
        <Modal label="Galeri" close={() => zoom(-1)} onKeyDown={onKeyDown}>
          <div className="photoDialog" {...swipe}>
            <img
              src={photos[photo]}
              alt={labels[photo]}
              width={photo === 1 || photo === 6 ? 700 : 621}
              height={photo === 1 || photo === 6 ? 524 : 621}
            />
            <div>
              <button
                className="iconbtn"
                aria-label="Sebelumnya"
                onClick={() => movePhoto(-1)}
              >
                <ArrowLeft aria-hidden="true" />
              </button>
              <span aria-live="polite">{labels[photo]}</span>
              <button
                className="iconbtn"
                aria-label="Berikutnya"
                onClick={() => movePhoto(1)}
              >
                <ArrowRight aria-hidden="true" />
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
