import { spawn, spawnSync } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 4199;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const API = `${BASE_URL}/api`;
const SCHEMA_NAME = `test_yulius_${Date.now()}`;
const ADMIN_URL =
  process.env.TEST_DATABASE_ADMIN_URL ??
  process.env.DATABASE_URL ??
  "postgresql://yulius:yulius_dev_password@127.0.0.1:5434/yulius_studio?schema=public";
const DATABASE_URL = (() => {
  const url = new URL(ADMIN_URL);
  url.pathname = `/${SCHEMA_NAME}`;
  url.searchParams.set("schema", "public");
  return url.toString();
})();

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "yulius-be-test-"));
const uploadsDir = path.join(tempDir, "uploads");

let serverProcess: ChildProcess | null = null;
let serverLogs = "";
let checks = 0;

function assert(condition: unknown, message: string): asserts condition {
  checks += 1;
  if (!condition) {
    throw new Error(`ASSERTION GAGAL: ${message}`);
  }
}

function assertEqual<T>(actual: T, expected: T, label: string): void {
  assert(
    actual === expected,
    `${label}: diharapkan ${JSON.stringify(expected)}, didapat ${JSON.stringify(actual)}`,
  );
}

function assertDeepEqual(actual: unknown, expected: unknown, label: string): void {
  assert(
    JSON.stringify(actual) === JSON.stringify(expected),
    `${label}: diharapkan ${JSON.stringify(expected)}, didapat ${JSON.stringify(actual)}`,
  );
}

type ApiOptions = {
  method?: string;
  token?: string;
  body?: unknown;
  form?: FormData;
};

type ApiResult = {
  status: number;
  data: any;
};

async function api(
  pathname: string,
  options: ApiOptions = {},
): Promise<ApiResult> {
  const { method = "GET", token, body, form } = options;
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload: BodyInit | undefined;
  if (form) {
    payload = form;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const response = await fetch(`${API}${pathname}`, {
    method,
    headers,
    body: payload,
  });
  const text = await response.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: response.status, data };
}

async function waitForHealth(): Promise<void> {
  for (let attempt = 0; attempt < 150; attempt += 1) {
    if (serverProcess && serverProcess.exitCode !== null) {
      throw new Error(`Server berhenti lebih awal.\n${serverLogs}`);
    }
    try {
      const response = await fetch(`${API}/health`);
      if (response.ok) return;
    } catch {
      // server belum siap
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Server tidak merespons dalam batas waktu.\n${serverLogs}`);
}

async function prepareSchema(): Promise<void> {
  const admin = new (await import("pg")).default.Client({ connectionString: ADMIN_URL });
  await admin.connect();
  await admin.query(`DROP SCHEMA IF EXISTS "${SCHEMA_NAME}" CASCADE`);
  await admin.query(`CREATE SCHEMA "${SCHEMA_NAME}"`);
  await admin.end();
  const prismaBin = path.join(ROOT_DIR, "node_modules", ".bin", "prisma");
  const migrate = spawnSync(prismaBin, ["migrate", "deploy"], {
    cwd: ROOT_DIR,
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL },
  });
  if (migrate.status !== 0) {
    throw new Error("prisma migrate deploy gagal untuk schema test.");
  }
}

async function dropSchema(): Promise<void> {
  const admin = new (await import("pg")).default.Client({ connectionString: ADMIN_URL });
  await admin.connect();
  await admin.query(`DROP SCHEMA IF EXISTS "${SCHEMA_NAME}" CASCADE`);
  await admin.end();
}

function startServer(): void {
  const tsxBin = path.join(ROOT_DIR, "node_modules", ".bin", "tsx");
  serverProcess = spawn(tsxBin, ["--import", "./scripts/test-boot.ts"], {
    cwd: ROOT_DIR,
    env: {
      ...process.env,
      PORT: String(PORT),
      HOST: "127.0.0.1",
      DATABASE_URL,
      UPLOADS_DIR: uploadsDir,
      JWT_SECRET: "test-secret-yulius-studio",
      JWT_EXPIRES_IN: "1h",
      CORS_ORIGIN: "*",
      AUTO_SEED: "true",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  serverProcess.stdout?.on("data", (chunk: Buffer) => {
    serverLogs += chunk.toString();
  });
  serverProcess.stderr?.on("data", (chunk: Buffer) => {
    serverLogs += chunk.toString();
  });
}

async function stopServer(): Promise<void> {
  if (!serverProcess || serverProcess.exitCode !== null) return;
  const proc = serverProcess;
  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      proc.kill("SIGKILL");
    }, 3000);
    proc.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
    proc.kill("SIGTERM");
  });
}

function pngForm(filename: string, mime: string, bytes: Buffer): FormData {
  const form = new FormData();
  const file = new File([new Uint8Array(bytes)], filename, { type: mime });
  form.append("file", file);
  return form;
}

const ONE_PIXEL_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

async function run(): Promise<void> {
  await prepareSchema();
  startServer();
  await waitForHealth();

  // Health & produk publik
  const health = await api("/health");
  assertEqual(health.status, 200, "health status");
  assertEqual(health.data.status, "ok", "health body");

  const publicList = await api("/products");
  assertEqual(publicList.status, 200, "GET /products status");
  assertEqual(publicList.data.products.length, 12, "jumlah produk publik awal");
  assert(
    !("stock" in publicList.data.products[0]) &&
      !("status" in publicList.data.products[0]),
    "produk publik tidak boleh membocorkan stok/status",
  );
  assertEqual(publicList.data.products[0].id, "js-01", "urutan produk awal");

  // Auth admin
  const adminLogin = await api("/admin/auth/login", {
    method: "POST",
    body: { email: "admin@juliusstudio.id", password: "admin123" },
  });
  assertEqual(adminLogin.status, 200, "login admin");
  const adminToken: string = adminLogin.data.token;
  assert(Boolean(adminToken), "token admin ada");
  assertEqual(adminLogin.data.admin.email, "admin@juliusstudio.id", "email admin");
  assert(!("password_hash" in adminLogin.data.admin), "hash admin tidak bocor");

  const adminWrong = await api("/admin/auth/login", {
    method: "POST",
    body: { email: "admin@juliusstudio.id", password: "salah" },
  });
  assertEqual(adminWrong.status, 401, "login admin salah password");

  const adminNoAuth = await api("/admin/products");
  assertEqual(adminNoAuth.status, 401, "admin products tanpa token");

  const adminMe = await api("/admin/auth/me", { token: adminToken });
  assertEqual(adminMe.status, 200, "admin me");
  assertEqual(adminMe.data.admin.name, "Admin Studio Palu", "nama admin awal");

  // Dashboard awal
  const dashboard0 = await api("/admin/dashboard", { token: adminToken });
  assertEqual(dashboard0.status, 200, "dashboard status");
  assertEqual(dashboard0.data.stats.totalProducts, 12, "dashboard total produk");
  assertEqual(dashboard0.data.stats.activeProducts, 10, "dashboard produk aktif");
  assertEqual(dashboard0.data.stats.totalOrders, 8, "dashboard total order");
  assertEqual(dashboard0.data.stats.newOrders, 2, "dashboard order baru");
  assertEqual(dashboard0.data.stats.revenue, 4602000, "dashboard revenue");
  assertEqual(dashboard0.data.stats.totalCustomers, 6, "dashboard pelanggan");
  assertEqual(dashboard0.data.stats.wishlistTotal, 14, "dashboard wishlist");
  assertEqual(dashboard0.data.recentOrders.length, 5, "dashboard recent orders");
  assertEqual(dashboard0.data.lowStockProducts.length, 2, "dashboard low stock (js-05, js-11)");

  // Buat produk (js-13)
  const createProduct = await api("/admin/products", {
    method: "POST",
    token: adminToken,
    body: {
      id: "js-99",
      name: "test produk flow",
      dept: ["BY STUDIO", "WANITA"],
      category: "JAKET",
      isNew: true,
      price: 250000,
      material: "",
      description: "Produk untuk pengujian alur backend.",
      colors: [
        { name: "Hitam", hex: "#111111" },
        { name: "Putih", hex: "#FFFFFF" },
      ],
      imgMain: "https://example.com/test.jpg",
      sizes: ["M", "S"],
      stock: 5,
      status: "AKTIF",
    },
  });
  assertEqual(createProduct.status, 201, "buat produk status");
  assertEqual(createProduct.data.product.id, "js-13", "id produk baru");
  assertEqual(createProduct.data.product.name, "TEST PRODUK FLOW", "nama uppercase");
  assertEqual(createProduct.data.product.material, "100% Katun Premium", "material default");
  assertDeepEqual(createProduct.data.product.dept, ["WANITA", "BY STUDIO"], "urutan dept kanonik");
  assertDeepEqual(createProduct.data.product.sizes, ["S", "M"], "urutan size kanonik");
  assertEqual(createProduct.data.product.imgAlt, "https://example.com/test.jpg", "imgAlt default");

  const publicAfterCreate = await api("/products");
  assertEqual(publicAfterCreate.data.products.length, 13, "jumlah produk publik setelah tambah");
  assertEqual(publicAfterCreate.data.products[0].id, "js-13", "produk baru di urutan pertama");

  const invalidProduct = await api("/admin/products", {
    method: "POST",
    token: adminToken,
    body: {
      name: "X",
      dept: ["PRIA"],
      category: "TIDAK ADA",
      price: 1000,
      description: "x",
      colors: [{ name: "Hitam", hex: "#111111" }],
      imgMain: "https://example.com/x.jpg",
      sizes: ["S"],
      stock: 1,
      status: "AKTIF",
    },
  });
  assertEqual(invalidProduct.status, 400, "kategori invalid ditolak");

  // Update produk
  const updateProduct = await api("/admin/products/js-13", {
    method: "PUT",
    token: adminToken,
    body: {
      name: "TEST PRODUK FLOW EDIT",
      dept: ["WANITA", "PRIA"],
      category: "SWEATSHIRT & KAUS",
      isNew: false,
      price: 275000,
      material: "Katun Uji",
      description: "Deskripsi produk uji yang telah diperbarui.",
      colors: [{ name: "Abu", hex: "#888888" }],
      imgMain: "https://example.com/test-edit.jpg",
      imgAlt: "https://example.com/test-alt.jpg",
      sizes: ["L", "XL", "M"],
      stock: 7,
      status: "AKTIF",
    },
  });
  assertEqual(updateProduct.status, 200, "update produk status");
  assertEqual(updateProduct.data.product.price, 275000, "harga produk update");
  assertEqual(updateProduct.data.product.stock, 7, "stok produk update");
  assertEqual(updateProduct.data.product.imgAlt, "https://example.com/test-alt.jpg", "imgAlt update");
  assertDeepEqual(updateProduct.data.product.sizes, ["M", "L", "XL"], "size update kanonik");

  const updateMissing = await api("/admin/products/js-999", {
    method: "PUT",
    token: adminToken,
    body: updateProduct.data.product,
  });
  assertEqual(updateMissing.status, 404, "update produk tidak ada");

  // Produk draf (js-14) tersembunyi dari publik
  const draftProduct = await api("/admin/products", {
    method: "POST",
    token: adminToken,
    body: {
      name: "PRODUK DRAF",
      dept: ["PRIA"],
      category: "JAKET",
      isNew: false,
      price: 150000,
      material: "Katun",
      description: "Produk berstatus draf.",
      colors: [{ name: "Hitam", hex: "#111111" }],
      imgMain: "https://example.com/draft.jpg",
      sizes: ["M"],
      stock: 3,
      status: "DRAF",
    },
  });
  assertEqual(draftProduct.status, 201, "buat produk draf");
  assertEqual(draftProduct.data.product.id, "js-14", "id produk draf");

  const publicWithDraft = await api("/products");
  assertEqual(publicWithDraft.data.products.length, 13, "produk draf tidak tampil di publik");
  assert(
    publicWithDraft.data.products.every((p: { id: string }) => p.id !== "js-14"),
    "js-14 tidak ada di daftar publik",
  );
  const publicDraftDetail = await api("/products/js-14");
  assertEqual(publicDraftDetail.status, 404, "detail produk draf 404");
  const adminDraftList = await api("/admin/products", { token: adminToken });
  assertEqual(adminDraftList.data.products.length, 14, "produk draf tampil di admin");

  // Upload gambar produk
  const unauthUpload = await api("/admin/uploads/product-image", {
    method: "POST",
    form: pngForm("x.png", "image/png", ONE_PIXEL_PNG),
  });
  assertEqual(unauthUpload.status, 401, "upload tanpa token ditolak");

  const upload = await api("/admin/uploads/product-image", {
    method: "POST",
    token: adminToken,
    form: pngForm("produk.png", "image/png", ONE_PIXEL_PNG),
  });
  assertEqual(upload.status, 201, "upload gambar berhasil");
  assert(upload.data.url.startsWith("/uploads/products/"), "url upload relatif");
  const imageResponse = await fetch(`${BASE_URL}${upload.data.url}`);
  assertEqual(imageResponse.status, 200, "file upload dapat diakses");
  assert(
    (imageResponse.headers.get("content-type") ?? "").startsWith("image/png"),
    "content-type gambar sesuai",
  );

  const badUpload = await api("/admin/uploads/product-image", {
    method: "POST",
    token: adminToken,
    form: pngForm("produk.txt", "text/plain", Buffer.from("bukan gambar")),
  });
  assertEqual(badUpload.status, 400, "upload mime tidak didukung ditolak");

  const productWithUpload = await api("/admin/products/js-13", {
    method: "PUT",
    token: adminToken,
    body: {
      ...updateProduct.data.product,
      imgMain: upload.data.url,
      imgAlt: upload.data.url,
    },
  });
  assertEqual(productWithUpload.status, 200, "update produk dengan hasil upload");
  const publicUploaded = await api("/products/js-13");
  assertEqual(publicUploaded.data.product.imgMain, upload.data.url, "imgMain relatif tersimpan");

  // Registrasi pelanggan
  const shortPassword = await api("/auth/register", {
    method: "POST",
    body: {
      name: "Test Pelanggan",
      email: "test.flow@example.com",
      password: "123",
      phone: "0812",
    },
  });
  assertEqual(shortPassword.status, 400, "password pendek ditolak");

  const register = await api("/auth/register", {
    method: "POST",
    body: {
      name: "Test Pelanggan",
      email: "Test.Flow@Example.com",
      password: "rahasia123",
      phone: "0812-1111-2222",
    },
  });
  assertEqual(register.status, 201, "registrasi pelanggan");
  const newCustomer = register.data.customer;
  assertEqual(newCustomer.id, "cust-07", "id pelanggan baru");
  assertEqual(newCustomer.email, "test.flow@example.com", "email lowercase");
  assertEqual(newCustomer.status, "AKTIF", "status pelanggan baru");
  assert(!("password" in newCustomer) && !("password_hash" in newCustomer), "password tidak dikembalikan");
  const newCustomerToken: string = register.data.token;

  const duplicateRegister = await api("/auth/register", {
    method: "POST",
    body: {
      name: "Duplikat",
      email: "test.flow@example.com",
      password: "rahasia123",
    },
  });
  assertEqual(duplicateRegister.status, 409, "email duplikat ditolak");

  const newCustomerLogin = await api("/auth/login", {
    method: "POST",
    body: { email: "test.flow@example.com", password: "rahasia123" },
  });
  assertEqual(newCustomerLogin.status, 200, "login pelanggan baru");

  const loginDemo = await api("/auth/login", {
    method: "POST",
    body: { email: "pelanggan@juliusstudio.id", password: "pelanggan123" },
  });
  assertEqual(loginDemo.status, 200, "login pelanggan demo");
  const demoToken: string = loginDemo.data.token;
  assertEqual(loginDemo.data.customer.name, "Raka Pratama", "nama pelanggan demo");

  const loginInactive = await api("/auth/login", {
    method: "POST",
    body: { email: "kirana.lestari@mail.com", password: "kirana123" },
  });
  assertEqual(loginInactive.status, 403, "pelanggan nonaktif tidak bisa login");

  const meNoAuth = await api("/auth/me");
  assertEqual(meNoAuth.status, 401, "auth me tanpa token");

  // Profil pelanggan
  const profileUpdate = await api("/auth/profile", {
    method: "PUT",
    token: newCustomerToken,
    body: {
      name: "Test Pelanggan Ubah",
      phone: "0812-9999-0000",
      address: "Jl. Pengujian No. 1, Palu",
      city: "Kota Palu, Sulawesi Tengah",
    },
  });
  assertEqual(profileUpdate.status, 200, "update profil pelanggan");
  assertEqual(profileUpdate.data.customer.name, "Test Pelanggan Ubah", "nama profil berubah");
  assertEqual(profileUpdate.data.customer.address, "Jl. Pengujian No. 1, Palu", "alamat profil berubah");
  const meAfterUpdate = await api("/auth/me", { token: newCustomerToken });
  assertEqual(meAfterUpdate.data.customer.phone, "0812-9999-0000", "profil tersimpan di server");

  // Wishlist
  const wishlistNoAuth = await api("/wishlist");
  assertEqual(wishlistNoAuth.status, 401, "wishlist tanpa token");

  const demoWishlist0 = await api("/wishlist", { token: demoToken });
  assertEqual(demoWishlist0.status, 200, "wishlist demo");
  assertDeepEqual(demoWishlist0.data.productIds, ["js-02", "js-01"], "wishlist demo awal (terbaru dulu)");

  const wishAdd = await api("/wishlist/js-03", { method: "POST", token: demoToken });
  assertEqual(wishAdd.status, 201, "tambah wishlist");
  assert(wishAdd.data.productIds.includes("js-03"), "js-03 masuk wishlist");

  const wishAddDraft = await api("/wishlist/js-14", { method: "POST", token: demoToken });
  assertEqual(wishAddDraft.status, 404, "tambah wishlist produk draf 404");
  const wishAddMissing = await api("/wishlist/js-999", { method: "POST", token: demoToken });
  assertEqual(wishAddMissing.status, 404, "tambah wishlist produk tidak ada 404");

  const wishRemove = await api("/wishlist/js-01", { method: "DELETE", token: demoToken });
  assertEqual(wishRemove.status, 200, "hapus wishlist");
  assert(!wishRemove.data.productIds.includes("js-01"), "js-01 keluar wishlist");

  const demoLoginAgain = await api("/auth/login", {
    method: "POST",
    body: { email: "pelanggan@juliusstudio.id", password: "pelanggan123" },
  });
  const demoWishlistPersisted = await api("/wishlist", {
    token: demoLoginAgain.data.token,
  });
  assert(demoWishlistPersisted.data.productIds.includes("js-03"), "wishlist persist setelah login ulang");
  assert(!demoWishlistPersisted.data.productIds.includes("js-01"), "penghapusan wishlist persist");

  const merge = await api("/wishlist/merge", {
    method: "POST",
    token: newCustomerToken,
    body: { productIds: ["js-01", "js-04", "js-01", "js-99", "js-14"] },
  });
  assertEqual(merge.status, 200, "merge wishlist");
  assertDeepEqual([...merge.data.productIds].sort(), ["js-01", "js-04"], "merge hanya produk publik valid unik");

  const mergeAgain = await api("/wishlist/merge", {
    method: "POST",
    token: newCustomerToken,
    body: { productIds: ["js-04"] },
  });
  assertDeepEqual([...mergeAgain.data.productIds].sort(), ["js-01", "js-04"], "merge idempoten");

  const adminWishlists = await api("/admin/wishlists", { token: adminToken });
  assertEqual(adminWishlists.status, 200, "admin wishlists");
  assert(
    adminWishlists.data.entries.some(
      (entry: { customerEmail: string; productId: string }) =>
        entry.customerEmail === "test.flow@example.com" && entry.productId === "js-01",
    ),
    "wishlist pelanggan baru tampil di admin",
  );
  assert(
    adminWishlists.data.entries.every((entry: { id: string }) => /^wl-\d+$/.test(entry.id)),
    "format id wishlist admin",
  );

  // Checkout & pesanan
  const orderPayload = {
    customerName: "Test Pelanggan Ubah",
    customerEmail: "test.flow@example.com",
    phone: "0812-9999-0000",
    address: "Jl. Pengujian No. 1, Palu",
    region: "Kota Palu, Sulawesi Tengah",
    items: [
      {
        productId: "js-13",
        name: "NAMA PALSU",
        img: "https://evil.example/x.jpg",
        price: 1,
        qty: 2,
        color: "Hitam",
        size: "M",
      },
      { productId: "js-06", qty: 1, color: "Putih", size: "L" },
    ],
    subtotal: 1,
    shippingCost: 15000,
    shippingMethod: "",
    total: 1,
    status: "SELESAI",
    paymentMethod: "QRIS",
  };
  const createOrder = await api("/orders", {
    method: "POST",
    token: newCustomerToken,
    body: orderPayload,
  });
  assertEqual(createOrder.status, 201, "checkout order");
  const order = createOrder.data.order;
  assertEqual(order.id, "#JS-PLW-8532", "id order baru");
  assertEqual(order.status, "BARU", "status order dipaksa BARU");
  assertEqual(order.subtotal, 869000, "subtotal dihitung server");
  assertEqual(order.total, 884000, "total dihitung server");
  assertEqual(order.shippingMethod, "Kurir Instan Palu (Hari yang Sama)", "nama pengiriman default");
  assertEqual(order.items[0].name, "TEST PRODUK FLOW EDIT", "nama item dari DB");
  assertEqual(order.items[0].price, 275000, "harga item dari DB");
  assertEqual(order.items[1].name, "KEMEJA POPLIN OVERSIZE CLEAN PLACKET", "snapshot item kedua");

  const stockAfterOrder = await api("/admin/products/js-13", { token: adminToken });
  assertEqual(stockAfterOrder.data.product.stock, 5, "stok js-13 berkurang 2");
  const stockSecond = await api("/admin/products/js-06", { token: adminToken });
  assertEqual(stockSecond.data.product.stock, 31, "stok js-06 berkurang 1");

  const invalidShipping = await api("/orders", {
    method: "POST",
    body: { ...orderPayload, shippingCost: 20000 },
  });
  assertEqual(invalidShipping.status, 400, "ongkir invalid ditolak");

  const invalidPayment = await api("/orders", {
    method: "POST",
    body: { ...orderPayload, paymentMethod: "Bitcoin" },
  });
  assertEqual(invalidPayment.status, 400, "pembayaran invalid ditolak");

  const insufficient = await api("/orders", {
    method: "POST",
    body: {
      ...orderPayload,
      items: [{ productId: "js-13", qty: 6, color: "Hitam", size: "M" }],
    },
  });
  assertEqual(insufficient.status, 409, "stok tidak cukup ditolak");
  const stockAfterFail = await api("/admin/products/js-13", { token: adminToken });
  assertEqual(stockAfterFail.data.product.stock, 5, "stok tetap setelah order gagal");

  const ordersAfterFail = await api("/admin/orders", { token: adminToken });
  assertEqual(ordersAfterFail.data.orders.length, 9, "order gagal tidak tersimpan");

  const draftOrder = await api("/orders", {
    method: "POST",
    body: {
      ...orderPayload,
      items: [{ productId: "js-14", qty: 1, color: "Hitam", size: "M" }],
    },
  });
  assertEqual(draftOrder.status, 404, "order produk draf ditolak");

  const guestOrder = await api("/orders", {
    method: "POST",
    body: {
      customerName: "Tamu",
      customerEmail: "tamu@example.com",
      phone: "0812",
      address: "Alamat tamu",
      region: "Kota Palu, Sulawesi Tengah",
      items: [{ productId: "js-12", qty: 1, color: "Putih", size: "M" }],
      shippingCost: 28000,
      shippingMethod: "Reguler Nasional Indonesia",
      paymentMethod: "Bayar di Tempat (COD)",
    },
  });
  assertEqual(guestOrder.status, 201, "order tamu tanpa login");
  assertEqual(guestOrder.data.order.id, "#JS-PLW-8533", "id order tamu");
  assertEqual(guestOrder.data.order.total, 227000, "total order tamu");

  const accountOrders = await api("/account/orders", { token: newCustomerToken });
  assertEqual(accountOrders.status, 200, "riwayat pesanan pelanggan");
  assertEqual(accountOrders.data.orders.length, 1, "jumlah pesanan pelanggan baru");
  assertEqual(accountOrders.data.orders[0].id, order.id, "pesanan pelanggan baru muncul");

  const demoAccountOrders = await api("/account/orders", { token: demoToken });
  assertEqual(demoAccountOrders.data.orders.length, 2, "riwayat pesanan pelanggan demo");
  assert(
    demoAccountOrders.data.orders.every(
      (entry: { customerEmail: string }) =>
        entry.customerEmail === "pelanggan@juliusstudio.id",
    ),
    "riwayat hanya milik pelanggan sendiri",
  );

  const accountOrdersNoAuth = await api("/account/orders");
  assertEqual(accountOrdersNoAuth.status, 401, "riwayat pesanan tanpa token");

  const adminOrders = await api("/admin/orders", { token: adminToken });
  assertEqual(adminOrders.data.orders.length, 10, "total order admin setelah checkout");
  assertEqual(adminOrders.data.orders[0].id, "#JS-PLW-8533", "order terbaru di urutan pertama");

  const dashboardAfterOrder = await api("/admin/dashboard", { token: adminToken });
  assertEqual(dashboardAfterOrder.data.stats.totalOrders, 10, "dashboard total order setelah checkout");
  assertEqual(dashboardAfterOrder.data.stats.newOrders, 4, "dashboard order baru setelah checkout");
  assertEqual(dashboardAfterOrder.data.stats.revenue, 5713000, "dashboard revenue setelah checkout");
  assertEqual(dashboardAfterOrder.data.stats.totalCustomers, 7, "dashboard pelanggan setelah registrasi");
  assertEqual(dashboardAfterOrder.data.stats.totalProducts, 14, "dashboard produk setelah tambah");

  // Perubahan status pesanan & stok
  const patchNoAuth = await api(
    `/admin/orders/${encodeURIComponent("#JS-PLW-8532")}/status`,
    { method: "PATCH", body: { status: "DIPROSES" } },
  );
  assertEqual(patchNoAuth.status, 401, "ubah status order tanpa token");

  const patchInvalid = await api(
    `/admin/orders/${encodeURIComponent("#JS-PLW-8532")}/status`,
    { method: "PATCH", token: adminToken, body: { status: "LUNAS" } },
  );
  assertEqual(patchInvalid.status, 400, "status order invalid ditolak");

  const patchMissing = await api(
    `/admin/orders/${encodeURIComponent("#JS-PLW-0000")}/status`,
    { method: "PATCH", token: adminToken, body: { status: "DIPROSES" } },
  );
  assertEqual(patchMissing.status, 404, "order tidak ada saat ubah status");

  const cancelOrder = await api(
    `/admin/orders/${encodeURIComponent("#JS-PLW-8532")}/status`,
    { method: "PATCH", token: adminToken, body: { status: "DIBATALKAN" } },
  );
  assertEqual(cancelOrder.status, 200, "batalkan order");
  assertEqual(cancelOrder.data.order.status, "DIBATALKAN", "status jadi DIBATALKAN");
  const stockAfterCancel = await api("/admin/products/js-13", { token: adminToken });
  assertEqual(stockAfterCancel.data.product.stock, 7, "stok js-13 kembali setelah batal");
  const stockSecondAfterCancel = await api("/admin/products/js-06", { token: adminToken });
  assertEqual(stockSecondAfterCancel.data.product.stock, 32, "stok js-06 kembali setelah batal");

  const cancelAgain = await api(
    `/admin/orders/${encodeURIComponent("#JS-PLW-8532")}/status`,
    { method: "PATCH", token: adminToken, body: { status: "DIBATALKAN" } },
  );
  assertEqual(cancelAgain.status, 200, "batal dua kali idempoten");
  const stockIdempotent = await api("/admin/products/js-13", { token: adminToken });
  assertEqual(stockIdempotent.data.product.stock, 7, "stok tidak bertambah dua kali");

  const dashboardCancelled = await api("/admin/dashboard", { token: adminToken });
  assertEqual(dashboardCancelled.data.stats.revenue, 4602000 + 227000, "revenue tidak termasuk order dibatalkan");

  const restoreOrder = await api(
    `/admin/orders/${encodeURIComponent("#JS-PLW-8532")}/status`,
    { method: "PATCH", token: adminToken, body: { status: "DIPROSES" } },
  );
  assertEqual(restoreOrder.status, 200, "aktifkan kembali order dari batal");
  const stockAfterRestore = await api("/admin/products/js-13", { token: adminToken });
  assertEqual(stockAfterRestore.data.product.stock, 5, "stok dipotong lagi saat order aktif kembali");

  const fulfillOrder = await api(
    `/admin/orders/${encodeURIComponent("#JS-PLW-8532")}/status`,
    { method: "PATCH", token: adminToken, body: { status: "SELESAI" } },
  );
  assertEqual(fulfillOrder.status, 200, "selesaikan order");
  const stockAfterFulfill = await api("/admin/products/js-13", { token: adminToken });
  assertEqual(stockAfterFulfill.data.product.stock, 5, "stok tetap saat selesai");

  // Status pelanggan oleh admin
  const listCustomers = await api("/admin/customers", { token: adminToken });
  assertEqual(listCustomers.status, 200, "daftar pelanggan admin");
  assertEqual(listCustomers.data.customers.length, 7, "jumlah pelanggan admin");
  assert(
    listCustomers.data.customers.every(
      (customer: Record<string, unknown>) =>
        !("password" in customer) && !("password_hash" in customer),
    ),
    "daftar pelanggan tidak membocorkan password",
  );

  const deactivate = await api(`/admin/customers/${newCustomer.id}/status`, {
    method: "PATCH",
    token: adminToken,
    body: { status: "NONAKTIF" },
  });
  assertEqual(deactivate.status, 200, "nonaktifkan pelanggan");
  assertEqual(deactivate.data.customer.status, "NONAKTIF", "status pelanggan nonaktif");

  const wishlistInactive = await api("/wishlist", { token: newCustomerToken });
  assertEqual(wishlistInactive.status, 401, "token pelanggan nonaktif ditolak");
  const loginInactiveAgain = await api("/auth/login", {
    method: "POST",
    body: { email: "test.flow@example.com", password: "rahasia123" },
  });
  assertEqual(loginInactiveAgain.status, 403, "pelanggan nonaktif gagal login");

  const badStatus = await api(`/admin/customers/${newCustomer.id}/status`, {
    method: "PATCH",
    token: adminToken,
    body: { status: "BLOKIR" },
  });
  assertEqual(badStatus.status, 400, "status pelanggan invalid ditolak");

  const activate = await api(`/admin/customers/${newCustomer.id}/status`, {
    method: "PATCH",
    token: adminToken,
    body: { status: "AKTIF" },
  });
  assertEqual(activate.status, 200, "aktifkan kembali pelanggan");
  const reactivatedLogin = await api("/auth/login", {
    method: "POST",
    body: { email: "test.flow@example.com", password: "rahasia123" },
  });
  assertEqual(reactivatedLogin.status, 200, "pelanggan aktif kembali bisa login");
  assert(reactivatedLogin.data.token, "token baru setelah aktif kembali");

  // Profil & password admin
  const profileAdmin = await api("/admin/profile", {
    method: "PUT",
    token: adminToken,
    body: { name: "Admin Uji", phone: "0812-0000-9999" },
  });
  assertEqual(profileAdmin.status, 200, "update profil admin");
  assertEqual(profileAdmin.data.admin.name, "Admin Uji", "nama admin berubah");
  const meAdminUpdated = await api("/admin/auth/me", { token: adminToken });
  assertEqual(meAdminUpdated.data.admin.phone, "0812-0000-9999", "profil admin persisten");

  const wrongCurrent = await api("/admin/password", {
    method: "PUT",
    token: adminToken,
    body: { currentPassword: "salah", newPassword: "baru12345" },
  });
  assertEqual(wrongCurrent.status, 400, "password lama salah ditolak");

  const changePassword = await api("/admin/password", {
    method: "PUT",
    token: adminToken,
    body: { currentPassword: "admin123", newPassword: "baru12345" },
  });
  assertEqual(changePassword.status, 200, "ubah password admin");

  const oldAdminLogin = await api("/admin/auth/login", {
    method: "POST",
    body: { email: "admin@juliusstudio.id", password: "admin123" },
  });
  assertEqual(oldAdminLogin.status, 401, "password admin lama tidak berlaku");
  const newAdminLogin = await api("/admin/auth/login", {
    method: "POST",
    body: { email: "admin@juliusstudio.id", password: "baru12345" },
  });
  assertEqual(newAdminLogin.status, 200, "password admin baru berlaku");
  const newAdminToken: string = newAdminLogin.data.token;

  // Newsletter
  const newsletterInvalid = await api("/newsletter", {
    method: "POST",
    body: { email: "bukan-email" },
  });
  assertEqual(newsletterInvalid.status, 400, "newsletter email invalid");
  const newsletterValid = await api("/newsletter", {
    method: "POST",
    body: { email: "Newsletter@Example.com" },
  });
  assertEqual(newsletterValid.status, 201, "newsletter valid");
  const newsletterAgain = await api("/newsletter", {
    method: "POST",
    body: { email: "newsletter@example.com" },
  });
  assertEqual(newsletterAgain.status, 201, "newsletter email sama upsert");

  // Hapus produk & cascade
  await api("/wishlist/js-13", { method: "POST", token: demoLoginAgain.data.token });
  const deleteDraft = await api("/admin/products/js-14", {
    method: "DELETE",
    token: newAdminToken,
  });
  assertEqual(deleteDraft.status, 200, "hapus produk draf");
  const getDeleted = await api("/products/js-14");
  assertEqual(getDeleted.status, 404, "produk terhapus tidak ditemukan");

  const deleteMissing = await api("/admin/products/js-999", {
    method: "DELETE",
    token: newAdminToken,
  });
  assertEqual(deleteMissing.status, 404, "hapus produk tidak ada");

  const deleteOrdered = await api("/admin/products/js-13", {
    method: "DELETE",
    token: newAdminToken,
  });
  assertEqual(deleteOrdered.status, 200, "hapus produk yang punya riwayat order");

  const ordersAfterDelete = await api("/admin/orders", { token: newAdminToken });
  const historical = ordersAfterDelete.data.orders.find(
    (entry: { id: string }) => entry.id === "#JS-PLW-8532",
  );
  assert(
    historical && historical.items[0].name === "TEST PRODUK FLOW EDIT",
    "snapshot item order tetap ada setelah produk dihapus",
  );

  const wishlistAfterDelete = await api("/wishlist", {
    token: demoLoginAgain.data.token,
  });
  assert(
    !wishlistAfterDelete.data.productIds.includes("js-13"),
    "wishlist ikut terhapus saat produk dihapus",
  );

  const adminWishlistAfterDelete = await api("/admin/wishlists", {
    token: newAdminToken,
  });
  assert(
    adminWishlistAfterDelete.data.entries.every(
      (entry: { productId: string }) => entry.productId !== "js-13",
    ),
    "wishlist admin tidak memuat produk terhapus",
  );

  const dashboardFinal = await api("/admin/dashboard", { token: newAdminToken });
  assertEqual(dashboardFinal.data.stats.totalProducts, 12, "dashboard produk akhir");
  assert(
    dashboardFinal.data.lowStockProducts.every(
      (product: { id: string }) => product.id !== "js-13",
    ),
    "low stock tidak memuat produk terhapus",
  );

  // Logout tidak merusak sesi stateless
  const logout = await api("/auth/logout", { method: "POST", token: demoToken });
  assertEqual(logout.status, 200, "logout pelanggan");
  const logoutAdmin = await api("/admin/auth/logout", {
    method: "POST",
    token: newAdminToken,
  });
  assertEqual(logoutAdmin.status, 200, "logout admin");

  console.log(`Semua ${checks} pemeriksaan backend lulus.`);
}

async function main(): Promise<void> {
  try {
    await run();
  } catch (error) {
    console.error(error instanceof Error ? (error.stack ?? error.message) : error);
    if (serverLogs) {
      console.error("--- log server ---");
      console.error(serverLogs);
    }
    process.exitCode = 1;
  } finally {
    await stopServer();
    await dropSchema();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

void main();
