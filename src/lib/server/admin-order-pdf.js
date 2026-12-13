import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/server/auth";
import { getAdminOrder } from "@/lib/server/admin-orders";
import { env } from "@/lib/server/env";
import { HttpError } from "@/lib/server/http";
import { idSchema } from "@/lib/server/validation";

/**
 * Shared helper for admin PDF download routes (shipping bill & tax invoice).
 * Validates session, order ID, fetches order, and streams PDF with safe headers.
 */
export async function serveAdminOrderPdf(request, params, { prefix, generatePdf }) {
  await requireAdminApi(request);
  const parsed = idSchema.safeParse((await params).id);
  if (!parsed.success) throw new HttpError(404, "Order not found");

  const order = await getAdminOrder(parsed.data);
  if (!order) throw new HttpError(404, "Order not found");

  const pdfBuffer = await generatePdf(order, env.business);
  const safeOrderNumber = String(order.orderNumber || order.id).replace(/[^A-Za-z0-9_-]/g, "");

  return new NextResponse(pdfBuffer, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${prefix}-${safeOrderNumber}.pdf"`,
      "Content-Length": String(pdfBuffer.length),
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
