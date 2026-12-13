import { handler, json, assertSameOrigin, readJson, HttpError } from "@/lib/server/http";
import { requireAdminApi } from "@/lib/server/auth";
import { idSchema, productSchema, productStatusSchema } from "@/lib/server/validation";
import { prisma } from "@/lib/server/db";
import { deleteProduct, toAdminProduct, updateProduct } from "@/lib/server/admin-products";

export const dynamic = "force-dynamic";

const STATUS_KEYS = new Set(["isActive", "isFeatured"]);
const patchProductSchema = {
  parse(body) {
    const isStatusOnly =
      body &&
      typeof body === "object" &&
      !Array.isArray(body) &&
      Object.keys(body).length > 0 &&
      Object.keys(body).every((k) => STATUS_KEYS.has(k));
    if (isStatusOnly) {
      const parsed = productStatusSchema.parse(body);
      if (parsed.isActive === false) parsed.isFeatured = false;
      return parsed;
    }
    return productSchema.parse(body);
  },
};

async function productId(params) {
  const parsed = idSchema.safeParse((await params).id);
  if (!parsed.success) throw new HttpError(404, "Product not found");
  return parsed.data;
}

export const GET = handler("GET /api/admin/products/[id]", async (request, { params }) => {
  await requireAdminApi(request);
  const product = await prisma.product.findUnique({ where: { id: await productId(params) } });
  if (!product) throw new HttpError(404, "Product not found");
  return json({ product: toAdminProduct(product) });
});

// Accepts either the full product payload from the edit form or a status-only toggle (isActive/isFeatured).
export const PATCH = handler("PATCH /api/admin/products/[id]", async (request, { params }) => {
  assertSameOrigin(request);
  await requireAdminApi(request);
  const id = await productId(params);
  const data = await readJson(request, patchProductSchema, 128 * 1024);
  const product = await updateProduct(id, data);
  return json({ product: toAdminProduct(product) });
});

export const DELETE = handler("DELETE /api/admin/products/[id]", async (request, { params }) => {
  assertSameOrigin(request);
  await requireAdminApi(request);
  const result = await deleteProduct(await productId(params));
  return json({
    ok: true,
    result,
    message: result === "deactivated" ? "This product has order history, so it was deactivated instead of deleted." : "Product deleted.",
  });
});
