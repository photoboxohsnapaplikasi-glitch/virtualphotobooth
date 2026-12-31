# Menjalankan Oh Snap di VPS

Paket ini menjalankan website dan API di satu domain HTTPS. Gunakan satu server aplikasi dengan disk lokal persisten. Caddy menangani HTTPS, aplikasi menyimpan akun, pesanan, bukti, sampul dan media di SQLite. Satu proses terpisah membuat cadangan.

## Instalasi pertama

Siapkan VPS Linux dengan Bash, Git, Docker Engine dan Docker Compose v2 yang mendukung `up --wait`. Arahkan DNS subdomain pilihan ke VPS dan pastikan port TCP 80 serta 443 dapat digunakan Caddy. Jika VPS sudah menjalankan Nginx atau proxy lain, ikuti bagian proxy yang sudah ada sebelum memulai.

Dari VPS, jalankan perintah berikut untuk cabang backend. Setelah digabung, gunakan cabang utama.

```sh
git clone --branch backend-live https://github.com/photoboxohsnapaplikasi-glitch/virtualphotobooth.git
cd virtualphotobooth
bash scripts/vps.sh
```

Masukkan domain tanpa protokol atau jalur, email admin dan kata sandi unik saat diminta. Skrip membuat `.env` lokal dengan izin 600 pada instalasi pertama, lalu memeriksa konfigurasi, membangun aplikasi, menjalankan layanan dan menguji koneksi database. Rahasiakan file ini. Git dan build Docker mengecualikannya. Jangan membagikan keluaran lengkap `docker compose config` karena berisi kredensial.

Jika mengatur `.env` sendiri, isi `DOMAIN`, `ADMIN_EMAIL`, dan `ADMIN_PASSWORD` (10–128 karakter). Jangan masukkan rahasia ke pengaturan Vite. Gunakan `docker compose config --quiet` untuk validasi.

## Proxy yang sudah ada

Pada VPS yang telah menggunakan port 80 dan 443, siapkan `compose.override.yaml` lokal berikut sebelum menjalankan skrip. Jangan mengubah layanan lain di VPS.

```yaml
services:
  https:
    profiles: ["caddy"]
  app:
    ports: ["127.0.0.1:3100:3000"]
```

Atur virtual host HTTPS untuk domain aplikasi agar meneruskan semua jalur ke `http://127.0.0.1:3100`, mempertahankan Host dan mengisi ulang X-Forwarded-Proto serta X-Forwarded-For dari koneksi tepercaya. Izinkan ukuran permintaan minimal 13.500.000 byte. Konfigurasi ini mengasumsikan satu proxy tepercaya di depan aplikasi.

## Verifikasi sebelum membuka booking

1. Periksa `docker compose ps`, `docker compose logs --tail=30 backup` dan buka `/healthz` melalui domain HTTPS. Respons yang diharapkan adalah `{"ok":true}`.
2. Masuk di `/admin`. Cek harga, kontak WhatsApp dengan awalan 62, dan pengaturan booking. Sesuaikan ketentuan, kebijakan retensi, dan kapasitas disk sebelum menerima data pelanggan.
3. Gunakan data contoh di jendela privat terpisah untuk membuat booking di `/booking`. Simpan kode dan coba login pemesan di `/login`. Periksa jadwal secara manual. Admin mengubah status melalui menu Pemesanan.
4. Tamu dapat mengirim hanya saat status booking baru **Dikonfirmasi**. Status **Menunggu**, **Selesai**, dan **Dibatalkan** menutup kiriman baru. Perubahan status tidak menghapus album. Album simulasi dan album lama tetap mengikuti alur lama. Menonaktifkan akun pemesan memutus sesi pemesan. Tutup juga status acara jika ingin menghentikan kiriman.
5. Buka QR di HP berbeda. Uji foto, video, suara, GIF, dan ucapan. Pastikan tamu di album privat tidak dapat membaca kiriman, lalu periksa unduhan pemesan. Galeri terbuka dapat dilihat siapa saja yang memegang tautan.
6. Pembayaran diperiksa manual. Admin mengisi **total kumulatif** di Pemasukan. Unggah bukti saja tidak mengubah nominal. Invoice mencatat 30 perubahan terbaru. Tidak ada penagihan bank, pemeriksaan QRIS, atau pengiriman WhatsApp otomatis.

## Cadangan dan pembaruan

Volume data dan cadangan terpisah dari kode. Layanan backup membuat snapshot saat mulai dan setiap 24 jam selama berjalan, menyimpan tujuh snapshot terakhir, memeriksa integritas SQLite dan membuang sesi login dari salinan. Siapkan ruang untuk database utama, log SQLite, tujuh salinan dan satu salinan sementara. Pantau sisa ruang melalui dashboard. Aplikasi menolak unggahan saat ruang kosong kurang dari 64 MiB.

```sh
docker compose exec -T backup node scripts/backup.mjs
docker compose exec -T backup ls -lh /var/backups/ohsnap
```

Cadangan di disk yang sama ikut berisiko jika VPS rusak. Salin berkala ke lokasi privat terenkripsi di luar VPS. File memuat data pelanggan dan media. Untuk pembaruan, buat cadangan dahulu, lalu jalankan `git pull --ff-only` di cabang yang dipakai dan `bash scripts/vps.sh`. Hindari `docker compose down -v` karena menghapus volume.

### Pemulihan ke volume baru

Pilih file dari daftar cadangan. Catat nama volume aktif dan hentikan aplikasi ketika tidak ada unggahan berlangsung. Perintah ini menggunakan nama volume baru dan menolak tujuan yang sudah berisi data.

```sh
docker compose stop app backup
export DATA_VOLUME="ohsnap_recovery_$(date +%s)"
docker compose run --rm --no-deps backup node scripts/restore.mjs NAMA_FILE.sqlite
docker compose up -d --wait
```

Ganti `NAMA_FILE.sqlite` dengan nama lengkap snapshot. Setelah verifikasi, simpan nilai `DATA_VOLUME` yang dipakai ke `.env` agar pembaruan berikutnya memakai volume hasil pemulihan. Untuk kembali, gunakan nilai sebelumnya, atau hapus variabel dari shell dan `.env` jika sebelumnya menggunakan volume default, kemudian jalankan kembali Compose. Semua pengguna harus login ulang setelah pemulihan.

## Menghubungkan tautan GitHub Pages

Website lengkap langsung tersedia di domain VPS. Setelah domain HTTPS teruji, jalankan ini di salinan pengembangan dengan Node 24. Ganti domain contoh dengan domain yang benar.

```sh
npm ci
VITE_APP_URL=https://booth.example.com npm run pages
```

Tinjau dan publikasikan perubahan folder `docs/` ke cabang Pages. Beranda serta tautan booking, login, demo, acara, dan admin akan membuka server dengan parameter paket, kode atau ID acara tetap utuh. Studio lokal tetap tersedia. Untuk kembali ke pratinjau, bangun ulang tanpa VITE_APP_URL lalu publikasikan ulang `docs/`.
