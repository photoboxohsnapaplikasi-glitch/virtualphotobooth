import { useState, useEffect } from 'react'
import {
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  UserRound,
  Play,
  Menu,
  X,
  ScanLine,
  Images,
  Mic,
  BookHeart,
  Check,
  Plus,
  Camera,
  MessageCircle,
  Heart,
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
    photo: base + 'photos/ceremony.webp',
    detail: photos[3],
    alt: 'Pengantin di taman dalam cahaya sore',
    note: 'Just married',
  },
  { photo: photos[5], detail: photos[1], alt: labels[5], note: 'Our day' },
  { photo: photos[0], detail: photos[6], alt: labels[0], note: 'With love' },
]
const features = [
  [ScanLine, 'Pindai QR', 'Tanpa instal aplikasi'],
  [Camera, 'Foto & video', 'Bingkai sesuai tema'],
  [Mic, 'Pesan personal', 'Suara dan tulisan'],
  [BookHeart, 'Buku kenangan', 'Satu album digital'],
] as const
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
  const [index, slide] = useState(0),
    [menu, toggle] = useState(false),
    [photo, zoom] = useState(-1),
    [current, setCurrent] = useState('beranda')
  useEffect(() => {
    const update = () =>
      setCurrent(
        links
          .filter(
            ([, id]) =>
              document.getElementById(id)!.getBoundingClientRect().top <= 150,
          )
          .at(-1)?.[1] || 'beranda',
      )
    window.addEventListener('scroll', update)
    update()
    return () => window.removeEventListener('scroll', update)
  }, [])
  const selected = slides[index]
  return (
    <div className="landing" id="beranda">
      <header
        className="siteHead"
        onKeyDown={(e) => {
          if (e.key === 'Escape') toggle(false)
        }}
      >
        <div className="wrap">
          <Logo />
          <nav id="navigation" className={menu ? 'visible' : ''}>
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
          <button
            className="iconbtn hamburger"
            aria-label="Menu"
            aria-expanded={menu}
            aria-controls="navigation"
            onClick={() => toggle(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <main>
        <section className="wrap welcome">
          <div className="welcomeCopy">
            <div className="eyebrow">Virtual Photobooth</div>
            <h1>
              {config.title}
              <br />
              <em>{config.highlight}</em>
            </h1>
            <p>{config.description}</p>
            <div className="cta">
              <a className="btn sun" href={service('booking')}>
                Booking Sekarang <ArrowUpRight size={19} />
              </a>
              <a className="play" href={path('demo')}>
                <span>
                  <Play size={13} fill="currentColor" />
                </span>
                Coba Demo
              </a>
            </div>
          </div>
          <div
            className="visual"
            role="region"
            aria-label="Inspirasi pernikahan"
          >
            <div className="portrait" key={index}>
              <img
                className="primary"
                fetchPriority="high"
                src={selected.photo}
                alt={selected.alt}
              />
              <div className="printCard">
                <img src={selected.detail} alt="" />
                <span>
                  {selected.note} <Heart size={18} />
                </span>
              </div>
            </div>
            <div className="pagination">
              <span aria-live="polite">0{index + 1}</span>
              <div>
                <i style={{ left: (index * 100) / 3 + '%' }} />
              </div>
              03
              <button
                aria-label="Foto sebelumnya"
                onClick={() => slide((index + 2) % 3)}
              >
                <ArrowLeft size={21} />
              </button>
              <button
                aria-label="Foto berikutnya"
                onClick={() => slide((index + 1) % 3)}
              >
                <ArrowRight size={21} />
              </button>
            </div>
          </div>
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
          <img src={photos[1]} loading="lazy" alt={labels[1]} />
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
            <div className="gallery">
              {[0, 5, 6, 2].map((i) => (
                <button key={i} onClick={() => zoom(i)} aria-label={labels[i]}>
                  <img loading="lazy" src={photos[i]} alt={labels[i]} />
                </button>
              ))}
            </div>
            <div className="layouts">
              Coba tata letak foto{' '}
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
              Sering <em>ditanyakan.</em>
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
