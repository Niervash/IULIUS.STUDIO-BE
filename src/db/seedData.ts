import type { ProductStatus } from "../modules/products/products.types.js";

export const PRODUCT_SIZES = ["XS", "S", "M", "L", "XL"] as const;

export const SEED_ADMIN = {
  id: "admin-01",
  name: "Admin Studio Palu",
  email: "admin@juliusstudio.id",
  phone: "0812-0000-1234",
  password: "admin123",
};

export type SeedCustomer = {
  id: string;
  name: string;
  email: string;
  password: string;
  phone: string;
  address: string;
  city: string;
  joinedAt: string;
  status: "AKTIF" | "NONAKTIF";
};

export const SEED_CUSTOMERS: SeedCustomer[] = [
  {
    id: "cust-01",
    name: "Raka Pratama",
    email: "pelanggan@juliusstudio.id",
    password: "pelanggan123",
    phone: "0812-3456-7890",
    address: "Jl. Moh. Hatta No. 18, Palu Timur",
    city: "Kota Palu, Sulawesi Tengah",
    joinedAt: "2025-11-02",
    status: "AKTIF",
  },
  {
    id: "cust-02",
    name: "Nadia Anindya",
    email: "nadia.anindya@mail.com",
    password: "nadia123",
    phone: "0852-4410-2288",
    address: "Jl. Basuki Rahmat No. 42, Palu Selatan",
    city: "Kota Palu, Sulawesi Tengah",
    joinedAt: "2025-12-14",
    status: "AKTIF",
  },
  {
    id: "cust-03",
    name: "Bagas Saputra",
    email: "bagas.saputra@mail.com",
    password: "bagas123",
    phone: "0821-7788-9012",
    address: "Perumahan Citraland Blok C2, Poboya",
    city: "Kota Palu, Sulawesi Tengah",
    joinedAt: "2026-01-08",
    status: "AKTIF",
  },
  {
    id: "cust-04",
    name: "Salsabila Yusuf",
    email: "salsa.yusuf@mail.com",
    password: "salsa123",
    phone: "0813-5566-1204",
    address: "Jl. Dewi Sartika No. 7, Donggala",
    city: "Sigi / Donggala / Parigi Moutong",
    joinedAt: "2026-02-21",
    status: "AKTIF",
  },
  {
    id: "cust-05",
    name: "Dimas Kurniawan",
    email: "dimas.kurniawan@mail.com",
    password: "dimas123",
    phone: "0896-2031-4477",
    address: "Jl. A.Yani No. 90, Makassar",
    city: "Sulawesi (Makassar, Manado, Kendari)",
    joinedAt: "2026-03-30",
    status: "AKTIF",
  },
  {
    id: "cust-06",
    name: "Kirana Lestari",
    email: "kirana.lestari@mail.com",
    password: "kirana123",
    phone: "0819-8700-6655",
    address: "Jl. Kemang Raya No. 12, Jakarta Selatan",
    city: "DKI Jakarta / Jawa / Sumatera",
    joinedAt: "2026-05-17",
    status: "NONAKTIF",
  },
];

export type SeedProduct = {
  id: string;
  name: string;
  dept: string[];
  category: string;
  isNew: boolean;
  price: number;
  material: string;
  description: string;
  colors: Array<{ name: string; hex: string }>;
  imgMain: string;
  imgAlt: string;
};

export const SEED_PRODUCTS: SeedProduct[] = [
  {
    id: "js-01",
    name: "JAKET RITSLETING TUDUNG BOXY",
    dept: ["PRIA", "BY STUDIO"],
    category: "JAKET",
    isNew: true,
    price: 499000,
    material: "100% Katun Kanvas Terstruktur 360 GSM",
    description:
      "Jaket boxy berpotongan bersih dengan ritsleting logam tonal, tudung terstruktur, dan proporsi bahu jatuh modern.",
    colors: [
      { name: "Hitam Pekat", hex: "#111111" },
      { name: "Abu Arang", hex: "#3A3A3A" },
    ],
    imgMain:
      "https://images.pexels.com/photos/7626831/pexels-photo-7626831.jpeg?auto=compress&cs=tinysrgb&w=900",
    imgAlt:
      "https://images.pexels.com/photos/33951386/pexels-photo-33951386.jpeg?auto=compress&cs=tinysrgb&w=900",
  },
  {
    id: "js-02",
    name: "CELANA PANJANG WIDE-LEG DOUBLE PLEAT",
    dept: ["PRIA", "WANITA", "BY STUDIO"],
    category: "CELANA PANJANG",
    isNew: true,
    price: 389000,
    material: "Twill Halus Bernapas 290 GSM",
    description:
      "Celana panjang tailored dengan dua lipit depan dalam yang jatuh lurus sempurna di atas sneakers maupun sepatu formal.",
    colors: [
      { name: "Hitam", hex: "#111111" },
      { name: "Abu Muda", hex: "#B8B8B8" },
      { name: "Putih Tulang", hex: "#EAE8E3" },
    ],
    imgMain:
      "https://images.pexels.com/photos/32819862/pexels-photo-32819862.jpeg?auto=compress&cs=tinysrgb&w=900",
    imgAlt:
      "https://images.pexels.com/photos/17122646/pexels-photo-17122646.jpeg?auto=compress&cs=tinysrgb&w=900",
  },
  {
    id: "js-03",
    name: "SWETER RAJUT KERAH HENLEY MINIMAL",
    dept: ["PRIA", "BY STUDIO"],
    category: "SWEATSHIRT & KAUS",
    isNew: true,
    price: 349000,
    material: "100% Katun Rajut Halus 280 GSM",
    description:
      "Sweter rajut lengan panjang dengan bukaan kancing henley bersih dan tekstur lembut yang sejuk dipakai harian.",
    colors: [
      { name: "Hitam", hex: "#111111" },
      { name: "Putih Bersih", hex: "#F5F5F5" },
      { name: "Abu Melange", hex: "#8A8A8A" },
    ],
    imgMain:
      "https://images.pexels.com/photos/34582212/pexels-photo-34582212.jpeg?auto=compress&cs=tinysrgb&w=900",
    imgAlt:
      "https://images.pexels.com/photos/33951343/pexels-photo-33951343.jpeg?auto=compress&cs=tinysrgb&w=900",
  },
  {
    id: "js-04",
    name: "BLAZER OVERSIZE KANCING DUA BARIS",
    dept: ["PRIA", "WANITA", "BY STUDIO"],
    category: "JAKET",
    isNew: true,
    price: 629000,
    material: "Suiting Viscose-Katun Ringan",
    description:
      "Blazer siluet santai kontemporer dengan kerah tajam, kancing dua baris tonal, dan konstruksi ringan untuk iklim tropis.",
    colors: [
      { name: "Hitam", hex: "#111111" },
      { name: "Charcoal", hex: "#2C2C2C" },
    ],
    imgMain:
      "https://images.pexels.com/photos/10130312/pexels-photo-10130312.jpeg?auto=compress&cs=tinysrgb&w=900",
    imgAlt:
      "https://images.pexels.com/photos/7936206/pexels-photo-7936206.jpeg?auto=compress&cs=tinysrgb&w=900",
  },
  {
    id: "js-05",
    name: "KAUS OVERSIZE KAPSUL JULES-01",
    dept: ["PRIA", "WANITA", "BY STUDIO"],
    category: "SWEATSHIRT & KAUS",
    isNew: true,
    price: 219000,
    material: "Katun Combed Open-Weave 275 GSM",
    description:
      "Kaus boxy edisi terbatas menampilkan grafis vektor maskot retro-futuristik JULES-01 di bagian belakang dan logo mikro di dada.",
    colors: [
      { name: "Putih Studio", hex: "#F4F4F4" },
      { name: "Hitam", hex: "#111111" },
    ],
    imgMain:
      "https://images.pexels.com/photos/29410816/pexels-photo-29410816.jpeg?auto=compress&cs=tinysrgb&w=900",
    imgAlt:
      "https://images.pexels.com/photos/17343606/pexels-photo-17343606.jpeg?auto=compress&cs=tinysrgb&w=900",
  },
  {
    id: "js-06",
    name: "KEMEJA POPLIN OVERSIZE CLEAN PLACKET",
    dept: ["PRIA", "WANITA"],
    category: "KEMEJA & ESSENTIALS",
    isNew: false,
    price: 319000,
    material: "100% Katun Poplin Padat 195 GSM",
    description:
      "Kemeja poplin berpotongan longgar dengan plaket kancing tersembunyi untuk tampilan minimalis eksekutif maupun kasual.",
    colors: [
      { name: "Putih", hex: "#FFFFFF" },
      { name: "Abu Es", hex: "#D6D8DC" },
    ],
    imgMain:
      "https://images.pexels.com/photos/3062612/pexels-photo-3062612.jpeg?auto=compress&cs=tinysrgb&w=900",
    imgAlt:
      "https://images.pexels.com/photos/694463/pexels-photo-694463.jpeg?auto=compress&cs=tinysrgb&w=900",
  },
  {
    id: "js-07",
    name: "CELANA CARPENTER STRAIGHT FIT",
    dept: ["PRIA"],
    category: "CELANA PANJANG",
    isNew: false,
    price: 369000,
    material: "Katun Drill Kompak 320 GSM",
    description:
      "Celana berpotongan lurus bersih dengan detail jahitan arsitektural tanpa dekorasi berlebih.",
    colors: [
      { name: "Abu Batu", hex: "#CFCBC4" },
      { name: "Hitam", hex: "#111111" },
    ],
    imgMain:
      "https://images.pexels.com/photos/7646485/pexels-photo-7646485.jpeg?auto=compress&cs=tinysrgb&w=900",
    imgAlt:
      "https://images.pexels.com/photos/17122657/pexels-photo-17122657.jpeg?auto=compress&cs=tinysrgb&w=900",
  },
  {
    id: "js-08",
    name: "SWEATSHIRT KERAH POLO LAYERED",
    dept: ["PRIA", "WANITA", "BY STUDIO"],
    category: "SWEATSHIRT & KAUS",
    isNew: true,
    price: 399000,
    material: "French Terry Katun Lembut 330 GSM",
    description:
      "Sweatshirt kerah polo dengan aksen lengan berlapis yang memberikan dimensi streetwear modern seketika.",
    colors: [
      { name: "Abu Muda", hex: "#D8D8D8" },
      { name: "Hitam", hex: "#111111" },
    ],
    imgMain:
      "https://images.pexels.com/photos/5895944/pexels-photo-5895944.jpeg?auto=compress&cs=tinysrgb&w=900",
    imgAlt:
      "https://images.pexels.com/photos/8973457/pexels-photo-8973457.jpeg?auto=compress&cs=tinysrgb&w=900",
  },
  {
    id: "js-09",
    name: "KEMEJA KERAH TERBUKA RELAXED DRAPE",
    dept: ["PRIA", "BY STUDIO"],
    category: "KEMEJA & ESSENTIALS",
    isNew: false,
    price: 289000,
    material: "Campuran Katun-Rayon Sejuk",
    description:
      "Kemeja lengan pendek kerah terbuka dengan jatuhan kain fluida yang dirancang untuk cuaca pesisir Palu.",
    colors: [
      { name: "Hitam", hex: "#111111" },
      { name: "Merah Marun", hex: "#8A1C22" },
    ],
    imgMain:
      "https://images.pexels.com/photos/7946105/pexels-photo-7946105.jpeg?auto=compress&cs=tinysrgb&w=900",
    imgAlt:
      "https://images.pexels.com/photos/17250401/pexels-photo-17250401.jpeg?auto=compress&cs=tinysrgb&w=900",
  },
  {
    id: "js-10",
    name: "JAKET BOMBER MINIMALIS KERAH TINGGI",
    dept: ["WANITA", "PRIA"],
    category: "JAKET",
    isNew: true,
    price: 529000,
    material: "Nilon-Katun Matte Tahan Angin",
    description:
      "Jaket bomber berpotongan cropped modern dengan permukaan matte halus dan siluet lengan bervolume.",
    colors: [
      { name: "Hitam", hex: "#111111" },
      { name: "Olive Gelap", hex: "#3B4238" },
    ],
    imgMain:
      "https://images.pexels.com/photos/35555688/pexels-photo-35555688.jpeg?auto=compress&cs=tinysrgb&w=900",
    imgAlt:
      "https://images.pexels.com/photos/33951353/pexels-photo-33951353.jpeg?auto=compress&cs=tinysrgb&w=900",
  },
  {
    id: "js-11",
    name: "CELANA TAILORED HIGH-WAIST FLUID",
    dept: ["WANITA", "BY STUDIO"],
    category: "CELANA PANJANG",
    isNew: true,
    price: 379000,
    material: "Woven Crepe-Twill Halus",
    description:
      "Celana high-waist siluet memanjang dengan garis lipit vertikal bersih yang memberikan kesan jenjang dan elegan.",
    colors: [
      { name: "Hitam", hex: "#111111" },
      { name: "Putih Gading", hex: "#F0EDE6" },
    ],
    imgMain:
      "https://images.pexels.com/photos/30289399/pexels-photo-30289399.jpeg?auto=compress&cs=tinysrgb&w=900",
    imgAlt:
      "https://images.pexels.com/photos/17893873/pexels-photo-17893873.jpeg?auto=compress&cs=tinysrgb&w=900",
  },
  {
    id: "js-12",
    name: "SET RIB TANK & KAUS HARIAN ESSENTIALS",
    dept: ["WANITA", "PRIA"],
    category: "KEMEJA & ESSENTIALS",
    isNew: false,
    price: 199000,
    material: "Katun Rib Organik 2x2 250 GSM",
    description:
      "Fondasi pakaian harian berpotongan presisi yang nyaman dipakai sendiri maupun sebagai lapisan dalam.",
    colors: [
      { name: "Putih", hex: "#FFFFFF" },
      { name: "Hitam", hex: "#111111" },
      { name: "Abu Muda", hex: "#CCCCCC" },
    ],
    imgMain:
      "https://images.pexels.com/photos/12579270/pexels-photo-12579270.jpeg?auto=compress&cs=tinysrgb&w=900",
    imgAlt:
      "https://images.pexels.com/photos/7936441/pexels-photo-7936441.jpeg?auto=compress&cs=tinysrgb&w=900",
  },
];

export const SEED_STOCKS = [18, 24, 14, 9, 0, 32, 21, 12, 7, 26, 0, 15];

export const SEED_PRODUCT_RECORDS = SEED_PRODUCTS.map((product, index) => {
  const stock = SEED_STOCKS[index] ?? 10;
  const status: ProductStatus = stock === 0 ? "HABIS" : "AKTIF";
  return {
    ...product,
    sizes: [...PRODUCT_SIZES],
    stock,
    status,
    sortOrder: index,
  };
});

export type SeedOrder = {
  id: string;
  customerName: string;
  customerEmail: string;
  phone: string;
  address: string;
  region: string;
  items: Array<{
    productId: string;
    qty: number;
    size?: string;
    color?: string;
  }>;
  shippingCost: number;
  shippingMethod: string;
  status: string;
  createdAt: string;
  paymentMethod: string;
};

export const SEED_ORDERS: SeedOrder[] = [
  {
    id: "#JS-PLW-8421",
    customerName: "Raka Pratama",
    customerEmail: "pelanggan@juliusstudio.id",
    phone: "0812-3456-7890",
    address: "Jl. Moh. Hatta No. 18, Palu Timur, Kota Palu 94111",
    region: "Kota Palu, Sulawesi Tengah",
    items: [
      { productId: "js-01", qty: 1, size: "L", color: "Hitam" },
      { productId: "js-05", qty: 1, size: "M", color: "Hitam" },
    ],
    shippingCost: 15000,
    shippingMethod: "Kurir Instan Palu (Hari yang Sama)",
    status: "DIKIRIM",
    createdAt: "2026-12-19T09:20:00.000Z",
    paymentMethod: "Transfer Bank BCA",
  },
  {
    id: "#JS-PLW-8390",
    customerName: "Raka Pratama",
    customerEmail: "pelanggan@juliusstudio.id",
    phone: "0812-3456-7890",
    address: "Jl. Moh. Hatta No. 18, Palu Timur, Kota Palu 94111",
    region: "Kota Palu, Sulawesi Tengah",
    items: [{ productId: "js-02", qty: 1, size: "M", color: "Hitam" }],
    shippingCost: 15000,
    shippingMethod: "Kurir Instan Palu (Hari yang Sama)",
    status: "SELESAI",
    createdAt: "2026-11-28T05:10:00.000Z",
    paymentMethod: "QRIS",
  },
  {
    id: "#JS-PLW-8520",
    customerName: "Nadia Anindya",
    customerEmail: "nadia.anindya@mail.com",
    phone: "0852-4410-2288",
    address: "Jl. Basuki Rahmat No. 42, Palu Selatan 94231",
    region: "Kota Palu, Sulawesi Tengah",
    items: [
      { productId: "js-11", qty: 1, size: "S", color: "Abu Muda" },
      { productId: "js-12", qty: 1, size: "M", color: "Hitam" },
    ],
    shippingCost: 28000,
    shippingMethod: "Reguler Nasional Indonesia",
    status: "BARU",
    createdAt: "2026-12-21T13:45:00.000Z",
    paymentMethod: "Transfer Bank Mandiri",
  },
  {
    id: "#JS-PLW-8514",
    customerName: "Bagas Saputra",
    customerEmail: "bagas.saputra@mail.com",
    phone: "0821-7788-9012",
    address: "Perumahan Citraland Blok C2, Poboya 94111",
    region: "Kota Palu, Sulawesi Tengah",
    items: [
      { productId: "js-10", qty: 1, size: "L", color: "Hitam" },
      { productId: "js-07", qty: 1, size: "L", color: "Hitam" },
    ],
    shippingCost: 15000,
    shippingMethod: "Kurir Instan Palu (Hari yang Sama)",
    status: "DIPROSES",
    createdAt: "2026-12-21T03:30:00.000Z",
    paymentMethod: "Transfer Bank BCA",
  },
  {
    id: "#JS-PLW-8498",
    customerName: "Salsabila Yusuf",
    customerEmail: "salsa.yusuf@mail.com",
    phone: "0813-5566-1204",
    address: "Jl. Dewi Sartika No. 7, Donggala 94351",
    region: "Sigi / Donggala / Parigi Moutong",
    items: [{ productId: "js-04", qty: 1, size: "M", color: "Hitam" }],
    shippingCost: 28000,
    shippingMethod: "Reguler Nasional Indonesia",
    status: "DIKIRIM",
    createdAt: "2026-12-18T08:00:00.000Z",
    paymentMethod: "Transfer Bank Mandiri",
  },
  {
    id: "#JS-PLW-8481",
    customerName: "Dimas Kurniawan",
    customerEmail: "dimas.kurniawan@mail.com",
    phone: "0896-2031-4477",
    address: "Jl. A. Yani No. 90, Makassar 90111",
    region: "Sulawesi (Makassar, Manado, Kendari)",
    items: [
      { productId: "js-08", qty: 1, size: "L", color: "Hitam" },
      { productId: "js-06", qty: 1, size: "L", color: "Hitam" },
    ],
    shippingCost: 48000,
    shippingMethod: "Express Air Cargo",
    status: "SELESAI",
    createdAt: "2026-12-10T02:15:00.000Z",
    paymentMethod: "Transfer Bank BCA",
  },
  {
    id: "#JS-PLW-8460",
    customerName: "Kirana Lestari",
    customerEmail: "kirana.lestari@mail.com",
    phone: "0819-8700-6655",
    address: "Jl. Kemang Raya No. 12, Jakarta Selatan 12730",
    region: "DKI Jakarta / Jawa / Sumatera",
    items: [
      { productId: "js-03", qty: 1, size: "S", color: "Putih Bersih" },
    ],
    shippingCost: 28000,
    shippingMethod: "Reguler Nasional Indonesia",
    status: "DIBATALKAN",
    createdAt: "2026-12-05T11:40:00.000Z",
    paymentMethod: "QRIS",
  },
  {
    id: "#JS-PLW-8531",
    customerName: "Nadia Anindya",
    customerEmail: "nadia.anindya@mail.com",
    phone: "0852-4410-2288",
    address: "Jl. Basuki Rahmat No. 42, Palu Selatan 94231",
    region: "Kota Palu, Sulawesi Tengah",
    items: [
      { productId: "js-09", qty: 1, size: "M", color: "Hitam" },
      { productId: "js-05", qty: 1, size: "M", color: "Hitam" },
    ],
    shippingCost: 15000,
    shippingMethod: "Kurir Instan Palu (Hari yang Sama)",
    status: "BARU",
    createdAt: "2026-12-22T01:05:00.000Z",
    paymentMethod: "Bayar di Tempat (COD)",
  },
];

export const SEED_WISHLISTS: Array<{
  email: string;
  productId: string;
  addedAt: string;
}> = [
  { email: "pelanggan@juliusstudio.id", productId: "js-01", addedAt: "2026-12-08" },
  { email: "nadia.anindya@mail.com", productId: "js-11", addedAt: "2026-12-19" },
  { email: "nadia.anindya@mail.com", productId: "js-03", addedAt: "2026-12-20" },
  { email: "nadia.anindya@mail.com", productId: "js-12", addedAt: "2026-12-21" },
  { email: "bagas.saputra@mail.com", productId: "js-01", addedAt: "2026-12-14" },
  { email: "bagas.saputra@mail.com", productId: "js-10", addedAt: "2026-12-15" },
  { email: "salsa.yusuf@mail.com", productId: "js-04", addedAt: "2026-12-11" },
  { email: "salsa.yusuf@mail.com", productId: "js-02", addedAt: "2026-12-12" },
  { email: "salsa.yusuf@mail.com", productId: "js-06", addedAt: "2026-12-16" },
  { email: "dimas.kurniawan@mail.com", productId: "js-08", addedAt: "2026-12-09" },
  { email: "dimas.kurniawan@mail.com", productId: "js-07", addedAt: "2026-12-10" },
  { email: "kirana.lestari@mail.com", productId: "js-05", addedAt: "2026-12-04" },
  { email: "kirana.lestari@mail.com", productId: "js-03", addedAt: "2026-12-06" },
  { email: "pelanggan@juliusstudio.id", productId: "js-02", addedAt: "2026-12-17" },
];
