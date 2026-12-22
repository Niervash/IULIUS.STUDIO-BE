export const DEPARTMENTS = ["WANITA", "PRIA", "BY STUDIO"] as const;
export type Department = (typeof DEPARTMENTS)[number];

export const PRODUCT_CATEGORIES = [
  "JAKET",
  "SWEATSHIRT & KAUS",
  "CELANA PANJANG",
  "KEMEJA & ESSENTIALS",
] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const PRODUCT_SIZES = ["XS", "S", "M", "L", "XL"] as const;
export type ProductSize = (typeof PRODUCT_SIZES)[number];

export const PRODUCT_STATUSES = ["AKTIF", "DRAF", "HABIS"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export type ProductColor = {
  name: string;
  hex: string;
};

export type Product = {
  id: string;
  name: string;
  dept: Department[];
  category: ProductCategory;
  isNew: boolean;
  price: number;
  material: string;
  description: string;
  colors: ProductColor[];
  imgMain: string;
  imgAlt: string;
};

export type ManagedProduct = Product & {
  sizes: ProductSize[];
  stock: number;
  status: ProductStatus;
};

export type ProductInput = {
  name: string;
  dept: Department[];
  category: ProductCategory;
  isNew: boolean;
  price: number;
  material: string;
  description: string;
  colors: ProductColor[];
  imgMain: string;
  imgAlt: string;
  sizes: ProductSize[];
  stock: number;
  status: ProductStatus;
};

export type ProductRow = {
  id: string;
  name: string;
  category: string;
  is_new: number;
  price: number;
  material: string;
  description: string;
  stock: number;
  status: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
};
