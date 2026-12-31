import '../flows.css'
import { base, config, offline, service } from '../paths'
import { useEffect, useState, useRef, useMemo } from 'react'
import {
  Camera,
  Upload,
  Check,
  Printer,
  Download,
  MessageCircle,
  Clipboard,
  CircleCheck,
} from '../icons'
import {
  SubHeader,
  photos,
  themes,
  packs,
  money,
  niceDate,
  wa,
} from '../shared'
import { caption, today, type Booking, type Order } from '../../lib/model'
import { shrink } from '../files'
import Cover from '../cover'
import qrcode from '../../lib/qr.mjs'
const autofill: Partial<Record<keyof Booking, string>> = {
  name: 'name',
  email: 'email',
  phone: 'tel',
  address: 'street-address',
}
const initial: Booking = {
  kind: 'Pernikahan',
  name: '',
  email: '',
  phone: '',
  address: '',
  place: '',
  date: '',
  first: '',
  second: '',
  nick: '',
  otherNick: '',
  pack: 0,
  note: '',
  theme: themes[0].name,
  colors: themes[0].c,
  privateAlbum: true,
  agreement: true,
}
// On Vercel the route module may arrive before the live settings.
const terms = () => [
  [
    'Jadwal & pembayaran',
    config.live
      ? 'Admin akan memeriksa jadwal dan mengonfirmasi harga. Tunggu konfirmasi resmi dari Oh Snap sebelum membayar. Tamu bisa mengirim setelah booking dikonfirmasi.'
      : 'Formulir ini menyimpan pengajuan untuk simulasi. Harga dan ketersediaan menunggu persetujuan admin. Jangan melakukan transfer berdasarkan halaman ini.',
  ],
  [
    'Perubahan acara',
    'Jika tanggal, lokasi, atau paket berubah, sertakan kode booking saat menghubungi admin. Jadwal baru mengikuti ketersediaan tim.',
  ],
  [
    'Foto & privasi',
    'Gunakan foto yang boleh dibagikan. Sampul dan nama panggilan terlihat oleh pemegang tautan acara. Aktifkan galeri privat agar hanya pemesan dan admin yang bisa melihat kiriman. Detail pemesan dan bukti pembayaran terpisah dari galeri.',
  ],
  [
    'Penyimpanan',
    config.live
      ? 'Oh Snap menyimpan data pemesan, sampul, lampiran, dan kiriman tamu untuk mengelola acara. Unduh salinan album dan hubungi admin untuk permintaan penghapusan.'
      : 'Situs menyimpan data booking, sampul, dan lampiran. Gunakan data contoh selama simulasi. Simpan sendiri salinan foto dan video yang ingin kamu simpan.',
  ],
]
function OrderPage({ record }: { record: Order }) {
  const [proof, setProof] = useState(record.proof),
    [error, err] = useState(''),
    [working, setWorking] = useState(false),
    [file, setFile] = useState<File>(),
    [copied, setCopied] = useState(false)
  const eventUrl = location.origin + '/acara?id=' + record.event
  const data = useMemo(() => {
    const code = qrcode(0, 'M')
    code.addData(eventUrl)
    code.make()
    return code.createDataURL(7, 28)
  }, [eventUrl])
  const pack = packs[record.pack],
    names = caption(record.nick, record.otherNick)
  async function upload() {
    if (!file) return
    err('')
    setWorking(true)
    try {
      const d = new FormData()
      d.append('image', await shrink(file), 'lampiran.jpg')
      d.append('id', record.id)
      const r = await fetch('/api/order', { method: 'POST', body: d })
      if (!r.ok) throw Error('Bukti belum tersimpan. Coba lagi.')
      setProof(true)
      setFile(undefined)
    } catch (e) {
      err((e as Error).message)
    } finally {
      setWorking(false)
    }
  }
  return (
    <div className="panel receipt">
      <div className="center">
        <CircleCheck size={48} />
        <h1>Booking tersimpan.</h1>
        <p>
          Kode masuk pemesan · <strong>{record.code}</strong>
        </p>
        <a
          className="textlink"
          href={service('login') + '?code=' + record.code}
        >
          Masuk ke dashboard pemesan
        </a>
      </div>
      <div className="review">
        {[
          ['Pemesan', record.name],
          ['Acara', record.kind + ' · ' + names],
          ['Tanggal', niceDate(record.date)],
          ['Lokasi', record.place],
          ['Tema', record.theme],
          ['Paket', pack.name],
          ['Akses galeri', record.privateAlbum ? 'Privat' : 'Semua tamu'],
          ['Estimasi', money(record.price ?? pack.price)],
          ['Status pesanan', record.status || 'Menunggu'],
          ['Diterima admin', money(record.paid ?? 0)],
          [
            'Ketentuan',
            record.terms +
              ' · ' +
              new Date(record.time).toLocaleDateString('id-ID'),
          ],
        ].map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <b>{value}</b>
          </div>
        ))}
      </div>
      {record.live && (
        <p>{record.status === 'Dikonfirmasi'
          ? 'Buku tamu sudah menerima kiriman.'
          : 'Buku tamu hanya menerima kiriman saat status Dikonfirmasi.'}</p>
      )}
      {!!record.history?.length && (
        <details>
          <summary>Riwayat booking dan pembayaran</summary>
          {record.history.map((item, index) => (
            <p key={index}>
              {new Date(item.recorded).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB
              {' · '}{item.status} · Total diterima {money(item.paid)}
            </p>
          ))}
        </details>
      )}
      <button className="textlink noprint" onClick={() => window.print()}>
        <Printer size={19} /> Cetak atau simpan invoice PDF
      </button>
      <div className="noPrint">
        <h3>Konfirmasi pembayaran</h3>
        <p>
          {record.live
            ? 'Tunggu konfirmasi dari admin sebelum membayar. Admin memeriksa bukti dan mencatat pembayaran secara manual.'
            : 'Ini simulasi. Jangan transfer uang atau mengunggah bukti asli. Gunakan gambar contoh untuk mencoba langkah ini.'}
        </p>
        {proof ? (
          <div className="success" role="status">
            <Check />
            Bukti tersimpan.{' '}
            <a
              href={'/api/order?id=' + record.id + '&proof=1'}
              target="_blank"
              rel="noreferrer"
            >
              Lihat bukti
            </a>
          </div>
        ) : (
          <>
            <label className="field">
              Foto bukti pembayaran
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  setFile(e.target.files?.[0])
                  err('')
                }}
              />
            </label>
            <button
              className="btn outline"
              disabled={!file || working}
              onClick={upload}
            >
              <Upload />
              {working ? 'Menyimpan…' : 'Unggah Bukti'}
            </button>
            {error && <p role="alert">{error}</p>}
          </>
        )}
        <div className="contact">
          <p>
            Buka WhatsApp lalu pilih kontak admin untuk membagikan kode booking.
          </p>
          <a
            className="btn sun"
            target="_blank"
            rel="noreferrer"
            href={wa(
              'Halo tim VIRTUAL PHOTOBOOTH BY OHSNAP! Mohon cek booking ' +
                record.code +
                ' untuk ' +
                record.kind +
                ' pada ' +
                niceDate(record.date) +
                ' (paket ' +
                pack.name +
                '). ' +
                (proof
                  ? 'Bukti sudah diunggah.'
                  : 'Boleh minta detail pembayaran?'),
            )}
          >
            <MessageCircle />
            Bagikan via WhatsApp
          </a>
        </div>
      </div>
      {record.viewer && (
        <p className="noPrint">
          <a className="textlink" href={eventUrl + '&viewer=' + record.viewer}>
            Buka galeri privat sebagai pemilik
          </a>
          <br />
          Rahasiakan tautan pemilik dan halaman booking ini. Bagikan QR di bawah
          untuk tamu.
        </p>
      )}
      <div className="qrarea">
        <img alt="QR untuk album acara" width="176" height="176" src={data} />
        <div>
          <h3>Photobooth acaramu</h3>
          <p>
            QR membuka album untuk tamu yang punya akses ke situs ini. Simpan
            kode booking untuk masuk ke dashboard.
          </p>
          <div className="choices">
            <a className="textlink" href={eventUrl}>
              <Camera size={18} />
              Buka album
            </a>
            <a className="textlink" download={record.code + '.gif'} href={data}>
              <Download size={18} />
              Unduh QR
            </a>
            <button
              className="textlink"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(eventUrl)
                  setCopied(true)
                } catch {
                  window.prompt('Salin tautan', eventUrl)
                }
              }}
            >
              <Clipboard size={18} />
              {copied ? 'Tersalin' : 'Salin tautan'}
            </button>
          </div>
        </div>
      </div>
      <div className="printonly">
        {terms().map(([t, v]) => (
          <p key={t}>
            <b>{t}. </b>
            {v}
          </p>
        ))}
      </div>
    </div>
  )
}
export default function Book() {
  const [step, stepTo] = useState(0),
    [b, set] = useState(initial),
    [password, setPassword] = useState(''),
    [agreed, agree] = useState(false),
    [confirm, verify] = useState(false),
    [custom, setCustom] = useState(''),
    [cover, setCover] = useState<Blob>(),
    [preview, setPreview] = useState(''),
    [order, save] = useState<Order>(),
    [recent, last] = useState(''),
    [error, err] = useState(''),
    [busy, loading] = useState(false),
    [now, date] = useState('')
  const title = useRef<HTMLHeadingElement>(null)
  const requestId = useRef('')
  useEffect(() => {
    date(config.live
      ? new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' }).format(new Date())
      : today())
    const q = new URLSearchParams(location.search),
      p = Number(q.get('paket') || 0),
      id = q.get('id')
    if (packs[p]) set((v) => ({ ...v, pack: p }))
    try {
      last(localStorage.getItem('ohsnap-last') || '')
    } catch {}
    if (id) {
      loading(true)
      fetch('/api/order?id=' + encodeURIComponent(id))
        .then(async (r) => {
          if (r.status === 403) {
            location.replace(service('login'))
            return
          }
          if (!r.ok) throw Error()
          save(await r.json())
        })
        .catch(() =>
          err('Booking tidak ditemukan. Periksa tautan dan coba lagi.'),
        )
        .finally(() => loading(false))
    }
  }, [])
  useEffect(() => {
    if (!preview) return
    return () => URL.revokeObjectURL(preview)
  }, [preview])
  function update(v: Partial<Booking>) {
    set((a) => ({ ...a, ...v }))
    verify(false)
    err('')
  }
  function go(n: number) {
    stepTo(n)
    err('')
    window.scrollTo({ top: 0, behavior: 'instant' })
    requestAnimationFrame(() => title.current?.focus({ preventScroll: true }))
  }
  const paired = ['Pernikahan', 'Lamaran'].includes(b.kind),
    name = caption(b.nick, b.otherNick),
    pack = packs[b.pack]
  const field = (
    k: keyof Booking,
    label: string,
    type = 'text',
    placeholder = '',
  ) => (
    <label className="field">
      {label}
      <input
        name={k}
        autoComplete={autofill[k] || 'off'}
        value={String(b[k])}
        required
        type={type}
        min={type === 'date' ? now : undefined}
        minLength={['address', 'place'].includes(k) ? 3 : 1}
        maxLength={['address', 'place'].includes(k) ? 350 : 100}
        pattern={
          type === 'tel'
            ? '(0|\\+?62)8[0-9]{7,12}'
            : type === 'text'
              ? '.*\\S.*'
              : undefined
        }
        title={
          type === 'tel'
            ? 'Gunakan format 08 atau +628 tanpa spasi.'
            : undefined
        }
        placeholder={placeholder}
        onChange={(e) => update({ [k]: e.target.value })}
      />
    </label>
  )
  async function pick(file?: File) {
    if (!file) return
    loading(true)
    err('')
    try {
      const data = await shrink(file)
      setCover(data)
      setPreview(URL.createObjectURL(data))
      verify(false)
    } catch (e) {
      err((e as Error).message)
      setCover(undefined)
      setPreview('')
    } finally {
      loading(false)
    }
  }
  async function submit() {
    if (!agreed || busy) return
    if (step === 3 && !cover) {
      err('Pilih foto untuk sampul dulu.')
      return
    }
    if (step < 4) {
      go(step + 1)
      return
    }
    if (!confirm || !cover) return
    loading(true)
    err('')
    try {
      const body = new FormData()
      body.append(
        'data',
        JSON.stringify({ ...b, kind: b.kind === 'Lainnya' ? custom : b.kind }),
      )
      requestId.current ||= crypto.randomUUID()
      body.append('requestId', requestId.current)
      body.append('price', String(pack.price))
      body.append('mode', config.live ? 'live' : 'simulation')
      body.append('password', password)
      body.append('image', cover, 'sampul.jpg')
      const res = await fetch('/api/order', { method: 'POST', body })
      if (res.status === 409)
        throw Error('Data booking atau harga berubah. Periksa dashboard sebelum memuat ulang halaman.')
      if (res.status === 422) throw Error('Pilih tanggal acara hari ini atau setelahnya (WIB).')
      if (res.status === 507) throw Error('Penyimpanan penuh. Hubungi admin Oh Snap.')
      if (!res.ok)
        throw Error(
          res.status === 400
            ? 'Ada data yang belum lengkap. Periksa kembali detailmu.'
            : 'Booking belum tersimpan. Coba lagi dalam beberapa saat.',
        )
      const result = (await res.json()) as Order
      save(result)
      setCover(undefined)
      setPreview('')
      setPassword('')
      history.replaceState(null, '', '/booking?id=' + result.id)
      try {
        localStorage.setItem('ohsnap-last', result.id)
      } catch {}
      window.scrollTo({ top: 0, behavior: 'instant' })
    } catch (e) {
      err((e as Error).message)
    } finally {
      loading(false)
    }
  }
  return (
    <>
      <SubHeader title="Booking" />
      <main className="flow paper">
        {!order && (offline || !config.booking) ? (
          <section className="reservation">
            <img src={photos[0]} alt="Pengantin di pesta kebun" />
            <div>
              <div className="eyebrow">Booking acara</div>
              <h1>
                Rencanakan <em>acaramu.</em>
              </h1>
              <p>
                {offline
                  ? 'Kirim pilihan paket dan tanggal acara untuk mengecek ketersediaan lewat WhatsApp.'
                  : 'Pemesanan online sedang ditutup.'}
              </p>
              <div className="selection">
                Paket {pack.name}
                <strong>{money(pack.price)}</strong>
              </div>
              <a
                className="btn sun"
                href={wa(
                  'Halo Ohsnap, saya ingin memesan paket ' +
                    pack.name +
                    ' untuk acara saya.',
                )}
              >
                <MessageCircle /> Konsultasi via WhatsApp
              </a>
              <a href={base + '#paket'} className="textlink">
                Lihat paket lain
              </a>
            </div>
          </section>
        ) : order ? (
          <OrderPage record={order} />
        ) : (
          <div className="panel booking">
            <div
              className="progress"
              role="group"
              aria-label={'Langkah ' + (step + 1) + ' dari 5'}
            >
              {['S&K', 'Paket', 'Acara', 'Desain', 'Periksa'].map((v, i) => (
                <button
                  aria-current={i === step ? 'step' : undefined}
                  key={v}
                  type="button"
                  disabled={i >= step || busy}
                  onClick={() => go(i)}
                  className={i <= step ? 'done' : ''}
                >
                  {v}
                </button>
              ))}
            </div>
            <h1 tabIndex={-1} ref={title}>
              {
                [
                  'Sebelum booking',
                  'Pilih paketmu',
                  'Detail acaramu',
                  'Desain album',
                  'Cek sebelum kirim',
                ][step]
              }
            </h1>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                submit()
              }}
            >
              {step === 0 && (
                <>
                  <p>Baca syarat dan ketentuan {config.live ? 'booking' : 'simulasi'} ini dulu.</p>
                  <div className="terms">
                    {terms().map(([t, v]) => (
                      <div key={t}>
                        <b>{t}</b>
                        <p>{v}</p>
                      </div>
                    ))}
                  </div>
                  <label className="tick">
                    <input
                      type="checkbox"
                      checked={agreed}
                      required
                      onChange={(e) => agree(e.target.checked)}
                    />
                    Saya sudah membaca dan menyetujui ketentuan {config.live ? 'booking' : 'simulasi'}.
                  </label>
                  {recent && (
                    <a className="textlink" href={'/booking?id=' + recent}>
                      Lihat booking terakhir di perangkat ini
                    </a>
                  )}
                </>
              )}
              {step === 1 && (
                <>
                  <p>
                    Harga contoh per acara. Kamu bisa mengganti pilihan sebelum
                    mengirim data.
                  </p>
                  <div className="packageGrid">
                    {packs.map((v, i) => (
                      <button
                        type="button"
                        key={i}
                        aria-pressed={b.pack === i}
                        onClick={() => update({ pack: i })}
                      >
                        <span>
                          {v.name}
                          {b.pack === i && <CircleCheck size={21} />}
                        </span>
                        <strong>{money(v.price)}</strong>
                        {v.features.map((f) => (
                          <small key={f}>{f}</small>
                        ))}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {step === 2 && (
                <>
                  <p>Gunakan data contoh untuk mencoba alur pemesanan.</p>
                  <fieldset>
                    <legend>Jenis acara</legend>
                    <div className="choices">
                      {['Pernikahan', 'Ulang tahun', 'Lamaran', 'Lainnya'].map(
                        (k) => (
                          <button
                            type="button"
                            key={k}
                            aria-pressed={b.kind === k}
                            onClick={() =>
                              update({
                                kind: k,
                                ...(!['Pernikahan', 'Lamaran'].includes(k)
                                  ? { second: '', otherNick: '' }
                                  : {}),
                              })
                            }
                          >
                            {k}
                          </button>
                        ),
                      )}
                    </div>
                    {b.kind === 'Lainnya' && (
                      <label className="field">
                        Nama kategori
                        <input
                          required
                          value={custom}
                          maxLength={50}
                          pattern=".*\S.*"
                          onChange={(e) => setCustom(e.target.value)}
                          placeholder="Contoh reuni"
                        />
                      </label>
                    )}
                  </fieldset>
                  <fieldset>
                    <legend>Data pemesan</legend>
                    <div className="two">
                      {field('name', 'Nama lengkap')}
                      {field('phone', 'Nomor WhatsApp', 'tel', '08xxxxxxxxxx')}
                      {field('email', 'Email', 'email')}
                      {field('address', 'Alamat pemesan')}
                    </div>
                  </fieldset>
                  <fieldset>
                    <legend>
                      {paired ? 'Data pasangan' : 'Nama yang dirayakan'}
                    </legend>
                    <div className="two">
                      {field(
                        'first',
                        paired ? 'Nama lengkap pertama' : 'Nama lengkap',
                      )}
                      {field(
                        'nick',
                        paired ? 'Nama panggilan pertama' : 'Nama panggilan',
                      )}
                      {paired && (
                        <>
                          {field('second', 'Nama lengkap kedua')}
                          {field('otherNick', 'Nama panggilan kedua')}
                        </>
                      )}
                    </div>
                  </fieldset>
                  <fieldset>
                    <legend>Waktu dan tempat</legend>
                    <div className="two">
                      {field('date', 'Tanggal acara', 'date')}
                      {field('place', 'Alamat lengkap venue')}
                    </div>
                  </fieldset>
                </>
              )}
              {step === 3 && (
                <>
                  <label className="tick">
                    <input
                      type="checkbox"
                      checked={b.privateAlbum}
                      onChange={(e) =>
                        update({ privateAlbum: e.target.checked })
                      }
                    />
                    Galeri privat · Tamu hanya bisa mengirim. Kiriman bisa
                    dilihat di dashboard pemesan.
                  </label>
                  <div className="designGrid">
                    <div>
                      <fieldset>
                        <legend>Warna tema</legend>
                        <div className="choices">
                          {[...themes, { name: 'Kustom', c: b.colors }].map(
                            (v) => (
                              <button
                                key={v.name}
                                type="button"
                                aria-pressed={b.theme === v.name}
                                onClick={() =>
                                  update({ theme: v.name, colors: v.c })
                                }
                              >
                                <i style={{ background: v.c[1] }} />
                                {v.name}
                              </button>
                            ),
                          )}
                        </div>
                      </fieldset>
                      {b.theme === 'Kustom' && (
                        <div className="colors">
                          {b.colors.map((v, i) => (
                            <label key={i}>
                              {['Utama', 'Aksen', 'Latar'][i]}
                              <input
                                type="color"
                                value={v}
                                onChange={(e) =>
                                  update({
                                    colors: b.colors.map((c, j) =>
                                      i === j ? e.target.value : c,
                                    ),
                                  })
                                }
                              />
                            </label>
                          ))}
                        </div>
                      )}
                      <label className="field">
                        Foto sampul{' '}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={busy}
                          onChange={(e) => {
                            pick(e.target.files?.[0])
                            e.target.value = ''
                          }}
                        />
                      </label>
                      <small>JPG, PNG, atau WebP hingga 10 MB.</small>
                      <button
                        type="button"
                        className="textlink"
                        disabled={busy}
                        onClick={async () => {
                          loading(true)
                          try {
                            const r = await fetch(photos[0])
                            if (!r.ok) throw Error()
                            await pick(new File([await r.blob()], 'contoh.webp', {
                              type: 'image/webp',
                            }))
                          } catch {
                            err('Foto contoh belum termuat. Periksa koneksi atau pilih foto lain.')
                          } finally {
                            loading(false)
                          }
                        }}
                      >
                        Pakai foto contoh
                      </button>
                    </div>
                    <Cover
                      album={{
                        title: name,
                        date: b.date,
                        cover: preview || photos[5],
                        colors: b.colors,
                      }}
                    />
                  </div>
                  <label className="field">
                    Catatan tambahan (opsional)
                    <textarea
                      rows={3}
                      maxLength={800}
                      value={b.note}
                      onChange={(e) => update({ note: e.target.value })}
                    />
                  </label>
                </>
              )}
              {step === 4 && (
                <>
                  <div className="review">
                    {[
                      ['Paket', pack.name],
                      ['Pemesan', b.name],
                      ['WhatsApp', b.phone],
                      ['Email', b.email],
                      ['Alamat', b.address],
                      ['Jenis acara', b.kind === 'Lainnya' ? custom : b.kind],
                      ['Nama', caption(b.first, b.second)],
                      ['Bingkai', name],
                      ['Tanggal', niceDate(b.date)],
                      ['Venue', b.place],
                      ['Tema', b.theme],
                      ['Catatan', b.note || '—'],
                      [
                        'Akses galeri',
                        b.privateAlbum ? 'Privat' : 'Semua tamu',
                      ],
                      ['Estimasi', money(pack.price)],
                    ].map(([l, v]) => (
                      <div key={l}>
                        <span>{l}</span>
                        <b>{v}</b>
                      </div>
                    ))}
                  </div>
                  <label className="field">
                    Kata sandi dashboard pemesan
                    <input
                      type="password"
                      name="password"
                      autoComplete="new-password"
                      required
                      minLength={10}
                      maxLength={128}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <small>
                      Minimal 10 karakter. Kode masuk akan muncul setelah
                      booking tersimpan.
                    </small>
                  </label>
                  <label className="tick">
                    <input
                      type="checkbox"
                      required
                      checked={confirm}
                      onChange={(e) => verify(e.target.checked)}
                    />
                    Data sudah sesuai. Saya setuju menyimpan booking {config.live ? '' : 'simulasi'}
                    dan membuat album acara.
                  </label>
                </>
              )}
              {error && <p role="alert">{error}</p>}
              <div className="actions">
                {step > 0 ? (
                  <button
                    className="btn outline"
                    type="button"
                    disabled={busy}
                    onClick={() => go(step - 1)}
                  >
                    Kembali
                  </button>
                ) : (
                  <a href={base + '#paket'} className="textlink">
                    Lihat Paket
                  </a>
                )}
                <button
                  className="btn sun"
                  type="submit"
                  disabled={busy || !agreed || (step === 4 && !confirm)}
                >
                  {busy
                    ? 'Memproses…'
                    : [
                        'Setuju & Lanjut',
                        'Isi Data Acara',
                        'Pilih Tema',
                        'Periksa Data',
                        'Kirim Booking',
                      ][step]}
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </>
  )
}
