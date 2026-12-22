# IULIUS.STUDIO API — Backend

Backend REST API untuk IULIUS.STUDIO: katalog fashion, akun pelanggan/admin, wishlist, pesanan, newsletter, upload foto produk, dan dashboard admin. Dibangun dengan **Node 22 + TypeScript + Express 4**, **Prisma ORM**, dan **PostgreSQL 16**. Dijalankan juga lewat Docker Compose bersama frontend.

## Fitur

- Autentikasi JWT pelanggan & admin (bcrypt untuk password, role `customer`/`admin`).
- Registrasi pelanggan, profil, dan status aktif/nonaktif oleh admin.
- Katalog publik (tanpa stok/status) dan manajemen produk admin lengkap (departemen, ukuran, warna, gambar utama/alt, stok, status).
- Upload foto produk (`multipart/form-data`, field `file`, maks 5 MB, JPG/PNG/WEBP/GIF) ke `UPLOADS_DIR`, disajikan di `/uploads/products/...`.
- Wishlist per pelanggan + merge guest + monitoring wishlist admin.
- Checkout tamu/pelanggan: server memvalidasi & menghitung ulang harga/stok dari DB, mengurangi stok dalam transaksi, membatalkan pesanan mengembalikan stok.
- Dashboard admin: ringkasan produk, pesanan, pelanggan, wishlist, omzet (tanpa pesanan dibatalkan), low-stock, pesanan terbaru.
- Newsletter subscribe (upsert per email).

## Prasyarat

- Node.js **22+**
- PostgreSQL 16 (lokal atau container)
- npm

## Konfigurasi

Salin `.env.example` → `.env` lalu sesuaikan minimal `DATABASE_URL` dan `JWT_SECRET`:

```dotenv
PORT=4000
HOST=0.0.0.0
DATABASE_URL=postgresql://yulius:yulius_dev_password@localhost:5434/yulius_studio?schema=public
UPLOADS_DIR=uploads
JWT_SECRET=ubah-secret-ini-di-produksi
JWT_EXPIRES_IN=7d
CORS_ORIGIN=*
AUTO_SEED=true
MAX_UPLOAD_BYTES=5242880
```

## Deploy ke Render (Blueprint)

Repo ini sudah menyertakan `render.yaml`, jadi tidak perlu membuat service/env manual:

1. Push repo ini ke GitHub (`main`).
2. Buka Render Dashboard → **New → Blueprint** → pilih repo backend.
3. Klik **Apply** — Render otomatis membuat database PostgreSQL free (`iulius-studio-db`) dan web service free (`iulius-studio-api`) di region Singapore.

Konfigurasi yang otomatis diatur:

- Build: `npm ci --include=dev && npm run build`
- Start: `npm run db:migrate && npm start` (migrasi Prisma dijalankan sebelum server start)
- Health check: `/api/health`
- `DATABASE_URL` dari database Render, `JWT_SECRET` di-generate otomatis, `NODE_VERSION=22`, `AUTO_SEED=true`, `CORS_ORIGIN=*`, `MAX_UPLOAD_BYTES=5242880`.

Setelah deploy berhasil:

- Cek `https://<nama-service>.onrender.com/api/health`.
- Login admin (`admin@juliusstudio.id` / `admin123`), lalu ganti password dan set `AUTO_SEED=false` di tab Environment.
- Set `CORS_ORIGIN` ke origin frontend (mis. `https://frontend-anda.com`) setelah frontend di-deploy.
- Set `VITE_API_URL=https://<nama-service>.onrender.com/api` saat build frontend.

Catatan paket free: web service spin-down saat idle, PostgreSQL free terbatas, dan filesystem ephemeral — gambar produk yang diupload admin akan hilang saat redeploy. Untuk penyimpanan permanen gunakan Cloudinary/S3 atau Render Persistent Disk (berbayar).

## Menjalankan Lokal (tanpa Docker)

```bash
npm install
npm run db:setup      # prisma migrate deploy + seed (idempotent)
npm run dev           # tsx watch src/server.ts
```

Atau produksi:

```bash
npm run build         # prisma generate + tsc
npm start             # node dist/server.js
```

Saat start dengan `AUTO_SEED=true` dan tabel `admins` masih kosong, server otomatis menjalankan seed. Untuk database yang sudah ada, seed hanya mengisi data yang belum ada (produk/order/wishlist hanya di-seed bila tabelnya kosong; akun & pelanggan dicek per email).

## Docker (semua service)

Dari root repo (satu level di atas folder backend):

```bash
cp .env.example .env        # opsional, sesuaikan kredensial
docker compose up -d --build
```

Service yang berjalan:

| Service | Container | Port host (default) | Keterangan |
|---|---|---|---|
| PostgreSQL | `yulius-postgres` | `5434` | volume `yulius-postgres-data` |
| Backend | `yulius-backend` | `4000` | migrate `prisma migrate deploy` lalu start; volume `yulius-uploads` |
| Frontend (nginx) | `yulius-frontend` | `8080` | SPA + reverse proxy `/api/` dan `/uploads/` ke backend |

URL: frontend `http://localhost:8080`, backend health `http://localhost:4000/api/health` (langsung) atau `http://localhost:8080/api/health` (via nginx).

Build/run backend saja:

```bash
docker build -t julius-backend .
docker run -d --name julius-backend --env-file .env -p 4000:4000 julius-backend
```

## Database & ORM

- ORM: **Prisma** (`prisma/schema.prisma`). Tabel: `admins`, `customers`, `categories`, `sizes`, `departments`, `products`, `product_departments`, `product_sizes`, `product_colors`, `product_images`, `wishlists`, `orders`, `order_items`, `newsletter_subscribers`.
- Migrasi: `prisma/migrations/` (dibuat oleh `prisma migrate dev`).
- Scripts:

  - `npm run db:generate` — generate Prisma Client.
  - `npm run db:migrate` — `prisma migrate deploy` (produksi/Docker).
  - `npm run db:seed` — seed idempotent dari `src/db/seedData.ts`.
  - `npm run db:reset` — hapus database + migrasi + seed ulang (development; **destruktif**).
  - `npm run db:setup` — migrate + seed.

- Struktur kode backend: `src/lib/{db,auth,http,route}.ts`, `src/modules/<domain>/...`, `src/db/bootstrap.ts` (seed + auto-seed), `src/config/index.ts`.

## Seed & Akun

Data awal (`src/db/seedData.ts`, angkanya mengikuti data katalog bisnis asli): 1 admin, 6 pelanggan, 12 produk, 8 pesanan, 14 wishlist. Akun awal:

- Admin: `admin@juliusstudio.id` / `admin123`
- Pelanggan: `pelanggan@juliusstudio.id` / `pelanggan123` (Raka Pratama)
- Pelanggan lain: `cust-01..cust-06` di seed; `cust-06` (Kirana Lestari) berstatus NONAKTIF.

> Ganti password/JWT secret sebelum produksi. UI frontend sudah tidak menampilkan data mock/demo; akun di atas murni akun database hasil seed.

## Endpoint API

Semua respons error berbentuk `{ "message": "..." }`. Autentikasi pakai `Authorization: Bearer <token>`.

### Publik

- `GET /api/health` → `{ status: "ok", service: "yulius-studio-api" }`
- `POST /api/auth/register` `{ name, email, password, phone? }` → `201 { token, customer }`
- `POST /api/auth/login` `{ email, password }` → `{ token, customer }` (401 salah, 403 akun NONAKTIF)
- `GET /api/products` → `{ products }` (hanya non-DRAF, tanpa `stock`/`status`)
- `GET /api/products/:id` → `{ product }`
- `POST /api/orders` (opsional Bearer pelanggan) → `{ order }`; server hitung ulang harga/stok, kurangi stok; metode pengiriman 15000/28000/48000; pembayaran `Transfer Bank BCA | Transfer Bank Mandiri | QRIS | Bayar di Tempat (COD)`; status selalu `BARU`
- `POST /api/newsletter` `{ email }` → `201 { subscribed: true, email }`
- `GET /uploads/products/<file>` — file upload statis

### Pelanggan (Bearer customer)

- `GET /api/auth/me` → `{ customer }`
- `PUT /api/auth/profile` `{ name, phone, address, city }` → `{ customer }`
- `POST /api/auth/logout` → `{ success: true }`
- `GET /api/wishlist` → `{ productIds, items }`
- `POST /api/wishlist/merge` `{ productIds: string[] }`
- `POST /api/wishlist/:productId`; `DELETE /api/wishlist/:productId`
- `GET /api/account/orders` → `{ orders }` (hanya pesanan milik email pelanggan)

### Admin (Bearer admin)

- `POST /api/admin/auth/login` `{ email, password }` → `{ token, admin }`
- `GET /api/admin/auth/me`; `POST /api/admin/auth/logout`
- `PUT /api/admin/profile` `{ name, phone }`
- `PUT /api/admin/password` `{ currentPassword, newPassword }`
- `GET /api/admin/customers`; `PATCH /api/admin/customers/:id/status` `{ status: "AKTIF"|"NONAKTIF" }`
- `GET /api/admin/products`; `POST /api/admin/products`; `GET/PUT/DELETE /api/admin/products/:id` (ID produk baru `js-XX`)
- `POST /api/admin/uploads/product-image` (multipart field `file`) → `201 { url, filename, size }`
- `GET /api/admin/orders`; `PATCH /api/admin/orders/:id/status` `{ status }`
- `GET /api/admin/wishlists` → `{ entries }`
- `GET /api/admin/dashboard` → `{ stats, lowStockProducts, recentOrders }`

## Pengujian

```bash
DATABASE_URL=postgresql://yulius:yulius_dev_password@localhost:5434/yulius_studio?schema=public npm test
```

`npm test` (`tsx scripts/test-flows.ts`) membuat schema PostgreSQL sementara `test_yulius_<timestamp>`, menjalankan `prisma migrate deploy`, menyalakan server di port 4199, lalu menjalankan 166 pemeriksaan alur API (auth, katalog, upload, wishlist, checkout/stok, status pesanan, pelanggan, password admin, newsletter, cascade delete) dan membersihkan schema + folder uploads sementara setelah selesai. `TEST_DATABASE_ADMIN_URL` dapat diisi koneksi superuser bila user database tidak boleh membuat schema.

`npm run typecheck` dan `npm run build` juga tersedia. Jalankan ketiganya setelah perubahan.
