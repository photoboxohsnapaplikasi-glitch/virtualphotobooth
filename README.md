# Virtual Photobooth by Ohsnap

Situs React dengan API Express dan SQLite. Gunakan Node 22.13+ atau Node 24. Jalankan `npm ci`, lalu `npm run dev` dan buka http://localhost:3000. Perintah dev membangun antarmuka sekali sebelum menjalankan server. Ulangi setelah perubahan. Jalankan `npm test` untuk menguji pemisahan akses galeri privat.

## Menjalankan di server

Jalankan `npm run build` lalu `npm start`. Gunakan satu instance dengan volume persisten di DATA_DIR (default ./data), di luar dist. PORT default 3000. Gunakan HTTPS dan teruskan Host asli pada reverse proxy. Kamera dan mikrofon memerlukan HTTPS atau localhost. QR menggunakan origin saat booking dibuka. Hosting statis saja tidak menjalankan API.

## Alur

- /demo membuka sesi lokal selama 15 menit dengan batas 3 kiriman foto, 1 GIF, 1 video, 1 pesan suara dan 2 ucapan. Muat ulang mengakhiri sesi.
- /booking menyimpan formulir, waktu dan versi persetujuan, sampul, serta lampiran bukti simulasi. Halaman konfirmasi memuat kode, invoice cetak, tautan WhatsApp dan QR.
- /acara dibuka dari QR. Kiriman dipisah per acara. Galeri memeriksa pembaruan setiap 15 detik saat aktif. Buku kenangan bisa dicetak ke PDF. Rekaman diputar di web.
- /studio/ mempertahankan studio pribadi dan galeri lokal versi awal.

## Batas penggunaan

Gunakan data contoh. Harga dan syarat masih ilustratif. Booking otomatis menghasilkan album uji tanpa verifikasi admin. Belum ada pembayaran, pengiriman pesan otomatis atau dashboard admin. Konfigurasi VITE_ADMIN_WA dengan nomor resmi berformat 62… sebelum build. Jika kosong, WhatsApp membuka pemilih kontak.

Tautan booking memuat akses ke data pemesan dan lampiran. Rahasiakan tautan tersebut dan tautan pemilik. Hanya bagikan QR tamu. Siapa pun dengan QR dapat mengirim dan, untuk album terbuka, melihat kiriman. Data disimpan sampai dihapus oleh operator. Sebelum penggunaan komersial siapkan autentikasi, moderasi, kebijakan retensi, kuota, cadangan, serta ketentuan dan verifikasi pembayaran yang sah.

Aset ilustrasi dan komponen Ohsnap diadaptasi dari cabang ohsnap-remix dan studio awal. Lisensi font dan ikon ada di public. Generator QR dari Kazuhiko Arase ada di lib/qr.mjs.

## Deploy ke Render

Blueprint `render.yaml` menyiapkan Node 24, web service Starter, dan disk persisten 1 GB di Singapura. Impor repo sebagai Blueprint di Render. Build menjalankan `npm ci && npm run build`, lalu server dijalankan dengan `npm start`. Disk menyimpan foto dan booking di `/var/data`. Paket Starter dan disk dapat menimbulkan biaya, jadi periksa harga yang ditampilkan Render sebelum menyetujui pembuatan layanan. Setelah deploy, gunakan URL Render untuk seluruh alur. GitHub Pages hanya menayangkan bagian statis.
