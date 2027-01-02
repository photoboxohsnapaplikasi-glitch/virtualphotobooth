import './flows.css'
import { example, exampleEntries } from './preview'
import { useState, useEffect, useMemo, type FormEvent } from 'react'
import {
  BookHeart,
  CalendarDays,
  Images,
  MessageSquareText,
  LogOut,
  QrCode,
  Settings2,
  Wallet,
  UsersRound,
  LayoutDashboard,
  FileText,
  Download,
  RefreshCw,
  Printer,
  Copy,
  Eye,
  EyeOff,
  FolderOpen,
} from 'lucide-react'
import { Logo, Modal, money, niceDate, packs } from './shared'
import { config, offline, base, path } from './paths'
import { assetNames } from '../lib/keepsake'
import type { Entry, Order } from '../lib/model'
import type { Settings } from '../lib/config'
import qrcode from '../lib/qr.mjs'
import './portal.css'

type Row = Order & {
  paid: number
  status: string
  registered: number
  active: number
  count: number
  bytes: number
}
type State = {
  orders: Row[]
  admin: boolean
  destination?: string
  freeBytes?: number
  settings: Settings
}
type Change = (route: string, data: unknown) => Promise<void>
const customerMenu = [
  ['Ringkasan', LayoutDashboard],
  ['Cetak QR', QrCode],
  ['Hasil acara', Images],
  ['Pesan tamu', MessageSquareText],
] as const
const adminMenu = [
  ['Ringkasan', LayoutDashboard],
  ['Pemasukan', Wallet],
  ['Akun pemesan', UsersRound],
  ['Pemesanan', CalendarDays],
  ['File pemesan', FolderOpen],
  ['Pengaturan', Settings2],
] as const
const size = (n: number) =>
  n < 1024
    ? n + ' B'
    : n < 1048576
      ? Math.ceil(n / 1024) + ' KB'
      : (n / 1048576).toFixed(1) + ' MB'
const names = (o: Row) => [o.nick, o.otherNick].filter(Boolean).join(' & ')
const eventUrl = (o: Row) =>
  offline
    ? location.origin + path('demo')
    : location.origin + '/acara?id=' + o.event
const access = (o: Row) => (o.viewer ? '&viewer=' + o.viewer : '&owner=1')
async function api(route: string, data?: unknown) {
  const r = await fetch(
    '/api/portal/' + route,
    data === undefined
      ? { cache: 'no-store' }
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        },
  )
  if (!r.ok)
    throw Error(
      r.status === 429
        ? 'Terlalu banyak percobaan. Coba lagi nanti.'
        : r.status === 401
          ? 'Sesi berakhir. Silakan masuk kembali.'
          : 'Periksa isian dan koneksi, lalu coba lagi.',
    )
  return r.json()
}
function Login({
  admin,
  enter,
}: {
  admin: boolean
  enter: (s: State) => void
}) {
  const [busy, wait] = useState(false),
    [error, err] = useState(''),
    [show, reveal] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.currentTarget))
    wait(true)
    err('')
    try {
      await api('login', { admin, ...data })
      enter(await api('dashboard'))
    } catch (e) {
      err(
        (e as Error).message.startsWith('Sesi')
          ? 'Data masuk tidak cocok atau akun belum aktif.'
          : (e as Error).message,
      )
    } finally {
      wait(false)
    }
  }
  return (
    <main className="signin">
      <span className="signinPhoto" aria-hidden="true" />
      <div>
        <Logo />
        <form onSubmit={submit} className="portalForm">
          <div className="eyebrow">{admin ? 'Admin' : 'Pemesan'}</div>
          <h1>{admin ? 'Masuk ke admin' : 'Album acaramu'}</h1>
          {offline ? (
            <>
              <p>
                Versi publik ini menampilkan contoh dashboard. Login akun
                tersedia di situs acara.
              </p>
              <button
                type="button"
                className="btn sun"
                onClick={() =>
                  enter({
                    admin,
                    orders: [example],
                    settings: config,
                    destination: 'Contoh',
                  })
                }
              >
                Lihat contoh dashboard
              </button>
            </>
          ) : (
            <>
              <p>
                {admin
                  ? 'Kelola pesanan, pembayaran, dan tampilan web.'
                  : 'Masuk untuk mencetak QR dan melihat kiriman tamu.'}
              </p>
              <label>
                {admin ? 'Email admin' : 'Kode booking'}
                <input
                  name="code"
                  autoComplete="username"
                  required
                  type={admin ? 'email' : 'text'}
                  placeholder={admin ? 'nama@domain.com' : 'OS-XXXXXXXX'}
                  defaultValue={
                    admin
                      ? ''
                      : new URLSearchParams(location.search).get('code') || ''
                  }
                />
              </label>
              <label>
                Kata sandi
                <div className="pass">
                  <input
                    type={show ? 'text' : 'password'}
                    autoComplete="current-password"
                    name="password"
                    required
                    maxLength={128}
                  />
                  <button
                    type="button"
                    className="iconbtn"
                    aria-label={
                      show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'
                    }
                    onClick={() => reveal(!show)}
                  >
                    {show ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </label>
              {error && <p role="alert">{error}</p>}
              <button className="btn sun" disabled={busy}>
                {busy ? 'Memeriksa…' : 'Masuk'}
              </button>
              {!admin && (
                <small>Kode booking tercantum pada konfirmasi pemesanan.</small>
              )}
            </>
          )}
        </form>
        <a className="textlink" href={path(admin ? 'login' : 'admin')}>
          Masuk sebagai {admin ? 'pemesan' : 'admin'}
        </a>
      </div>
    </main>
  )
}
function PrintCard({ o }: { o: Row }) {
  const [copied, copy] = useState(false)
  const link = eventUrl(o)
  const src = useMemo(() => {
    const qr = qrcode(0, 'M')
    qr.addData(link)
    qr.make()
    return qr.createDataURL(10, 40)
  }, [link])
  return (
    <div className="qrPanel">
      <div className="invitation">
        <span className="bookLabel">Buku tamu digital</span>
        <h2>{names(o)}</h2>
        <p>{niceDate(o.date)}</p>
        <img alt="QR buku tamu" src={src} />
        <span>Pindai dan tinggalkan kenangan untuk kami.</span>
      </div>
      <div className="qrActions">
        <h2>Bagikan ke tamu</h2>
        <p>Cetak untuk meja resepsi atau unduh QR untuk undangan digital.</p>
        <button className="btn sun" onClick={() => window.print()}>
          <Printer />
          Cetak QR
        </button>
        <a
          className="btn outline"
          href={src}
          download={'Buku-tamu-' + o.code + '.gif'}
        >
          <Download />
          Unduh QR
        </a>
        <button
          className="textlink"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link)
              copy(true)
            } catch {
              window.prompt('Salin tautan tamu', link)
            }
          }}
        >
          <Copy size={16} />
          {copied ? 'Tersalin' : 'Salin tautan tamu'}
        </button>
        <a className="textlink" href={link}>
          Buka buku tamu
        </a>
      </div>
    </div>
  )
}
function Collection({ o, messages = false }: { o: Row; messages?: boolean }) {
  const [items, set] =
      useState<(Entry & { size?: number; destination?: string })[]>(),
    [error, err] = useState(false),
    [filter, choose] = useState('Semua'),
    [search, setSearch] = useState(''),
    [limit, revealMore] = useState(36),
    [zoom, open] = useState<Entry>(),
    [version, refresh] = useState(0)
  useEffect(() => {
    if (offline) {
      set(exampleEntries)
      return
    }
    const controller = new AbortController()
    err(false)
    async function load() {
      const results: Entry[] = []
      let after = ''
      do {
        const url = '/api/event?id=' + o.event + access(o) + '&paged=1&after=' + encodeURIComponent(after)
        const res = await fetch(url, { signal: controller.signal, cache: 'no-store' })
        if (!res.ok) throw Error()
        const page = await res.json()
        if (page.album?.locked || (page.next && page.next === after)) throw Error()
        results.push(...page.entries)
        after = page.next
      } while (after && !controller.signal.aborted)
      if (!controller.signal.aborted) set(results)
    }
    void load().catch(() => {
      if (!controller.signal.aborted) err(true)
    })
    return () => controller.abort()
  }, [o.event, version])
  useEffect(() => revealMore(36), [filter, search, messages])
  const shown = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('id')
    return items?.filter(e => {
      if (!(e.author || 'Tamu').toLocaleLowerCase('id').includes(term)) return false
      if (messages) return !!e.note
      if (filter === 'Semua') return true
      if (filter === 'Live Photo') return e.variant === 'live'
      if (filter === 'Foto asli') return e.variant?.startsWith('original')
      if (filter === 'Berbingkai') return e.variant === 'framed'
      return e.type === filter && e.variant !== 'live'
    })
  }, [items, filter, messages, search])
  return (
    <div>
      <label className="field guestLookup">Cari nama tamu
        <input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Nama yang ditulis di buku tamu" />
      </label>
      <div className="filters">
        {!messages &&
          ['Semua', 'Foto', 'Foto asli', 'Berbingkai', 'Live Photo', 'Video', 'Suara', 'Ucapan', 'GIF'].map((f) => (
            <button
              key={f}
              aria-pressed={filter === f}
              onClick={() => choose(f)}
            >
              {f === 'Suara' ? 'Pesan suara' : f === 'Ucapan' ? 'Catatan' : f}
            </button>
          ))}
        <button
          className="iconbtn"
          aria-label="Muat ulang kiriman"
          onClick={() => refresh(version + 1)}
        >
          <RefreshCw size={18} />
        </button>
      </div>
      {error ? (
        <p role="alert">Album belum termuat. Coba muat ulang.</p>
      ) : !shown ? (
        <p>Memuat kiriman…</p>
      ) : !shown.length ? (
        <p className="empty">
          Belum ada {messages ? 'pesan' : 'kiriman'} di sini.
        </p>
      ) : (
        <div className="entries">
          {shown.slice(0, limit).map((e) => (
            <article key={e.id}>
              {!messages &&
                e.src && e.type !== 'Ucapan' &&
                (e.type === 'Video' ? (
                  <video controls playsInline preload="none" aria-label={e.type + ' dari ' + e.author} src={e.src} />
                ) : e.type === 'Suara' ? (
                  <audio controls preload="none" aria-label={e.type + ' dari ' + e.author} src={e.src} />
                ) : (
                  <button onClick={() => open(e)}>
                    <img
                      loading="lazy"
                      src={e.src}
                      alt={'Foto dari ' + e.author}
                    />
                  </button>
                ))}
              <div>
                <b>{e.author}</b>
                {e.note && <p>{e.note}</p>}
                <small>
                  {e.variant ? assetNames[e.variant] : e.type}
                  {e.size ? ' · ' + size(e.size) : ''}
                  {e.destination ? ' · ' + e.destination : ''}
                </small>
                {!messages && (e.src || e.type === 'Ucapan') && (
                  <a
                    className="textlink"
                    aria-label={'Unduh ' + (e.variant ? assetNames[e.variant] : e.type) + ' dari ' + e.author}
                    download={['Ohsnap', (e.author || 'Tamu').replace(/[^a-zA-Z0-9 -]/g,''), e.variant || e.type, e.id.slice(-8)].join('-') + '.' + e.ext}
                    href={e.type === 'Ucapan' ? 'data:text/plain;charset=utf-8,' + encodeURIComponent(e.note) : e.src}
                  >
                    <Download size={16} />
                    Unduh
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      {!error && shown && shown.length > limit && (
        <button className="btn outline" onClick={() => revealMore(n => n + 36)}>
          Lihat lagi ({limit} dari {shown.length})
        </button>
      )}
      {zoom && (
        <Modal label="Foto tamu" close={() => open(undefined)}>
          <img className="zoomed" alt={zoom.author} src={zoom.src} />
        </Modal>
      )}
    </div>
  )
}
function Editor({ state, change }: { state: State; change: Change }) {
  const [s, set] = useState(state.settings)
  return (
    <form
      className="portalForm"
      onSubmit={(e) => {
        e.preventDefault()
        change('settings', s)
      }}
    >
      <h2>Tampilan beranda</h2>
      <label>
        Judul
        <input
          required
          value={s.title}
          maxLength={24}
          onChange={(e) => set({ ...s, title: e.target.value })}
        />
      </label>
      <label>
        Teks sorotan
        <input
          required
          value={s.highlight}
          maxLength={28}
          onChange={(e) => set({ ...s, highlight: e.target.value })}
        />
      </label>
      <label>
        Deskripsi
        <textarea
          rows={3}
          required
          value={s.description}
          maxLength={180}
          onChange={(e) => set({ ...s, description: e.target.value })}
        />
      </label>
      <label>
        WhatsApp admin
        <input
          type="tel"
          placeholder="628…"
          pattern="62[0-9]{8,14}"
          value={s.whatsapp}
          onChange={(e) => set({ ...s, whatsapp: e.target.value })}
        />
      </label>
      <label className="tick">
        <input
          type="checkbox"
          checked={s.booking}
          onChange={(e) => set({ ...s, booking: e.target.checked })}
        />
        Buka pemesanan online
      </label>
      <h2>Harga paket</h2>
      <div className="two">
        {packs.map((p, i) => (
          <label key={i}>
            {p.name} (Rp)
            <input
              type="number"
              min={1}
              max={1e9}
              required
              value={s.prices[i] || ''}
              onChange={(e) =>
                set({
                  ...s,
                  prices: s.prices.map((v, j) =>
                    i === j ? Number(e.target.value) : v,
                  ),
                })
              }
            />
          </label>
        ))}
      </div>
      <button disabled={offline} className="btn sun">
        Simpan perubahan
      </button>
    </form>
  )
}
function Manage({ o, tab, change }: { o: Row; tab: number; change: Change }) {
  return (
    <div className="manage">
      <div>
        <h3>{o.name}</h3>
        <p>
          {o.code} · {names(o)} · {niceDate(o.date)}
        </p>
        {tab === 2 ? (
          <p>
            {o.email} · {o.phone} ·{' '}
            {!o.active
              ? 'Nonaktif'
              : o.registered
                ? 'Aktif'
                : 'Belum punya kata sandi'}
          </p>
        ) : (
          <p>
            {packs[o.pack].name} · {money(o.price ?? packs[o.pack].price)} ·{' '}
            {o.status}
          </p>
        )}
        {tab === 3 && (
          <>
            <p>
              {o.kind} · {o.place}
              {o.live && ' · Kiriman tamu dibuka saat status Dikonfirmasi'}
            </p>
            {!offline && (
              <a className="textlink" href={'/booking?id=' + o.id}>
                Detail pesanan & invoice
              </a>
            )}
          </>
        )}
        {tab === 1 && (
          <p>
            {o.proof ? (
              <a
                className="textlink"
                href={'/api/order?id=' + o.id + '&proof=1'}
                target="_blank"
                rel="noreferrer"
              >
                Lihat bukti
              </a>
            ) : (
              'Belum ada bukti'
            )}
          </p>
        )}
      </div>
      {tab === 4 ? (
        <span>
          {o.count} kiriman · {size(o.bytes)}
        </span>
      ) : (
        <form
          className="portalForm"
          onSubmit={(e) => {
            e.preventDefault()
            const form = e.currentTarget
            const values: Record<string, unknown> = Object.fromEntries(
              new FormData(form),
            )
            if (tab === 1) values.paid = Number(values.paid)
            change('customer', { id: o.id, ...values })
            if (tab === 2) form.reset()
          }}
        >
          {tab === 2 ? (
            <>
              <button
                disabled={offline}
                type="button"
                className="textlink"
                onClick={() =>
                  change('customer', { id: o.id, active: !o.active })
                }
              >
                {o.active ? 'Nonaktifkan akun' : 'Aktifkan akun'}
              </button>
              <label>
                Kata sandi baru
                <input
                  disabled={offline}
                  name="password"
                  type="password"
                  minLength={10}
                  maxLength={128}
                  autoComplete="new-password"
                  required
                  placeholder="Minimal 10 karakter"
                />
              </label>
            </>
          ) : tab === 1 ? (
            <label>
              Total diterima (Rp)
              <input
                type="number"
                name="paid"
                defaultValue={o.paid}
                min={0}
                max={1000000000}
                required
              />
            </label>
          ) : (
            <label>
              Status pemesanan
              <select name="status" defaultValue={o.status}>
                {['Menunggu', 'Dikonfirmasi', 'Selesai', 'Dibatalkan'].map(
                  (s) => (
                    <option key={s}>{s}</option>
                  ),
                )}
              </select>
            </label>
          )}
          <button disabled={offline} className="btn outline">
            {tab === 2 ? 'Atur ulang kata sandi' : 'Simpan'}
          </button>
        </form>
      )}
    </div>
  )
}
function Dashboard({
  state,
  update,
  exit,
}: {
  state: State
  update: (v: State) => void
  exit: () => void
}) {
  const { orders, admin } = state,
    [tab, setTab] = useState(0),
    [search, query] = useState(''),
    [event, choose] = useState(''),
    [message, notify] = useState(''),
    [busy, wait] = useState(false)
  const menu = admin ? adminMenu : customerMenu
  const o = orders[0]
  const list = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return orders
    return orders.filter((row) =>
      [row.name, row.code, row.email, row.nick, row.otherNick]
        .join(' ')
        .toLowerCase()
        .includes(term),
    )
  }, [orders, search])
  const selected = (event && list.find((row) => row.id === event)) || list[0]
  const total = useMemo(() => orders.reduce((sum, row) => sum + row.paid, 0), [orders])
  useEffect(() => {
    const active = document.querySelector<HTMLElement>('.desk aside [aria-current]')
    if (active && window.matchMedia('(max-width: 800px)').matches)
      active.parentElement?.scrollTo({ left: active.offsetLeft - 16 })
  }, [tab])
  function go(t: number) {
    setTab(t)
    query('')
    choose('')
    notify('')
    window.scrollTo(0, 0)
  }
  async function change(route: string, data: unknown) {
    if (offline) {
      notify('Mode contoh. Perubahan tidak disimpan.')
      return
    }
    wait(true)
    notify('')
    try {
      if (route) await api(route, data)
      update(await api('dashboard'))
      notify(route ? 'Perubahan tersimpan.' : 'Data diperbarui.')
    } catch (e) {
      notify((e as Error).message)
    } finally {
      wait(false)
    }
  }
  return (
    <div className="portal">
      <header>
        <div className="wrap">
          <Logo />
          <span>{admin ? 'Admin' : o?.name}</span>
          <button className="textlink" onClick={exit}>
            <LogOut size={17} />
            Keluar
          </button>
        </div>
      </header>
      <div className="wrap desk">
        <aside aria-label="Menu dashboard">
          {menu.map(([s, I], i) => (
            <button
              key={s}
              aria-current={i === tab ? 'page' : undefined}
              onClick={() => go(i)}
            >
              <I size={19} />
              {s}
            </button>
          ))}
        </aside>
        <main>
          {offline && (
            <p className="storage">
              Contoh dashboard · Data ilustrasi. QR membuka demo.
            </p>
          )}
          <div className="eyebrow">
            {admin ? 'Dashboard admin' : 'Dashboard pemesan'}
          </div>
          <div className="deskTitle">
            <h1>{tab === 0 && !admin && o ? names(o) : menu[tab][0]}</h1>
            <button
              className="iconbtn"
              aria-label="Perbarui dashboard"
              onClick={() => change('', {})}
            >
              <RefreshCw size={18} />
            </button>
          </div>
          <div role="status">{busy ? 'Menyimpan…' : message}</div>
          <fieldset disabled={busy} key={tab}>
            {admin ? (
              <>
                {tab === 0 && (
                  <>
                    <div className="metrics">
                      {[
                        ['Pemasukan', money(total)],
                        ['Pesanan', orders.length],
                        [
                          'Kiriman tamu',
                          orders.reduce((a, o) => a + o.count, 0),
                        ],
                      ].map(([l, v]) => (
                        <div key={l}>
                          <span>{l}</span>
                          <strong>{v}</strong>
                        </div>
                      ))}
                    </div>
                    <p className="storage">
                      Penyimpanan kiriman baru · <b>{state.destination}</b>
                      {state.freeBytes !== undefined && <> · Ruang tersisa {size(state.freeBytes)}</>}
                      {!offline && <> · {config.live ? 'Mode booking langsung' : 'Simulasi'}</>}
                    </p>
                    <h2>Pesanan terbaru</h2>
                    {orders.slice(0, 5).map((r) => (
                      <button
                        key={r.id}
                        className="recent"
                        onClick={() => {
                          go(3)
                          query(r.code)
                        }}
                      >
                        <b>{r.name}</b>
                        <span>{niceDate(r.date)}</span>
                        <span>{r.status}</span>
                      </button>
                    ))}
                    {!orders.length && <p>Belum ada pesanan.</p>}
                  </>
                )}
                {tab === 5 ? (
                  <Editor state={state} change={change} />
                ) : (
                  tab !== 0 && (
                    <>
                      {tab === 1 && (
                        <p className="storage">
                          Total pembayaran tercatat · <b>{money(total)}</b>. Isi
                          total yang sudah diterima untuk setiap pesanan.
                        </p>
                      )}
                      <input
                        className="search"
                        type="search"
                        aria-label="Cari pesanan"
                        placeholder="Cari nama, email, atau kode booking"
                        value={search}
                        onChange={(e) => {
                          query(e.target.value)
                          choose('')
                        }}
                      />
                      {!list.length ? (
                        <p>Tidak ada pesanan yang cocok.</p>
                      ) : tab === 4 ? (
                        <>
                          <select
                            aria-label="Pilih acara"
                            value={selected.id}
                            onChange={(e) => choose(e.target.value)}
                          >
                            {list.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.code} · {r.name}
                              </option>
                            ))}
                          </select>
                          <Manage key={selected.id} o={selected} change={change} tab={tab} />
                          <Collection key={selected.id} o={selected} />
                        </>
                      ) : (
                        list.map((r) => (
                          <Manage key={tab + r.id} tab={tab} o={r} change={change} />
                        ))
                      )}
                    </>
                  )
                )}
              </>
            ) : !o ? (
              <p>Akun ini belum memiliki pesanan.</p>
            ) : tab === 0 ? (
              <>
                <div className="eventSummary">
                  <img
                    src={
                      offline
                        ? base + 'photos/ceremony.webp'
                        : '/api/event?id=' + o.event + '&file=cover'
                    }
                    alt="Sampul acara"
                  />
                  <div>
                    <h2>{niceDate(o.date)}</h2>
                    <p>{o.place}</p>
                    <p>
                      {o.code} · {o.status}
                    </p>
                    <p>
                      {o.count} kiriman ·{' '}
                      {o.privateAlbum ? 'Galeri privat' : 'Galeri terbuka'}
                    </p>
                    {o.live && <p>Total diterima admin {money(o.paid)}. Kiriman tamu {o.status === 'Dikonfirmasi' ? 'dibuka' : 'ditutup'}.</p>}
                    <button className="btn sun" onClick={() => go(1)}>
                      <QrCode />
                      Cetak QR
                    </button>
                  </div>
                </div>
                <div className="quick">
                  <button onClick={() => go(2)}>
                    <Images />
                    Lihat hasil
                  </button>
                  <button onClick={() => go(3)}>
                    <BookHeart />
                    Baca pesan
                  </button>
                  {!offline && (
                    <a href={'/booking?id=' + o.id}>
                      <FileText />
                      Invoice
                    </a>
                  )}
                </div>
              </>
            ) : tab === 1 ? (
              <PrintCard o={o} />
            ) : (
              <Collection key={tab} o={o} messages={tab === 3} />
            )}
          </fieldset>
        </main>
      </div>
    </div>
  )
}
export default function Portal() {
  const admin = location.pathname.replace(/\/$/, '').endsWith('/admin')
  const [state, set] = useState<State | null>(),
    [problem, err] = useState(false)
  function enter(data: State) {
    set(data)
    if (offline) return
    history.replaceState(null, '', data.admin ? '/admin' : '/dashboard')
  }
  useEffect(() => {
    if (offline || new URLSearchParams(location.search).has('code')) {
      set(null)
      return
    }
    api('dashboard')
      .then((s) => (s.admin === admin ? enter(s) : set(null)))
      .catch(() => set(null))
  }, [])
  async function exit() {
    if (offline) {
      set(null)
      return
    }
    try {
      await api('logout', {})
      location.replace(admin ? '/admin' : '/login')
    } catch {
      err(true)
    }
  }
  if (state === undefined) return <p className="empty">Membuka dashboard…</p>
  return state ? (
    <>
      {problem && (
        <p role="alert">Gagal keluar. Periksa koneksi lalu ulangi.</p>
      )}
      <Dashboard state={state} update={set} exit={exit} />
    </>
  ) : (
    <Login admin={admin} enter={enter} />
  )
}
