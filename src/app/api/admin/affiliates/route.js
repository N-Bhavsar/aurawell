import { handler, json, assertSameOrigin, readJson } from "@/lib/server/http";
import { requireAdminApi } from "@/lib/server/auth";
import { affiliateLinkSchema } from "@/lib/server/validation";
import { createAffiliateLink, listAdminAffiliates } from "@/lib/server/admin-affiliates";

export const dynamic = "force-dynamic";

export const GET = handler("GET /api/admin/affiliates", async (request) => {
  await requireAdminApi(request);
  const affiliates = await listAdminAffiliates();
  return json({ affiliates });
});

export const POST = handler("POST /api/admin/affiliates", async (request) => {
  assertSameOrigin(request);
  await requireAdminApi(request);
  const data = await readJson(request, affiliateLinkSchema);
  const affiliate = await createAffiliateLink(data);
  return json({ affiliate }, { status: 201 });
});
