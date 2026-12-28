import { useEffect, useRef } from 'react'
import { X } from './icons'
export const photos = [
  'wedding',
  'friends0',
  'gallery0',
  'gallery1',
  'gallery2',
  'gallery3',
  'friends1',
].map((f) => '/photos/' + f + '.webp')
export const labels = [
  'Pesta kebun',
  'Sahabat pengantin',
  'Pernikahan di rooftop',
  'Hitam putih',
  'Ulang tahun',
  'Pernikahan adat',
  'Di balik tirai',
]
export function Logo() {
  return (
    <a
      className="logo"
      href="/"
      aria-label="VIRTUAL PHOTOBOOTH BY OHSNAP Beranda"
    >
      <span className="wordmark" role="img" aria-label="OH SNAP!" />
    </a>
  )
}
export function SubHeader({ title }: { title: string }) {
  return (
    <header className="subheader">
      <div className="wrap">
        <Logo />
        <span>{title}</span>
        <a className="textlink" href="/">
          Beranda
        </a>
      </div>
    </header>
  )
}
export function Heart({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 70 65"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M38 58C30 49 4 30 5 15C6 2 24 1 34 25C37 9 51-3 60 6C74 19 49 45 38 58Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="5"
      />
    </svg>
  )
}
export function Modal({
  label,
  close,
  children,
}: {
  label: string
  close: () => void
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    let d = ref.current
    d?.showModal()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      d?.close()
      document.body.style.overflow = prev
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="inside">
        <button className="iconbtn close" onClick={close} aria-label="Tutup">
          <X />
        </button>
        {children}
      </div>
    </dialog>
  )
}
export const packs = [
  {
    name: 'Mini',
    price: 200000,
    features: ['QR digital untuk tamu', 'Satu bingkai klasik', 'Album digital'],
  },
  {
    name: 'Pop',
    price: 275000,
    features: [
      'Semua fitur Mini',
      'Bingkai sesuai tema acara',
      'Buku foto versi PDF',
    ],
  },
  {
    name: 'Party',
    price: 350000,
    features: ['Semua fitur Pop', 'Kartu QR cetak', 'Buku foto cetak A4'],
  },
  {
    name: 'All In',
    price: 475000,
    features: [
      'Semua fitur Party',
      'Kru pendamping di lokasi',
      'Bantuan tamu selama acara',
    ],
  },
]
export const themes = [
  { name: 'OH SNAP!', c: ['#19449a', '#da2b8a', '#ffc3e3'] },
  { name: 'Biru Muda', c: ['#143e90', '#f781be', '#dfeaff'] },
  { name: 'Lilac', c: ['#492e79', '#ae91e8', '#ede5ff'] },
  { name: 'Mint', c: ['#055854', '#9ad9ad', '#e7faf3'] },
  { name: 'Sunset', c: ['#823822', '#ff9959', '#fff1d7'] },
  { name: 'Candy', c: ['#772459', '#ef81b2', '#ffe9f1'] },
  { name: 'Monokrom', c: ['#202123', '#babbbc', '#f6f6f6'] },
]
export const money = (n: number) => 'Rp' + n.toLocaleString('id-ID')
export function niceDate(s: string) {
  return s
    ? new Date(s + 'T12:00:00').toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : ''
}
export const wa = (t: string) =>
  'https://wa.me/' +
  (import.meta.env.VITE_ADMIN_WA || '') +
  '?text=' +
  encodeURIComponent(t)
