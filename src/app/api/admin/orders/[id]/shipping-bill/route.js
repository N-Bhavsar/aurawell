import { handler } from "@/lib/server/http";
import { serveAdminOrderPdf } from "@/lib/server/admin-order-pdf";
import { generateShippingBillPdf } from "@/lib/server/invoice-pdf";

export const dynamic = "force-dynamic";

export const GET = handler("GET /api/admin/orders/[id]/shipping-bill", async (request, { params }) =>
  serveAdminOrderPdf(request, params, {
    prefix: "Shipping-Bill",
    generatePdf: generateShippingBillPdf,
  })
);
