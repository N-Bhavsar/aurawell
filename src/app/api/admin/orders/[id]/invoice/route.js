import { handler } from "@/lib/server/http";
import { serveAdminOrderPdf } from "@/lib/server/admin-order-pdf";
import { generateTaxInvoicePdf } from "@/lib/server/invoice-pdf";

export const dynamic = "force-dynamic";

export const GET = handler("GET /api/admin/orders/[id]/invoice", async (request, { params }) =>
  serveAdminOrderPdf(request, params, {
    prefix: "Tax-Invoice",
    generatePdf: generateTaxInvoicePdf,
  })
);
