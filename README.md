# ISP Sales Performance

Dashboard monitoring sales ISP berbasis React, Vite, dan Supabase.

## Menjalankan lokal
1. Install Node.js versi LTS.
2. Jalankan `npm install`.
3. Salin `.env.example` menjadi `.env`.
4. Isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY` dari Supabase.
5. Jalankan `npm run dev`.

## Fitur awal
- Login menggunakan Supabase Auth.
- Dashboard ringkasan SO dan jumlah AE.
- Tambah AE dan pilih SPV serta level OJT/PRO/ELIT.
- Input SO harian.
- Ranking SO bulan berjalan.

Jangan pernah memasukkan Supabase service_role key ke aplikasi frontend.
