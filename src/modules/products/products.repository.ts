import { Prisma } from "@prisma/client";
import { prisma, withTransaction } from "../../lib/db.js";
import {
  DEPARTMENTS,
  PRODUCT_CATEGORIES,
  PRODUCT_SIZES,
  PRODUCT_STATUSES,
  type Department,
  type ManagedProduct,
  type Product,
  type ProductCategory,
  type ProductColor,
  type ProductInput,
  type ProductSize,
  type ProductStatus,
} from "./products.types.js";

const productInclude = {
  departments: { include: { departmentRef: true } },
  sizes: { include: { sizeRef: true } },
  colors: { orderBy: [{ position: "asc" }, { id: "asc" }] },
  images: { orderBy: [{ position: "asc" }, { id: "asc" }] },
} satisfies Prisma.ProductInclude;

type ProductWithRelations = Prisma.ProductGetPayload<{
  include: typeof productInclude;
}>;

type ProductDelegate = Pick<
  Prisma.TransactionClient,
  "product" | "productDepartment" | "productSize" | "productColor" | "productImage"
>;

function hydrateProduct(row: ProductWithRelations): ManagedProduct {
  const departments = [...row.departments].sort(
    (a, b) => a.departmentRef.sortOrder - b.departmentRef.sortOrder,
  );
  const sizes = [...row.sizes].sort(
    (a, b) => a.sizeRef.sortOrder - b.sizeRef.sortOrder,
  );
  const main = row.images.find((image) => image.role === "main");
  const alt = row.images.find((image) => image.role === "alt");
  return {
    id: row.id,
    name: row.name,
    dept: departments.map((entry) => entry.department as Department),
    category: row.category as ProductCategory,
    isNew: row.isNew,
    price: row.price,
    material: row.material,
    description: row.description,
    colors: row.colors.map((color) => ({ name: color.name, hex: color.hex })),
    imgMain: main?.url ?? alt?.url ?? "",
    imgAlt: alt?.url ?? main?.url ?? "",
    sizes: sizes.map((entry) => entry.size as ProductSize),
    stock: row.stock,
    status: row.status as ProductStatus,
  };
}

export function toPublicProduct(product: ManagedProduct): Product {
  return {
    id: product.id,
    name: product.name,
    dept: product.dept,
    category: product.category,
    isNew: product.isNew,
    price: product.price,
    material: product.material,
    description: product.description,
    colors: product.colors,
    imgMain: product.imgMain,
    imgAlt: product.imgAlt,
  };
}

export async function listAdminProducts(): Promise<ManagedProduct[]> {
  const rows = await prisma.product.findMany({
    include: productInclude,
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }, { id: "asc" }],
  });
  return rows.map(hydrateProduct);
}

export async function listPublicProducts(): Promise<Product[]> {
  const rows = await prisma.product.findMany({
    where: { status: { not: "DRAF" } },
    include: productInclude,
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }, { id: "asc" }],
  });
  return rows.map((row) => toPublicProduct(hydrateProduct(row)));
}

export async function findProductById(
  id: string,
): Promise<ManagedProduct | null> {
  const row = await prisma.product.findUnique({
    where: { id },
    include: productInclude,
  });
  return row ? hydrateProduct(row) : null;
}

export async function getPublicProduct(id: string): Promise<Product | null> {
  const product = await findProductById(id);
  if (!product || product.status === "DRAF") return null;
  return toPublicProduct(product);
}

async function nextProductId(tx: ProductDelegate): Promise<string> {
  const rows = await tx.product.findMany({ select: { id: true } });
  let max = 0;
  for (const row of rows) {
    const match = /^js-(\d+)$/i.exec(row.id);
    if (match) {
      const numeric = Number.parseInt(match[1], 10);
      if (Number.isFinite(numeric)) max = Math.max(max, numeric);
    }
  }
  return `js-${String(max + 1).padStart(2, "0")}`;
}

async function insertRelations(
  tx: ProductDelegate,
  productId: string,
  input: ProductInput,
): Promise<void> {
  const departments = DEPARTMENTS.filter((dept) =>
    input.dept.includes(dept),
  ).map((department) => ({ productId, department }));
  if (departments.length > 0) {
    await tx.productDepartment.createMany({ data: departments });
  }

  const sizes = PRODUCT_SIZES.filter((size) =>
    input.sizes.includes(size),
  ).map((size) => ({ productId, size }));
  if (sizes.length > 0) {
    await tx.productSize.createMany({ data: sizes });
  }

  if (input.colors.length > 0) {
    await tx.productColor.createMany({
      data: input.colors.map((color, index) => ({
        productId,
        name: color.name,
        hex: color.hex,
        position: index,
      })),
    });
  }

  const main = input.imgMain;
  const alt = input.imgAlt || input.imgMain;
  await tx.productImage.createMany({
    data: [
      { productId, url: main, alt, role: "main", position: 0 },
      { productId, url: alt, alt, role: "alt", position: 1 },
    ],
  });
}

export async function createProduct(
  input: ProductInput,
): Promise<ManagedProduct> {
  return withTransaction(async (tx) => {
    const id = await nextProductId(tx);
    const aggregate = await tx.product.aggregate({
      _min: { sortOrder: true },
    });
    const sortOrder = (aggregate._min.sortOrder ?? 0) - 1;
    const created = await tx.product.create({
      data: {
        id,
        name: input.name,
        category: input.category,
        isNew: input.isNew,
        price: input.price,
        material: input.material,
        description: input.description,
        stock: input.stock,
        status: input.status,
        sortOrder,
      },
    });
    await insertRelations(tx, created.id, input);
    const row = await tx.product.findUniqueOrThrow({
      where: { id: created.id },
      include: productInclude,
    });
    return hydrateProduct(row);
  });
}

export async function updateProduct(
  id: string,
  input: ProductInput,
): Promise<ManagedProduct | null> {
  return withTransaction(async (tx) => {
    const existing = await tx.product.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) return null;

    await tx.product.update({
      where: { id },
      data: {
        name: input.name,
        category: input.category,
        isNew: input.isNew,
        price: input.price,
        material: input.material,
        description: input.description,
        stock: input.stock,
        status: input.status,
      },
    });

    await tx.productDepartment.deleteMany({ where: { productId: id } });
    await tx.productSize.deleteMany({ where: { productId: id } });
    await tx.productColor.deleteMany({ where: { productId: id } });
    await tx.productImage.deleteMany({ where: { productId: id } });
    await insertRelations(tx, id, input);

    const row = await tx.product.findUniqueOrThrow({
      where: { id },
      include: productInclude,
    });
    return hydrateProduct(row);
  });
}

export async function deleteProduct(id: string): Promise<boolean> {
  try {
    await withTransaction(async (tx) => {
      await tx.wishlist.deleteMany({ where: { productId: id } });
      await tx.orderItem.updateMany({
        where: { productId: id },
        data: { productId: `deleted:${id}` },
      });
      await tx.product.delete({ where: { id } });
    });
    return true;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return false;
    }
    throw error;
  }
}

export { PRODUCT_CATEGORIES, PRODUCT_SIZES, PRODUCT_STATUSES, DEPARTMENTS };
export type { ProductColor };
