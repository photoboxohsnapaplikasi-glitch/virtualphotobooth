# Virtual Photobooth — deployment ala LDP Oh Snap

LDP (webonline) menggunakan Vercel untuk frontend dan Supabase untuk data serta Edge Functions. Virtual Photobooth menggunakan pola yang sama, dengan aplikasi dan database terpisah. Semua media baru (foto, video, GIF, audio, sampul dan bukti) disimpan dalam bucket IDrive e2 privat. PostgreSQL menyimpan metadata, akun, booking, status pembayaran, riwayat, sesi, dan pengaturan. Alur Express/SQLite dan GitHub Pages tetap tersedia. Jangan jalankan migrasi ini pada database LDP atau database absensi.

## 1. Siapkan project baru

- Buat project Supabase khusus Virtual Photobooth (pilih region yang dekat dengan pelanggan, misalnya Singapura bila tersedia). Periksa kuota project dan biaya terlebih dahulu.
- Di IDrive e2, buat bucket privat baru khusus aplikasi. Nama yang disarankan ohsnap-virtualphotobooth bila masih tersedia. Gunakan region yang dipilih, misalnya Virginia pada akun e2 yang sudah ada. Jangan gunakan bucket lama dan jangan aktifkan akses publik.
- Buat Access Key khusus bucket ini, dengan izin baca dan tulis. Aplikasi tidak membutuhkan izin mengelola akun atau bucket lain. Catat endpoint, region, nama bucket, ID dan secret key untuk pengaturan server.
- Di Vercel buat project terpisah dari LDP, dengan repository virtualphotobooth. Gunakan paket yang mengizinkan penggunaan bisnis. Periksa kuota transfer, Supabase Edge Functions dan database. Jangan mengaktifkan layanan berbayar sebelum menyetujui biayanya.

## 2. Database dan Edge Function

Jalankan [migrasi SQL](supabase/migrations/20261231000000_virtualphotobooth.sql) pada SQL Editor project baru. Setelah migrasi, jalankan [tes database](supabase/tests/virtualphotobooth.sql) dengan data buatan. Uji ini memakai transaksi yang di-rollback. Tabel menggunakan awalan vp_, RLS, dan hanya role server yang dapat menjalankan RPC.

Deploy fungsi virtualphotobooth dari root repository dengan Supabase CLI terbaru. Pastikan project ref yang diberikan milik project **baru** ini.

    supabase functions deploy virtualphotobooth --project-ref PROJECT_REF_BARU --no-verify-jwt

Alternatif tanpa CLI: buka Edge Functions → Deploy a new function → Via Editor. Beri nama **virtualphotobooth**, ganti seluruh isi index.ts dengan [file gabungan untuk dashboard](supabase/dashboard/virtualphotobooth.ts.txt) (klik Raw, salin semuanya), lalu deploy. Pada detail fungsi ini, nonaktifkan Verify JWT/Verify JWT with legacy secret; jangan mengubah konfigurasi fungsi lain. File gabungan dibuat dari sumber yang sama dengan menjalankan node scripts/export-edge.mjs. Jangan memasukkan kredensial ke editor.

Entry point ada di supabase/functions/virtualphotobooth/index.ts. JWT gateway sengaja tidak diwajibkan karena login menggunakan kode booking dan sandi serta QR tamu publik. Fungsi tetap memeriksa cookie sesi, izin per acara, origin dan batas permintaan. Kunci server Supabase terpasang oleh platform.

Di Edge Functions → Secrets Supabase, masukkan variabel berikut. Jangan simpan credential dalam GitHub, variabel VITE_, screenshot atau chat.

| Rahasia / konfigurasi | Nilai |
| --- | --- |
| APP_ORIGINS | Origin HTTPS alamat frontend, contoh https://virtual.ohsnap.id. Pisahkan dengan koma apabila menambahkan origin HTTPS Vercel yang digunakan untuk pengujian. Tidak ada slash penutup. |
| ADMIN_EMAIL | Email admin virtual photobooth |
| ADMIN_PASSWORD | Kata sandi unik 10–128 karakter |
| IDRIVE_ENDPOINT | Origin HTTPS Region Endpoint e2, contoh https://s3.us-east-1.idrivee2.com |
| IDRIVE_REGION | Region Code akun, contoh us-east-1 |
| IDRIVE_BUCKET | Bucket privat baru yang dibuat |
| IDRIVE_ACCESS_KEY_ID | ID kunci yang hanya ditujukan untuk bucket baru |
| IDRIVE_SECRET_ACCESS_KEY | Secret key pasangan kunci di atas |

Akses kunci e2 melalui Edge Function saja. Tidak perlu mengaktifkan CORS bucket. Supabase tidak memuat file media ke PostgreSQL.

## 3. Vercel

Atur environment variable build SUPABASE_PROJECT_REF ke ref project baru (bukan URL dan bukan secret). Build command npm run build:vercel menghasilkan .vercel/output menurut Vercel Build Output API. Frontend hanya mengakses URL API relatif seperti /api/event. External rewrites meneruskan API ke fungsi Supabase dan mempertahankan cookie dalam origin frontend. Tidak ada fungsi Vercel yang mem-buffer file upload. Jika melakukan deployment dengan CLI, jalankan npm ci, npm run build:vercel dengan environment variable di atas, lalu vercel deploy --prebuilt setelah menghubungkan CLI ke project Vercel yang benar.

Setelah deploy dan HTTPS terbit, tambahkan origin pengujian yang tepat ke APP_ORIGINS. Jalankan verifikasi publik; **jangan membuka booking pelanggan** sebelum pemeriksaan lulus.

- GET /api/health harus merespons {"ok":true}. Ini hanya memeriksa koneksi database, bukan e2.
- Buka /admin, isi akun admin baru, periksa bahwa dashboard menampilkan penyimpanan IDrive e2.
- Lakukan satu booking dengan data contoh. Verifikasi cookie HttpOnly & Secure, pembaruan status melalui admin, QR serta galeri privat dan publik. Uji login ulang, reset kata sandi dan logout.
- Upload foto dan video contoh lebih dari 4,5 MB tetapi di bawah 12 MB. Uji video seek, download file, audio, GIF dan ucapan. Verifikasi bahwa rewrite meneruskan payload besar di project yang dipilih.
- Di IDrive e2, periksa objek baru di awalan virtualphotobooth/. File harus tetap privat.
- Pastikan browser tamu tidak bisa membaca aset privat, termasuk permintaan byte range.
- Tambahkan domain virtual.ohsnap.id pada project Vercel baru jika diinginkan. Gunakan record persis seperti yang ditampilkan oleh Vercel di pengelola DNS yang otoritatif (misalnya Rumahweb Clientzone). Pertahankan semua DNS lain, termasuk LDP dan absensi. Tambahkan origin domain ke secrets Supabase, dan uji lagi HTTPS, QR dan kamera.

Akses panel admin di /admin. Menu, harga, invoice, pemesan, dan album memakai data Virtual Photobooth saja. Pembayaran masih dicatat secara manual oleh admin. Tidak ada integrasi gateway pembayaran baru dalam perubahan ini. Studio pribadi menyimpan koleksi lokal di browser seperti sebelumnya.

## 4. Operasional media

Database PostgreSQL menyimpan pointer media dengan key acak, ukuran, MIME, dan identitas bucket. Jangan mengubah lokasi bucket setelah data sungguhan masuk tanpa migrasi dan pemulihan pointer yang sesuai. Buat backup terpisah untuk PostgreSQL dan bucket e2. Cadangan database hanya memuat metadata. Jika upload berhasil tetapi database gagal, objek mungkin tersisa tanpa pointer. Jangan hapus objek tanpa memeriksa pointer aktif dan backup. Tidak ada data aktual yang dipindah dari server SQLite lama atau dari bucket lain.

Pengujian lokal meliputi TypeScript, Node test untuk API lama dan Edge handler dengan RPC dan e2 tiruan, build Vercel dan demo. Pengujian SQL/PostgreSQL, cookie via rewrite produksi, kapasitas paket, dan akses akun e2 sesungguhnya harus dilakukan pada project baru setelah akses tersedia.
