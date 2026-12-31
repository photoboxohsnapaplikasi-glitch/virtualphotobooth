# Virtual Photobooth by Ohsnap

Aplikasi React dengan server Express dan SQLite, untuk Node.js 24. Satu server melayani beranda, buku tamu, dashboard pemesan, dan panel admin. GitHub Pages menyediakan pratinjau statis.

## Backend VPS Oh Snap

Lihat [instalasi, HTTPS, pencadangan dan pemulihan di VPS](VPS.md). Docker Compose mengaktifkan booking langsung. Jalankan satu instans aplikasi untuk satu volume SQLite. Endpoint kesehatan tersedia di `/healthz`.

## Menjalankan server

Jalankan `npm ci`, `npm run check`, `npm test`, lalu `npm run build`. Tetapkan variabel lingkungan di server, kemudian jalankan `npm start`. Untuk pengembangan, `npm run dev` menjalankan build dan memulai server. Kunjungi http://localhost:3000. Gunakan HTTPS agar kamera dan mikrofon berfungsi di HP.

| Variabel | Kegunaan |
|---|---|
| ADMIN_EMAIL dan ADMIN_PASSWORD | Akun admin. Gunakan kata sandi unik minimal 10 karakter. Tanpa keduanya akses admin dinonaktifkan. |
| DATA_DIR | Direktori persisten SQLite untuk data akun, pesanan, dan salinan lokal berkas. Default ./data. Letakkan di luar folder publik. |
| BOOKING_MODE | Nilai bawaan simulation. Gunakan live untuk booking nyata dengan ADMIN_EMAIL, ADMIN_PASSWORD dan DATA_DIR. |
| HOST | Alamat untuk mendengarkan koneksi. Gunakan 127.0.0.1 untuk uji lokal. |
| TRUST_PROXY | Isi 1 hanya jika aplikasi berada di belakang satu proxy tepercaya. |
| BACKUP_DIR dan BACKUP_KEEP | Lokasi snapshot dan jumlah salinan terbaru untuk npm run backup. Tanpa batas jumlah, salinan lama dipertahankan. |
| PORT | Port server. Default 3000. |
| APP_ORIGIN | Opsional bila reverse proxy mengubah Host. Isi origin HTTPS tepercaya tanpa garis miring penutup. |
| NODE_ENV | Gunakan production di hosting HTTPS. |
| VITE_ADMIN_WA | Nomor WhatsApp publik bawaan, format 62…, dapat diatur juga dari dashboard admin. |

Masukkan rahasia melalui pengaturan hosting. Jangan taruh rahasia dalam variabel VITE_ atau dalam repo.

## Empat alur

1. Di /booking pemesan memilih paket, mengisi data dan desain, membuat kata sandi, lalu menerima kode booking. Mode simulasi memakai gambar bukti contoh. Dalam mode live, admin mengonfirmasi booking dan mencatat pembayaran manual. Tidak ada penagihan atau verifikasi bank otomatis.
2. Pemesan masuk di /login dengan kode booking dan kata sandi. Setiap booking memiliki satu akun. Cetak QR, unduh hasil, putar rekaman, atau baca pesan. Bagikan hanya QR atau tautan tamu.
3. Tamu membuka /acara?id=… dari QR, memilih Mulai, lalu mengirim foto, video, pesan suara, GIF atau catatan. Pada mode live, kiriman baru dibuka saat status Dikonfirmasi. Galeri baru privat secara default. Tamu di galeri terbuka bisa melihat kiriman lain. Album privat lama yang sudah memakai tautan pemilik tetap mengenali tautan tersebut.
4. Admin masuk di /admin. Menu Pemasukan menjumlahkan nominal kumulatif yang dicatat manual pada tiap pesanan. Perubahan harga berlaku untuk pesanan baru. Menu Akun pemesan dapat mengaktifkan, menonaktifkan, atau mengatur ulang kata sandi. Untuk pesanan versi lama, atur dahulu kata sandi pemesan. Pemilik akun yang dinonaktifkan atau direset harus masuk lagi.

Demo /demo berlangsung 15 menit di tab saat ini. /studio/ membuka studio pribadi dan galeri lokal.

## IDrive.com

Untuk salinan cloud langsung, gunakan IDrive e2 dengan bucket privat. Di server, isi kelima variabel `IDRIVE_ENDPOINT` (HTTPS dari konsol e2), `IDRIVE_REGION`, `IDRIVE_BUCKET`, `IDRIVE_ACCESS_KEY_ID`, dan `IDRIVE_SECRET_ACCESS_KEY`. Gunakan kunci yang hanya boleh menulis ke awalan ohsnap/ di bucket tujuan. Mulai ulang layanan. Uji sebuah kiriman dan periksa folder di konsol e2.

Jika memakai IDrive Backup biasa, jalankan aplikasi pada host dengan klien IDrive. Arahkan `IDRIVE_SYNC_DIR` ke folder persisten di luar direktori publik dan sertakan folder tersebut dalam jadwal pencadangan IDrive. Aplikasi hanya dapat memverifikasi penulisan ke folder. Klien IDrive menangani transfer cloud secara terpisah.

Gunakan satu metode. Tanpa konfigurasi, kiriman disimpan di SQLite. Jika e2 dikonfigurasi, aplikasi menunggu unggahan berhasil sebelum mengonfirmasi kiriman. Salinan tersusun di ohsnap/<id acara>/ dengan berkas media dan JSON untuk pengirim serta catatan. Pengaturan berlaku untuk kiriman tamu baru. Foto sampul, bukti, akun, dan database tetap berada di disk server. Siapkan cadangan database terpisah dan sesuaikan kapasitas disk dengan pemakaian.

## Publikasi

Blueprint render.yaml menjalankan satu Web Service Starter dan disk persisten 1 GB di Singapura. Layanan ini berbayar. Masukkan ADMIN_EMAIL dan ADMIN_PASSWORD melalui Render. Gunakan URL server untuk booking, login, QR, dan pengaturan. Sebelum acara sungguhan, sesuaikan kebijakan penyimpanan, ketentuan, dan kontak.

Jalankan `npm run pages` untuk membangun ulang docs dari kode sumber. Jika server publik sudah aktif, tetapkan VITE_APP_URL ke origin HTTPS server sebelum menjalankan perintah itu. Tanpa server, Pages menyediakan demo, contoh dashboard, dan konsultasi WhatsApp. Perubahan dashboard admin tampil di beranda server.

Foto utama merupakan ilustrasi AI. Foto pendamping berasal dari aset Ohsnap di repo. Font Cormorant Garamond, DM Sans, dan Italianno menggunakan SIL OFL. Ikon Lucide dan pustaka QR menyertakan lisensi masing-masing.
