import "server-only";
import { prisma } from "./db.js";
import { affiliateCodeSchema } from "./validation.js";
import { AFFILIATE_COOKIE_NAME, AFFILIATE_TTL_SECONDS } from "../affiliates.js";

/** Looks up an active affiliate link by raw code; returns null if invalid, missing, or inactive. */
export async function findActiveAffiliateByCode(rawCode) {
  const parsed = affiliateCodeSchema.safeParse(rawCode);
  if (!parsed.success) return null;

  return prisma.affiliateLink.findFirst({
    where: { code: parsed.data, isActive: true },
    select: { id: true, code: true, destinationPath: true },
  });
}

/** Increments the click counter for an active affiliate link. */
export async function recordAffiliateClick(id) {
  await prisma.affiliateLink.updateMany({
    where: { id, isActive: true },
    data: { clicks: { increment: 1 } },
  });
}

export function affiliateCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: AFFILIATE_TTL_SECONDS,
    secure: process.env.NODE_ENV === "production",
  };
}

export { AFFILIATE_COOKIE_NAME };
