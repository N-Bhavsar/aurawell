import { handler, json } from "@/lib/server/http";
import { requireUserApi } from "@/lib/server/user-auth";
import { listUserOrders } from "@/lib/server/account";

export const dynamic = "force-dynamic";

export const GET = handler("GET /api/account/orders", async (request) => {
  const { user } = await requireUserApi(request);
  const orders = await listUserOrders(user);
  return json({ orders });
});
