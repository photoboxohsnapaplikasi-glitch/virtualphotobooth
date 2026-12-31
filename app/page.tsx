import './wedding.css'
import { useState, useEffect, useRef } from 'react'
import {
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  UserRound,
  CirclePlay,
  Menu,
  X,
  QrCode,
  Mic,
  BookOpen,
  Check,
  Plus,
  Camera,
  MessageCircle,
} from 'lucide-react'
import { Logo, photos, labels, Modal, money, packs, wa } from './shared'
import { base, path, service, config } from './paths'
const links = [
  ['Beranda', 'beranda'],
  ['Cara Kerja', 'cara-kerja'],
  ['Galeri', 'galeri'],
  ['Paket', 'paket'],
  ['FAQ', 'faq'],
]
const slides = [
  {
    src: base + 'photos/ceremony.webp',
    alt: 'Pengantin di taman dalam cahaya sore',
  },
  { src: photos[0], alt: labels[0] },
  { src: photos[6], alt: 'Tiga sahabat tertawa di photobooth' },
  { src: photos[2], alt: labels[2] },
]
const features = [
  [QrCode, 'Pindai QR', 'Tanpa instal aplikasi'],
  [Camera, 'Foto & video', 'Bingkai sesuai tema'],
  [Mic, 'Pesan personal', 'Suara dan tulisan'],
  [BookOpen, 'Album digital', 'Foto dan pesan tamu'],
] as const

const smallPhoto = (src: string) => src.replace('/photos/', '/photos/preview/')

// Load gallery originals near the viewport, even on browsers whose built-in
// lazy-loading threshold spans several phone screens.
function useGalleryVisibility() {
  const [visible, reveal] = useState(!('IntersectionObserver' in window))
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (visible || !ref.current) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) reveal(true)
    }, { rootMargin: '360px' })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [visible])
  return { ref, visible }
}

function PhotoStrip() {
  const [index, select] = useState(0)
  const selected = slides[index]
  const others = slides.filter((frame) => frame !== selected)
  function move(offset: number) {
    select((i) => (i + offset + slides.length) % slides.length)
  }
  return (
    <div
      className="visual"
      role="region"
      aria-label="Inspirasi pernikahan"
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') move(-1)
        if (event.key === 'ArrowRight') move(1)
      }}
    >
      <div className="portrait">
        <img
          className="primary"
          key={selected.src}
          fetchPriority="high"
          src={selected.src}
          srcSet={index === 0 ? base + 'photos/preview/cover.webp 768w, ' + selected.src + ' 1448w' : undefined}
          sizes="(max-width: 780px) 76vw, (max-width: 1520px) 40vw, 620px"
          alt={selected.alt}
        />
        <div className="filmstrip">
          {others.map((frame, position) => (
            <button
              key={position}
              aria-label={'Tampilkan foto ' + frame.alt}
              onClick={() => select(slides.indexOf(frame))}
            >
              <img src={smallPhoto(frame.src)} decoding="async" alt="" />
            </button>
          ))}
        </div>
      </div>
      <div className="pagination">
        <span className="srOnly" aria-live="polite" aria-atomic="true">
          Foto {index + 1} dari {slides.length}. {selected.alt}
        </span>
        <span aria-hidden="true">
          <b>0{index + 1}</b>
          <span className="track">
            <i style={{ width: ((index + 1) * 100) / slides.length + '%' }} />
          </span>
          0{slides.length}
        </span>
        <button aria-label="Foto sebelumnya" onClick={() => move(-1)}>
          <ArrowLeft />
        </button>
        <button aria-label="Foto berikutnya" onClick={() => move(1)}>
          <ArrowRight />
        </button>
      </div>
    </div>
  )
}

const faqs = [
  [
    'Bagaimana tamu mengakses buku tamu?',
    'Pindai kode QR dari pemesan atau buka tautan acara. Ketuk Mulai, pilih foto, GIF, video, rekaman suara, atau ucapan, lalu simpan. Tamu tidak perlu membuat akun.',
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
export default function Home() {
  const gallery = useGalleryVisibility()
  const [menu, toggle] = useState(false),
    [photo, zoom] = useState(-1),
    [current, setCurrent] = useState('beranda')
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
            <div className="eyebrow">Virtual Photobooth</div>
            <h1>
              {config.title}{' '}
              <em>{config.highlight}</em>
            </h1>
            <p>{config.description}</p>
            <div className="cta">
              <a className="btn sun" href={service('booking')}>
                Booking Sekarang <ArrowUpRight size={19} />
              </a>
              <a className="btn outline" href={path('demo')}>
                <CirclePlay /> Coba Demo
              </a>
            </div>
          </div>
          <PhotoStrip />
        </section>
        <div className="perks">
          <div className="wrap">
            {features.map(([Icon, name, sub]) => (
              <div key={name}>
                <Icon />
                <div>
                  <h3>{name}</h3>
                  <p>{sub}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <section id="cara-kerja" className="wrap section introGuide">
          <img src={photos[5]} decoding="async" loading="lazy" alt={labels[5]} />
          <div>
            <div className="eyebrow">Cara kerja</div>
            <h2>
              Dari tamu, <em>untuk kalian.</em>
            </h2>
            {[
              [
                'Bagikan kode QR',
                'Cetak dari dashboard pemesan dan letakkan di meja tamu atau bagikan di undangan digital.',
              ],
              [
                'Buka buku tamu',
                'Setiap tamu bisa berpose, merekam video, meninggalkan pesan suara, atau menulis ucapan dari HP.',
              ],
              [
                'Nikmati kembali',
                'Baca pesan, putar rekaman, dan unduh momen favorit di dashboard setelah acara.',
              ],
            ].map(([h, b], i) => (
              <div className="step" key={h}>
                <span>0{i + 1}</span>
                <div>
                  <h3>{h}</h3>
                  <p>{b}</p>
                </div>
              </div>
            ))}
            <a className="textlink" href={path('demo')}>
              Coba buku tamu <ArrowRight size={17} />
            </a>
          </div>
        </section>
        <section className="tint" id="galeri">
          <div className="wrap section">
            <div className="eyebrow">Galeri inspirasi</div>
            <h2>
              Cerita di setiap <em>bingkai.</em>
            </h2>
            <div className="gallery" ref={gallery.ref}>
              {[1, 2, 3, 4].map((i) => (
                <button key={i} onClick={() => zoom(i)} aria-label={labels[i]}>
                  {gallery.visible && (
                    <img decoding="async" src={photos[i]} alt={labels[i]} />
                  )}
                </button>
              ))}
            </div>
            <div className="layouts">
              Coba tata letak foto
              <div>
                {[1, 2, 3, 4].map((n) => (
                  <a
                    className="textlink"
                    key={n}
                    href={path('demo') + '?layout=' + n}
                  >
                    {n} foto
                  </a>
                ))}
              </div>
            </div>
          </div>
        </section>
        <section className="wrap section" id="paket">
          <div className="eyebrow">Paket acara</div>
          <h2>
            Sesuaikan dengan <em>harimu.</em>
          </h2>
          <div className="offers">
            {packs.map((pack, i) => (
              <article key={i}>
                <h3>{pack.name}</h3>
                <strong>{money(pack.price)}</strong>
                <ul>
                  {pack.features.map((f) => (
                    <li key={f}>
                      <Check size={16} />
                      {f}
                    </li>
                  ))}
                </ul>
                <a
                  className="btn outline"
                  href={service('booking') + '?paket=' + i}
                >
                  Pilih paket <ArrowUpRight />
                </a>
              </article>
            ))}
          </div>
          <div className="extras">
            <h3>Undangan digital &amp; dokumentasi</h3>
            <a
              className="textlink"
              href={wa(
                'Halo Ohsnap, saya ingin konsultasi tentang undangan digital dan wedding content creator.',
              )}
            >
              Konsultasi WhatsApp <MessageCircle size={17} />
            </a>
          </div>
        </section>
        <section className="wrap section answers" id="faq">
          <div>
            <div className="eyebrow">FAQ</div>
            <h2>
              Pertanyaan <em>umum.</em>
            </h2>
          </div>
          <div>
            {faqs.map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <Plus size={19} />
                </summary>
                <p>{a}</p>
              </details>
            ))}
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
          <a href={wa('Halo, saya ingin bertanya tentang Ohsnap.')}>WhatsApp</a>
        </div>
      </footer>
      {photo >= 0 && (
        <Modal label="Galeri" close={() => zoom(-1)}>
          <div className="photoDialog">
            <img src={photos[photo]} alt={labels[photo]} />
            <div>
              <button
                className="iconbtn"
                aria-label="Sebelumnya"
                onClick={() =>
                  zoom((photo + photos.length - 1) % photos.length)
                }
              >
                <ArrowLeft />
              </button>
              {labels[photo]}
              <button
                className="iconbtn"
                aria-label="Berikutnya"
                onClick={() => zoom((photo + 1) % photos.length)}
              >
                <ArrowRight />
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
