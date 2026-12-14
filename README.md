# Cattitude

**Your Cat's Favorite Store!**

Cattitude adalah aplikasi web toko perlengkapan kucing yang dikembangkan
sebagai proyek basis data terdistribusi. Sistem backend menggunakan
Node.js, Express, MySQL 8.0, dan Docker Compose dengan tiga shard.

## Fitur dan cakupan

-   Mengambil data pelanggan berdasarkan ID.
-   Mengambil dan menggabungkan data pelanggan dari beberapa shard
    (*scatter-gather*).
-   Menampilkan statistik jumlah pelanggan pada setiap shard.
-   Menampilkan katalog produk dan kategori.
-   Membuat pesanan dengan mekanisme transaksi terdistribusi berbasis
    **Saga**.
-   Mengelola reservasi dan pengurangan stok pada shard inventaris.

## Teknologi

-   Node.js dan Express
-   MySQL 8.0
-   Docker dan Docker Compose
-   `mysql2` untuk koneksi MySQL
-   `crc-32` untuk pemetaan pelanggan ke shard
-   `dotenv` untuk konfigurasi lingkungan
-   `autocannon` untuk pengujian performa API

## Struktur direktori

``` text
cattitude/
├── backend/
│   ├── db.js
│   ├── server.js
│   └── orderRoutes.js
├── database/
│   ├── shard1.sql
│   ├── shard2.sql
│   ├── shard3.sql
│   ├── catalog.sql
│   ├── inventory.sql
│   ├── seed-shard1.sql
│   ├── seed-shard2.sql
│   └── seed-shard3.sql
├── public/
├── docs/
├── .env.example
├── .gitignore
├── docker-compose.yml
├── package.json
└── package-lock.json
```

## Arsitektur database terdistribusi

Sistem menggunakan tiga container MySQL yang masing-masing menjadi satu
shard.

  ----------------------------------------------------------------------------
  Node             Container                        Port host Peran
  ---------------- -------------------- --------------------- ----------------
  Shard 1          `cattitude-shard1`                    3307 Data pelanggan,
                                                              pesanan, dan
                                                              item pesanan
                                                              hasil
                                                              fragmentasi

  Shard 2          `cattitude-shard2`                    3308 Data pelanggan,
                                                              pesanan, dan
                                                              item pesanan
                                                              hasil
                                                              fragmentasi

  Shard 3          `cattitude-shard3`                    3309 Data pelanggan,
                                                              pesanan, item
                                                              pesanan, serta
                                                              inventaris dan
                                                              reservasi stok
  ----------------------------------------------------------------------------

### Strategi fragmentasi dan alokasi

**Fragmentasi horizontal**

Tabel `customers`, `orders`, dan `order_items` ditempatkan pada shard
berdasarkan pelanggan. Pesanan dan item pesanan mengikuti shard tempat
data pelanggan berada. Dengan demikian, data transaksi seorang pelanggan
disimpan bersama pada shard yang sama.

Pemetaan pelanggan menggunakan CRC32:

``` text
nomor_shard = (CRC32(customer_id) mod 3) + 1
```

Implementasinya berada di `backend/db.js`. ID pelanggan diperlakukan
sebagai string saat dihitung. Data contoh yang disediakan adalah
pelanggan dengan ID `7`, `2`, dan `1`, masing-masing ditempatkan pada
Shard 1, Shard 2, dan Shard 3.

**Replikasi penuh**

Tabel `categories` dan `products` dibuat pada ketiga shard. Katalog
dapat dibaca dari salah satu shard yang aktif tanpa perlu menggabungkan
data katalog dari semua node. Pada implementasi endpoint saat ini,
katalog produk dibaca dari Shard 1.

**Alokasi khusus**

Tabel `inventory` dan `stock_reservations` hanya ditempatkan pada Shard
3. Pemisahan ini menjadikan Shard 3 sebagai node pengelola stok dan
reservasi persediaan.

### Ringkasan alokasi tabel

  -----------------------------------------------------------------------
  Tabel                   Strategi                Alokasi
  ----------------------- ----------------------- -----------------------
  `customers`             Fragmentasi horizontal  Shard 1, 2, dan 3

  `orders`                Fragmentasi horizontal  Shard 1, 2, dan 3
                          mengikuti pelanggan     

  `order_items`           Fragmentasi horizontal  Shard 1, 2, dan 3
                          mengikuti pesanan       

  `categories`            Replikasi penuh         Shard 1, 2, dan 3

  `products`              Replikasi penuh         Shard 1, 2, dan 3

  `inventory`             Alokasi khusus          Shard 3

  `stock_reservations`    Alokasi khusus          Shard 3
  -----------------------------------------------------------------------

## Menjalankan aplikasi

### Prasyarat

Pastikan perangkat telah memiliki:

-   Docker Desktop dengan WSL 2 (untuk Windows), atau Docker Engine.
-   Docker Compose.
-   Node.js dan npm.

### 1. Masuk ke direktori proyek

``` bash
cd /mnt/c/komputasi-paralel/cattitude
```

Sesuaikan lokasi direktori jika proyek berada di tempat lain.

### 2. Siapkan variabel lingkungan

Salin file contoh:

``` bash
cp .env.example .env
```

Buka `.env`, lalu sesuaikan nilainya:

``` env
MYSQL_ROOT_PASSWORD=ganti_dengan_password_sendiri
MYSQL_DATABASE=cattitude
```

Jangan unggah file `.env` yang berisi kata sandi ke repository publik.
File tersebut sudah dimasukkan ke `.gitignore`.

### 3. Pasang dependensi Node.js

``` bash
npm install
```

### 4. Jalankan tiga database

``` bash
docker compose up -d
```

Periksa status container:

``` bash
docker compose ps
```

Periksa kesiapan MySQL:

``` bash
for port in 3307 3308 3309; do
  echo "=== SHARD pada port $port ==="
  docker exec cattitude-shard$((port-3306)) \
    sh -c 'mysqladmin ping -uroot -p"$MYSQL_ROOT_PASSWORD"'
done
```

File SQL pada `database/` dipasang sebagai skrip inisialisasi MySQL.
Skrip tersebut dijalankan otomatis ketika volume database pertama kali
dibuat dan diinisialisasi. Jika volume sudah pernah diinisialisasi,
perubahan pada file SQL tidak otomatis diterapkan ke database yang
sedang ada.

### 5. Jalankan backend

``` bash
node backend/server.js
```

Secara default, backend menggunakan tiga shard dan berjalan pada:

``` text
http://localhost:3000
```

Biarkan terminal backend tetap berjalan. Gunakan terminal lain untuk
menguji endpoint.

## Endpoint API

  ------------------------------------------------------------------------
  Method                  Endpoint                 Keterangan
  ----------------------- ------------------------ -----------------------
  GET                     `/api/status`            Memeriksa status API

  GET                     `/api/customers/:id`     Mengambil satu
                                                   pelanggan dari shard
                                                   hasil pemetaan ID

  GET                     `/api/customers`         Mengambil data
                                                   pelanggan dari seluruh
                                                   shard aktif
                                                   (*scatter-gather*)

  GET                     `/api/customers/stats`   Menghitung jumlah
                                                   pelanggan pada setiap
                                                   shard aktif

  GET                     `/api/products`          Mengambil katalog
                                                   produk

  POST                    `/api/orders`            Membuat pesanan dan
                                                   menjalankan proses Saga
  ------------------------------------------------------------------------

Contoh pengujian:

``` bash
curl http://localhost:3000/api/status
curl http://localhost:3000/api/customers/7
curl http://localhost:3000/api/customers
curl http://localhost:3000/api/customers/stats
curl http://localhost:3000/api/products
```

### Contoh membuat pesanan

``` bash
curl -X POST http://localhost:3000/api/orders \
-H "Content-Type: application/json" \
-d '{
  "customer_id": "7",
  "items": [
    {
      "product_id": "prd-0001-0000-0000-000000000001",
      "quantity": 2
    }
  ]
}'
```

Sesuaikan `customer_id`, `product_id`, dan jumlah barang dengan data
yang tersedia.

## Transaksi lintas shard: Saga

Pembuatan pesanan melibatkan dua lokasi penyimpanan:

1.  Backend membuat data pesanan dan item pesanan pada shard pelanggan.
2.  Backend meminta Shard 3 untuk memesan stok dengan menambah
    `reserved_quantity` jika stok tersedia.
3.  Jika reservasi berhasil, status pesanan diperbarui dan stok fisik
    serta jumlah reservasi diperbarui pada Shard 3.
4.  Jika proses gagal, sistem menjalankan kompensasi: reservasi yang
    masih berstatus `reserved` dilepas dan pesanan ditandai `cancelled`.

Rumus stok tersedia:

``` text
stok tersedia = stock_quantity - reserved_quantity
```

Mekanisme ini merupakan **Saga dengan kompensasi**, bukan transaksi
atomik two-phase commit (2PC). Karena setiap shard memiliki transaksi
lokal masing-masing, kegagalan komunikasi atau proses pada waktu
tertentu masih dapat meninggalkan kondisi yang memerlukan pemulihan.
Implementasi dan batasan tersebut perlu diperhatikan saat mengevaluasi
konsistensi transaksi.

## Pengujian kegagalan node

Pengujian dilakukan dengan menghentikan container Shard 3:

``` bash
docker stop cattitude-shard3
```

Kemudian uji endpoint satu shard:

``` bash
curl http://localhost:3000/api/customers/7
```

Endpoint pelanggan ID `7` tetap dapat dilayani karena data tersebut
berada di Shard 1.

Uji *scatter-gather*:

``` bash
curl http://localhost:3000/api/customers
```

Pada implementasi saat ini, permintaan ini gagal jika salah satu shard
yang dibutuhkan tidak tersedia. Setelah itu, pulihkan node:

``` bash
docker start cattitude-shard3
```

Periksa kembali kesiapan MySQL dan endpoint setelah node aktif.

## Pengujian performa dengan Autocannon

Pengujian dilakukan dengan parameter:

``` bash
npx autocannon -c 20 -d 15 http://localhost:3000/api/customers/7
npx autocannon -c 20 -d 15 http://localhost:3000/api/customers
npx autocannon -c 20 -d 15 http://localhost:3000/api/products
```

Keterangan:

-   `-c 20`: menggunakan 20 koneksi bersamaan.
-   `-d 15`: durasi pengujian 15 detik.
-   Metrik yang dicatat: throughput (requests/second), latency
    rata-rata, dan latency p99.

### Ringkasan hasil pengujian

**Requests per second (RPS)**

  Endpoint                1 shard    2 shard    3 shard
  -------------------- ---------- ---------- ----------
  `/api/customers/7`     1.569,34   1.421,07   1.503,47
  `/api/customers`       1.339,07   1.118,94   1.003,94
  `/api/products`        1.291,47   1.636,47   1.416,54

**Latency rata-rata (ms)**

  Endpoint               1 shard   2 shard   3 shard
  -------------------- --------- --------- ---------
  `/api/customers/7`       12,24     13,57     12,80
  `/api/customers`         14,43     17,36     19,41
  `/api/products`          14,98     11,72     13,60

**Latency p99 (ms)**

  Endpoint               1 shard   2 shard   3 shard
  -------------------- --------- --------- ---------
  `/api/customers/7`          34        54        37
  `/api/customers`            36        41        45
  `/api/products`             58        25        39

### Catatan interpretasi benchmark

Konfigurasi 1, 2, dan 3 shard pada pengujian ini dibuat dengan membatasi
jumlah connection pool shard yang diaktifkan melalui variabel
`SHARD_COUNT`. Pemetaan pelanggan tetap menggunakan modulo 3 agar lokasi
data yang sudah ada tidak berubah.

Dengan demikian, pengujian 1 dan 2 shard merupakan simulasi penonaktifan
shard, bukan proses redistribusi data untuk membentuk topologi satu atau
dua shard yang seimbang. Endpoint *scatter-gather* hanya mengakses shard
yang aktif. Hasil benchmark ini menggambarkan kinerja konfigurasi
aplikasi yang diuji, tetapi tidak dapat dianggap sebagai perbandingan
murni kapasitas topologi 1, 2, dan 3 shard dengan distribusi data yang
setara.

## Catatan pengembangan

-   Katalog `products` dan `categories` direplikasi pada ketiga shard.
    Perubahan katalog perlu diterapkan konsisten ke seluruh shard.
-   Shard 3 menjadi lokasi khusus inventaris dan reservasi stok.
-   Endpoint *scatter-gather* membutuhkan seluruh shard yang diakses
    tersedia.
-   Transaksi Saga menggunakan kompensasi dan tidak memberikan atomicity
    global seperti 2PC.
-   Pengujian performa dipengaruhi oleh sumber daya mesin, kondisi
    container, dan distribusi data.

## Tim / Identitas proyek

Lengkapi bagian ini sesuai identitas anggota dan ketentuan pengumpulan
proyek.

-   **Nama proyek:** Cattitude
-   **Tagline:** Your Cat's Favorite Store!
-   **Repository:** isi dengan URL repository setelah dipublikasikan.
-   **Laporan PDF:** isi dengan lokasi atau tautan laporan.
-   **Video presentasi:** isi dengan tautan YouTube.
