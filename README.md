# Virtual Photobooth by Ohsnap

Situs statis tanpa proses build. Jalankan `python3 -m http.server 8000` dari folder ini lalu buka http://localhost:8000. Gunakan HTTPS saat hosting untuk akses kamera.

- Booth mendukung kamera dengan timer tiga detik per foto, unggahan gambar, 1–4 pose, filter, frame, pesan, dan unduhan PNG.
- Galeri menggunakan localStorage browser untuk maksimal delapan strip terbaru. Unduh foto untuk menyimpan salinan sebelum membersihkan data browser.
- Booking menghasilkan JSON lokal. Tidak ada pengiriman ke admin atau pemrosesan pembayaran.

Foto contoh di beranda merupakan ilustrasi buatan AI. Maskot dan font berasal dari cabang ohsnap-remix. Lisensi font ada di public/fonts.
