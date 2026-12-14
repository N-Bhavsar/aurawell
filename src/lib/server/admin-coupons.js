import "server-only";
import { revalidatePath } from "next/cache";
import { prisma } from "./db.js";
import { HttpError } from "./http.js";

export function revalidateCoupons() {
  revalidatePath("/admin/coupons");
  revalidatePath("/coupons");
}

/** Admin-facing coupon shape: minOrderAmount in rupees for the form. */
export function toAdminCoupon(c) {
  return {
    ...c,
    minOrderAmount: c.minOrderAmount / 100,
  };
}

export async function createCoupon(data) {
  const coupon = await prisma.coupon.create({ data });
  revalidateCoupons();
  return coupon;
}

export async function updateCoupon(id, data) {
  const existing = await prisma.coupon.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new HttpError(404, "Coupon not found");
  const coupon = await prisma.coupon.update({ where: { id }, data });
  revalidateCoupons();
  return coupon;
}

export async function deleteCoupon(id) {
  const existing = await prisma.coupon.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new HttpError(404, "Coupon not found");
  await prisma.coupon.delete({ where: { id } });
  revalidateCoupons();
}
