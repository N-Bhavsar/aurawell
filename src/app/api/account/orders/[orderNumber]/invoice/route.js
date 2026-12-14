import { NextResponse } from "next/server";
import { handler, HttpError } from "@/lib/server/http";
import { env } from "@/lib/server/env";
import { requireUserApi } from "@/lib/server/user-auth";
import { getUserOrderForInvoice } from "@/lib/server/account";
import { generateTaxInvoicePdf } from "@/lib/server/invoice-pdf";

export const dynamic = "force-dynamic";

export const GET = handler("GET /api/account/orders/[orderNumber]/invoice", async (request, { params }) => {
  const { user } = await requireUserApi(request);
  const rawOrderNumber = String((await params).orderNumber || "").trim().toUpperCase();
  if (!/^AW[0-9A-Z]{6,20}$/.test(rawOrderNumber)) throw new HttpError(404, "Order not found");

  const order = await getUserOrderForInvoice(user, rawOrderNumber);
  const pdfBuffer = await generateTaxInvoicePdf(order, env.business);
  const safeOrderNumber = String(order.orderNumber).replace(/[^A-Za-z0-9_-]/g, "");

  return new NextResponse(pdfBuffer, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Tax-Invoice-${safeOrderNumber}.pdf"`,
      "Content-Length": String(pdfBuffer.length),
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
});
