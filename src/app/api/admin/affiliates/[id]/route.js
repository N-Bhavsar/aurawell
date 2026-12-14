import { handler, json, assertSameOrigin, readJson, HttpError } from "@/lib/server/http";
import { requireAdminApi } from "@/lib/server/auth";
import { affiliateLinkSchema, affiliateLinkStatusSchema, idSchema } from "@/lib/server/validation";
import {
  deleteAffiliateLink,
  getAdminAffiliate,
  updateAffiliateLink,
} from "@/lib/server/admin-affiliates";

export const dynamic = "force-dynamic";

const patchAffiliateSchema = {
  parse(body) {
    const isStatusOnly =
      body &&
      typeof body === "object" &&
      !Array.isArray(body) &&
      Object.keys(body).length === 1 &&
      "isActive" in body;
    return isStatusOnly ? affiliateLinkStatusSchema.parse(body) : affiliateLinkSchema.parse(body);
  },
};

async function affiliateId(params) {
  const parsed = idSchema.safeParse((await params).id);
  if (!parsed.success) throw new HttpError(404, "Affiliate link not found");
  return parsed.data;
}

export const GET = handler("GET /api/admin/affiliates/[id]", async (request, { params }) => {
  await requireAdminApi(request);
  const affiliate = await getAdminAffiliate(await affiliateId(params));
  if (!affiliate) throw new HttpError(404, "Affiliate link not found");
  return json({ affiliate });
});

export const PATCH = handler("PATCH /api/admin/affiliates/[id]", async (request, { params }) => {
  assertSameOrigin(request);
  await requireAdminApi(request);
  const id = await affiliateId(params);
  const data = await readJson(request, patchAffiliateSchema);
  const affiliate = await updateAffiliateLink(id, data);
  return json({ affiliate });
});

export const DELETE = handler("DELETE /api/admin/affiliates/[id]", async (request, { params }) => {
  assertSameOrigin(request);
  await requireAdminApi(request);
  await deleteAffiliateLink(await affiliateId(params));
  return json({ ok: true, message: "Affiliate link deleted." });
});
