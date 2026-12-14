import { describe, test } from "node:test";
import assert from "node:assert/strict";
import zlib from "node:zlib";
import {
  DEFAULT_SELLER,
  amountInWordsINR,
  calculateOrderGstBreakdown,
  formatRs,
  getInvoiceNumber,
  getStateCode,
  splitInclusiveGst,
} from "../../src/lib/gst.js";
import { generateShippingBillPdf, generateTaxInvoicePdf } from "../../src/lib/server/invoice-pdf.js";

function extractPdfText(pdfBuffer) {
  const raw = pdfBuffer.toString("latin1");
  const decodedLines = [];
  const regex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match;
  while ((match = regex.exec(raw)) !== null) {
    const chunk = Buffer.from(match[1], "latin1");
    let content;
    try {
      content = zlib.inflateSync(chunk).toString("latin1");
    } catch {
      content = match[1];
    }
    if (!content.includes("TJ") && !content.includes("Tj")) continue;
    for (const block of content.matchAll(/BT[\s\S]*?ET/g)) {
      const hexParts = [];
      for (const h of block[0].matchAll(/<([0-9a-fA-F]+)>/g)) {
        hexParts.push(Buffer.from(h[1], "hex").toString("latin1"));
      }
      if (hexParts.length) decodedLines.push(hexParts.join(""));
    }
  }
  return decodedLines.join("\n");
}

function makeOrder(overrides = {}) {
  return {
    id: "clxorder1234567890",
    orderNumber: "AW261213ABCDEF",
    customerName: "Priya Patel",
    customerEmail: "priya@example.com",
    customerPhone: "+919876543210",
    addressLine1: "42 CG Road, Navrangpura",
    addressLine2: "Near Municipal Market",
    city: "Ahmedabad",
    state: "Gujarat",
    postalCode: "380009",
    country: "India",
    subtotal: 59900,
    discountAmount: 0,
    shippingAmount: 0,
    taxAmount: 0,
    totalAmount: 59900,
    currency: "INR",
    paymentStatus: "PAID",
    orderStatus: "CONFIRMED",
    razorpayOrderId: "order_RzP123",
    razorpayPaymentId: "pay_RzP456",
    paidAt: new Date("2026-12-13T10:30:00Z"),
    createdAt: new Date("2026-12-13T10:25:00Z"),
    items: [
      {
        productName: "PMS Care Gummies",
        productSku: "AW-PMS-30",
        quantity: 1,
        unitPrice: 59900,
        totalPrice: 59900,
      },
    ],
    ...overrides,
  };
}

describe("GST calculation helpers", () => {
  test("uses the configured Aaurawell GSTIN 24ACQFA1226Q1Z3 and 5% default GST", () => {
    assert.equal(DEFAULT_SELLER.gstin, "24ACQFA1226Q1Z3");
    assert.equal(DEFAULT_SELLER.stateCode, "24");
    assert.equal(DEFAULT_SELLER.defaultGstRate, 5);
    assert.equal(getStateCode("Gujarat"), "24");
    assert.equal(getStateCode("Maharashtra"), "27");
  });

  test("derives <=16 char GST invoice number from orderNumber", () => {
    const inv = getInvoiceNumber("AW261213ABCDEF");
    assert.equal(inv, "INV-261213ABCDEF");
    assert.ok(inv.length <= 16);
  });

  test("splits inclusive GST without paisa rounding drift", () => {
    for (const amount of [101, 4900, 59900, 129900, 169700]) {
      const intra = splitInclusiveGst(amount, 5, true);
      assert.equal(intra.taxablePaise + intra.cgstPaise + intra.sgstPaise, amount);
      assert.equal(intra.igstPaise, 0);

      const inter = splitInclusiveGst(amount, 5, false);
      assert.equal(inter.taxablePaise + inter.igstPaise, amount);
      assert.equal(inter.cgstPaise, 0);
      assert.equal(inter.sgstPaise, 0);
    }
  });

  test("computes exclusive 5% GST breakdown when taxAmount > 0 without paisa drift", () => {
    const gujaratOrder = makeOrder({
      state: "Gujarat",
      subtotal: 59900,
      shippingAmount: 0,
      discountAmount: 0,
      taxAmount: 2995,
      totalAmount: 62895,
    });
    const intra = calculateOrderGstBreakdown(gujaratOrder);
    assert.equal(intra.isGstInclusive, false);
    assert.equal(intra.isIntraState, true);
    assert.equal(intra.totalTaxablePaise, 59900);
    assert.equal(intra.totalTaxPaise, 2995);
    assert.equal(intra.totalCgstPaise + intra.totalSgstPaise, 2995);
    assert.equal(intra.totalIgstPaise, 0);
    assert.equal(intra.grandTotalPaise, 62895);

    const mumbaiOrder = makeOrder({
      state: "Maharashtra",
      city: "Mumbai",
      postalCode: "400001",
      subtotal: 49900,
      shippingAmount: 9900,
      discountAmount: 5980,
      couponCode: "AURA10",
      taxAmount: 2196,
      totalAmount: 56016,
      items: [{ productName: "Gut Comfort Gummies", productSku: "AW-GUT-30", quantity: 1, unitPrice: 49900, totalPrice: 49900 }],
    });
    const inter = calculateOrderGstBreakdown(mumbaiOrder);
    assert.equal(inter.isGstInclusive, false);
    assert.equal(inter.isIntraState, false);
    assert.equal(inter.totalTaxablePaise, 53820);
    assert.equal(inter.totalTaxPaise, 2196);
    assert.equal(inter.totalIgstPaise, 2196);
    assert.equal(inter.itemLines[0].igstPaise, 2196);
    assert.equal(inter.shippingLine.totalTaxPaise, 0);
    assert.equal(inter.totalTaxablePaise + inter.totalTaxPaise, mumbaiOrder.totalAmount);
  });

  test("applies CGST+SGST for Gujarat orders and IGST for other states", () => {
    const gujaratOrder = makeOrder({ state: "Gujarat" });
    const intra = calculateOrderGstBreakdown(gujaratOrder);
    assert.equal(intra.isIntraState, true);
    assert.ok(intra.totalCgstPaise > 0);
    assert.ok(intra.totalSgstPaise > 0);
    assert.equal(intra.totalIgstPaise, 0);
    assert.equal(intra.totalTaxablePaise + intra.totalTaxPaise, gujaratOrder.totalAmount);

    const mumbaiOrder = makeOrder({
      state: "Maharashtra",
      city: "Mumbai",
      postalCode: "400001",
      subtotal: 49900,
      shippingAmount: 4900,
      totalAmount: 54800,
      items: [{ productName: "Gut Comfort Gummies", productSku: "AW-GUT-30", quantity: 1, unitPrice: 49900, totalPrice: 49900 }],
    });
    const inter = calculateOrderGstBreakdown(mumbaiOrder);
    assert.equal(inter.isIntraState, false);
    assert.equal(inter.totalCgstPaise, 0);
    assert.equal(inter.totalSgstPaise, 0);
    assert.ok(inter.totalIgstPaise > 0);
    assert.ok(inter.shippingLine);
    assert.equal(inter.shippingLine.hsn, "996812");
    assert.equal(inter.totalTaxablePaise + inter.totalTaxPaise, mumbaiOrder.totalAmount);
  });

  test("formats INR words and Rs. strings", () => {
    assert.equal(amountInWordsINR(59900), "Rupees Five Hundred Ninety Nine Only");
    assert.equal(amountInWordsINR(123450), "Rupees One Thousand Two Hundred Thirty Four and Fifty Paise Only");
    assert.equal(formatRs(59900), "Rs. 599.00");
  });
});

describe("GST PDF generation", () => {
  test("generates valid Tax Invoice PDF containing GSTIN and order details", async () => {
    const order = makeOrder();
    const pdf = await generateTaxInvoicePdf(order);
    assert.ok(Buffer.isBuffer(pdf));
    assert.ok(pdf.length > 1500);
    assert.equal(pdf.subarray(0, 5).toString("latin1"), "%PDF-");

    const text = extractPdfText(pdf);
    assert.match(text, /TAX INVOICE/);
    assert.match(text, /24ACQFA1226Q1Z3/);
    assert.match(text, /INV-261213ABCDEF/);
    assert.match(text, /AW261213ABCDEF/);
    assert.match(text, /Priya Patel/);
    assert.match(text, /PMS Care Gummies/);
  });

  test("generates valid Shipping Bill PDF with dispatch address, GSTIN, and GST breakdown", async () => {
    const order = makeOrder({
      state: "Karnataka",
      city: "Bengaluru",
      postalCode: "560001",
      subtotal: 49900,
      shippingAmount: 4900,
      totalAmount: 54800,
      items: [{ productName: "Iron Glow Gummies", productSku: "AW-IRN-30", quantity: 1, unitPrice: 49900, totalPrice: 49900 }],
    });
    const pdf = await generateShippingBillPdf(order);
    assert.ok(Buffer.isBuffer(pdf));
    assert.ok(pdf.length > 1500);
    assert.equal(pdf.subarray(0, 5).toString("latin1"), "%PDF-");

    const text = extractPdfText(pdf);
    assert.match(text, /SHIPPING BILL/);
    assert.match(text, /24ACQFA1226Q1Z3/);
    assert.match(text, /AW261213ABCDEF/);
    assert.match(text, /560001/);
    assert.match(text, /Iron Glow Gummies/);
    assert.match(text, /IGST/);
  });

  test("calculates GST and generates PDF accurately when a 10% coupon discount and 5% GST are applied", async () => {
    const order = makeOrder({
      subtotal: 59900,
      discountAmount: 5990,
      couponCode: "AURA10",
      shippingAmount: 0,
      taxAmount: 2696,
      totalAmount: 56606,
    });
    const gst = calculateOrderGstBreakdown(order);
    assert.equal(gst.totalTaxablePaise, 53910);
    assert.equal(gst.totalTaxPaise, 2696);
    assert.equal(gst.totalTaxablePaise + gst.totalTaxPaise, 56606);

    const pdf = await generateTaxInvoicePdf(order);
    const text = extractPdfText(pdf);
    assert.match(text, /Discount applied \(AURA10\)/);
    assert.match(text, /Applicable GST \(5%\) is added on product value/);
  });
});
