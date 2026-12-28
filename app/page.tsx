import { useState, useEffect } from 'react'
import Hero, { Paw } from './showcase'
import {
  Menu,
  X,
  CalendarDays,
  Camera,
  QrCode,
  BookHeart,
  Images,
  Video,
  Mic,
  MailOpen,
  ScanLine,
  Check,
  Plus,
  MessageCircle,
  Smile,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
} from './icons'
import { Logo, Heart, Modal, packs, photos, labels, money, wa } from './shared'
const links = [
  ['Beranda', 'beranda'],
  ['Layanan', 'layanan'],
  ['Cara Kerja', 'cara-kerja'],
  ['Galeri', 'galeri'],
  ['Paket', 'paket'],
  ['FAQ', 'faq'],
]
const services = [
  {
    title: 'Virtual Photobooth',
    icon: Camera,
    desc: 'Setiap HP jadi photobooth. Pilih bingkai, pasang gaya, lalu simpan hasilnya di album acara.',
    img: 1,
    cta: 'Coba Demo',
    url: '/demo',
  },
  {
    title: 'Undangan Digital',
    icon: MailOpen,
    desc: 'Bagikan jadwal, lokasi, dan tautan photobooth lewat satu undangan yang mengikuti tema acaramu.',
    img: 5,
    cta: 'Bahas Undangan',
    url: wa(
      'Hai tim VIRTUAL PHOTOBOOTH BY OHSNAP! Aku mau tanya tentang undangan digital.',
    ),
  },
  {
    title: 'Wedding Content Creator',
    icon: Video,
    desc: 'Rekam persiapan, tawa di balik layar, dan keseruan pesta dalam video pendek untuk dibagikan.',
    img: 2,
    cta: 'Bahas Dokumentasi',
    url: wa(
      'Hai tim VIRTUAL PHOTOBOOTH BY OHSNAP! Aku mau tanya tentang dokumentasi acara.',
    ),
  },
]
const steps = [
  {
    title: 'Pindai kode QR',
    icon: ScanLine,
    desc: 'Buka tautan undangan atau pindai kode QR di meja tamu lewat kamera HP.',
  },
  {
    title: 'Pilih gaya kamu',
    icon: Smile,
    desc: 'Pilih bingkai lalu berpose, rekam video, atau tinggalkan pesan untuk tuan rumah.',
  },
  {
    title: 'Buka album bersama',
    icon: BookHeart,
    desc: 'Lihat foto dan ucapan yang sudah dikirim tamu lain, lalu unduh momen favoritmu.',
  },
]
const faqs = [
  [
    'Harus instal aplikasi dulu?',
    'Nggak perlu. Tamu cukup membuka tautan atau memindai kode QR lewat HP dengan koneksi internet. Izinkan akses kamera atau mikrofon jika ingin merekam.',
  ],
  [
    'Apakah bisa untuk acara selain pernikahan?',
    'Bisa untuk lamaran, ulang tahun, reuni, dan acara lainnya. Saat booking, pilih jenis acara agar nama yang tampil di bingkai sesuai.',
  ],
  [
    'Bisa pakai warna dan foto sendiri?',
    'Bisa. Di langkah desain, unggah foto sampul, pilih tema, atau buat kombinasi tiga warna sendiri. Kamu bisa langsung melihat contoh sampulnya.',
  ],
  [
    'Apa yang terjadi dengan foto di mode demo?',
    'Hasil demo hanya ada di tab ini. Sesi berakhir setelah 15 menit atau saat halaman dimuat ulang. Unduhan hanya tersedia di album acara. Foto demo tidak masuk ke album acara.',
  ],
  [
    'Bagaimana cara booking dan konfirmasi?',
    'Pilih paket, setujui ketentuan, lalu lengkapi data dan desain acara. Simpan kode booking. Untuk simulasi, gunakan gambar contoh sebagai bukti pembayaran. Ringkasannya bisa dibagikan via WhatsApp.',
  ],
]
function Header() {
  const [open, setOpen] = useState(false),
    [active, setActive] = useState('beranda'),
    [sticky, setSticky] = useState(false)
  useEffect(() => {
    function update() {
      setSticky(window.scrollY > 15)
      let near = links.filter(
        ([, v]) =>
          (document.getElementById(v)?.getBoundingClientRect().top ?? 999) <
          180,
      )
      setActive(
        window.scrollY + innerHeight >=
          document.documentElement.scrollHeight - 5
          ? 'faq'
          : near.at(-1)?.[1] || 'beranda',
      )
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])
  return (
    <header
      className={'mainhead ' + (sticky || open ? 'solid' : '')}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false)
      }}
    >
      <div className="wrap">
        <Logo />
        <nav
          className={open ? 'open' : ''}
          id="mainnav"
          aria-label="Menu utama"
        >
          {links.map(([name, id]) => (
            <a
              href={'#' + id}
              aria-current={id === active ? 'location' : undefined}
              onClick={() => setOpen(false)}
              key={id}
            >
              {name}
            </a>
          ))}
        </nav>
        <a className="btn sun navbook" href="/booking">
          <CalendarDays />
          Booking<span> Sekarang</span>
        </a>
        <button
          className="iconbtn burger"
          aria-label={open ? 'Tutup menu' : 'Buka menu'}
          aria-expanded={open}
          aria-controls="mainnav"
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  )
}
function Services() {
  const [s, set] = useState(0),
    item = services[s]
  return (
    <section className="wrap services section" id="layanan">
      <div className="title">
        <span className="script">Layanan kami</span>
        <h2>Teman di setiap perayaan.</h2>
      </div>
      <div className="servicecontent">
        <div className="servicepic">
          <img
            src={photos[item.img]}
            key={item.img}
            loading="lazy"
            alt={labels[item.img]}
          />
          <div className="tagline">
            {['Pose dulu, yuk!', 'Save the date', 'Behind the scenes'][s]}{' '}
            <Heart />
          </div>
        </div>
        <div className="servicelist">
          {services.map((o, i) => (
            <div
              className={'service ' + (s === i ? 'selected' : '')}
              key={o.title}
            >
              <button aria-expanded={s === i} onClick={() => set(i)}>
                <o.icon />
                {o.title}
                <Plus />
              </button>
              {s === i && (
                <div className="info">
                  <p>{o.desc}</p>
                  <a className="textlink" href={o.url}>
                    {o.cta}
                  </a>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
function Gallery() {
  const [popup, set] = useState(-1)
  const shift = (n: number) => set((popup + n + photos.length) % photos.length)
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        popup !== -1 &&
        e.key.startsWith('Arrow') &&
        ['Left', 'Right'].includes(e.key.slice(5))
      )
        shift(e.key === 'ArrowLeft' ? -1 : 1)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [popup])
  return (
    <section id="galeri" className="section wrap">
      <div className="title">
        <span className="script">Portofolio ilustratif</span>
        <h2>Cari ide buat posemu.</h2>
      </div>
      <div className="gallery">
        {[5, 3, 4, 2].map((i) => (
          <button
            className="print"
            onClick={() => set(i)}
            key={i}
            aria-label={'Lihat ' + labels[i]}
          >
            <img
              src={photos[i]}
              alt={labels[i]}
              loading="lazy"
              width="500"
              height="500"
            />
            <span>{labels[i]}</span>
          </button>
        ))}
      </div>
      <div className="layouts" id="template">
        <div>
          <h3>Satu foto atau satu strip?</h3>
          <p>Coba bingkai pilihanmu di demo.</p>
        </div>
        <div className="samples">
          {[1, 2, 3, 4].map((n) => (
            <a href={'/demo?layout=' + n} key={n}>
              <div aria-hidden="true" className={'mini mini' + n}>
                {Array.from({ length: n }, (_, j) => (
                  <img
                    key={j}
                    loading="lazy"
                    src={photos[[0, 6, 3, 2][j]]}
                    alt=""
                  />
                ))}
              </div>
              {n} foto
            </a>
          ))}
        </div>
      </div>
      {popup !== -1 && (
        <Modal label="Portofolio ilustratif" close={() => set(-1)}>
          <div className="photoDialog">
            <img src={photos[popup]} alt={labels[popup]} />
            <div>
              <button
                className="iconbtn"
                aria-label="Sebelumnya"
                onClick={() => shift(-1)}
              >
                <ChevronLeft />
              </button>
              <h3 aria-live="polite">{labels[popup]}</h3>
              <button
                className="iconbtn"
                aria-label="Berikutnya"
                onClick={() => shift(1)}
              >
                <ChevronRight />
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  )
}
export default function Home() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <div className="band" id="fitur">
          <div className="benefits wrap">
            {[
              [QrCode, 'Scan QR'],
              [LayoutGrid, 'Bingkai Kustom'],
              [Video, 'Foto & Video'],
              [Mic, 'Pesan Suara'],
              [Images, 'Galeri Digital'],
            ].map(([Icon, label]: any) => (
              <div key={label}>
                <Icon />
                {label}
              </div>
            ))}
          </div>
        </div>
        <section className="wrap story" id="tentang">
          <div>
            <span className="script">Tentang Ohsnap</span>
            <h2>Semua tamu punya cerita.</h2>
          </div>
          <div>
            <p>
              Saat kamu menyapa keluarga, sahabatmu mungkin sedang berpose di
              meja sebelah. Lewat satu kode QR, mereka bisa ikut mengisi album
              acaramu dari HP masing-masing, tanpa antre atau memasang aplikasi.
            </p>
            <p>
              Buka lagi foto dan rekaman itu di buku kenangan, atau baca pesan
              dari orang tersayang di dinding ucapan. Kamu bisa memilih siapa
              yang boleh melihat galeri.
            </p>
            <a className="textlink" href="/demo">
              Coba demo 15 menit tanpa kode booking
            </a>
          </div>
        </section>
        <Services />
        <section id="cara-kerja" className="section how">
          <div className="wrap">
            <div className="title">
              <span className="script">Cara kerja</span>
              <h2>Dari HP tamu ke albummu.</h2>
            </div>
            <div className="steps">
              {steps.map((o) => (
                <div key={o.title}>
                  <div className="stepicon">
                    <o.icon size={36} />
                  </div>
                  <h3>{o.title}</h3>
                  <p>{o.desc}</p>
                </div>
              ))}
            </div>
            <div className="buttons">
              <a href="/demo" className="btn sun">
                <Camera />
                Coba Demo Gratis
              </a>
            </div>
          </div>
        </section>
        <Gallery />
        <section id="paket" className="section light">
          <div className="wrap">
            <div className="title">
              <span className="script">Paket photobooth</span>
              <h2>Pilih paket untuk acaramu.</h2>
              <p>
                Semua paket termasuk foto, video, pesan suara, dan galeri
                digital.
                <br />
                Harga contoh per acara untuk simulasi booking.
              </p>
            </div>
            <div className="plans">
              {packs.map((o, i) => (
                <article key={o.name}>
                  <h3>
                    {o.name} <Paw />
                  </h3>
                  <strong>{money(o.price)}</strong>
                  <ul>
                    {o.features.map((f) => (
                      <li key={f}>
                        <Check size={18} />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <a
                    href={'/booking?paket=' + i}
                    className={'btn ' + (i === 1 ? 'sun' : 'outline')}
                  >
                    Pilih {o.name}
                  </a>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section id="faq" className="wrap section faq">
          <div>
            <span className="script">FAQ</span>
            <h2>Masih penasaran?</h2>
            <p>Coba photobooth dengan nama dan tanggal acaramu.</p>
            <a href="/demo" className="btn navy">
              <Camera />
              Coba Demo
            </a>
          </div>
          <div>
            {faqs.map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <Plus />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer id="kontak">
        <div className="wrap">
          <Logo />
          <span>© 2026 Virtual Photobooth by OHSNAP</span>
          <a href="#tentang">Tentang</a>
          <a href="/studio/">Studio pribadi</a>
          <a href="#galeri">Galeri</a>
          <a href="/booking">Booking</a>
          <a
            href={wa(
              'Halo tim VIRTUAL PHOTOBOOTH BY OHSNAP! Aku mau konsultasi tentang photobooth untuk acaraku.',
            )}
          >
            <MessageCircle size={18} /> WhatsApp
          </a>
        </div>
      </footer>
    </>
  )
}
