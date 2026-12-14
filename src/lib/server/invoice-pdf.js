import fs from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";
import { amountInWordsINR, calculateOrderGstBreakdown, formatRs } from "../gst.js";

const COLORS = {
  forest: "#0e4a34",
  gold: "#b8913a",
  ink: "#1d2b22",
  muted: "#5f6b62",
  cream: "#fbf7f1",
  line: "#ddd5c7",
  white: "#ffffff",
};

const PAGE = { width: 595.28, height: 841.89, margin: 36 };
const CONTENT_WIDTH = PAGE.width - PAGE.margin * 2; // 523.28

let cachedLogoBuffer;
function getLogoBuffer() {
  if (cachedLogoBuffer !== undefined) return cachedLogoBuffer;
  try {
    const logoPath = path.join(process.cwd(), "public", "images", "logo", "logo.png");
    cachedLogoBuffer = fs.existsSync(logoPath) ? fs.readFileSync(logoPath) : null;
  } catch {
    cachedLogoBuffer = null;
  }
  return cachedLogoBuffer;
}

function formatDateIST(value) {
  const date = value instanceof Date ? value : new Date(value || Date.now());
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function formatDateTimeIST(value) {
  const date = value instanceof Date ? value : new Date(value || Date.now());
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function collectPdfBuffer(renderFn) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: PAGE.margin,
      bufferPages: true,
      info: { Creator: "Aaurawell Nutra", Producer: "Aaurawell Nutra Billing" },
    });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    renderFn(doc);
    doc.end();
  });
}

function drawBrandHeader(doc, title, subtitle) {
  const top = PAGE.margin;
  const logo = getLogoBuffer();
  if (logo) {
    try {
      doc.image(logo, PAGE.margin, top, { fit: [120, 36] });
    } catch {
      doc.font("Helvetica-Bold").fontSize(18).fillColor(COLORS.forest).text("Aaurawell NUTRA", PAGE.margin, top + 6);
    }
  } else {
    doc.font("Helvetica-Bold").fontSize(18).fillColor(COLORS.forest).text("Aaurawell NUTRA", PAGE.margin, top + 6);
  }

  doc
    .font("Helvetica-Bold")
    .fontSize(16)
    .fillColor(COLORS.forest)
    .text(title, PAGE.margin, top + 2, { width: CONTENT_WIDTH, align: "right" });

  if (subtitle) {
    doc
      .font("Helvetica")
      .fontSize(8.5)
      .fillColor(COLORS.muted)
      .text(subtitle, PAGE.margin, top + 22, { width: CONTENT_WIDTH, align: "right" });
  }

  const ruleY = top + 44;
  doc.moveTo(PAGE.margin, ruleY).lineTo(PAGE.margin + CONTENT_WIDTH, ruleY).lineWidth(1.5).strokeColor(COLORS.gold).stroke();
  return ruleY + 12;
}

function drawAddressLines(order) {
  return [
    order.addressLine1,
    order.addressLine2,
    `${order.city}, ${order.state} - ${order.postalCode}`,
    order.country || "India",
  ]
    .filter(Boolean)
    .join("\n");
}

function getTableColumns(isIntraState) {
  if (isIntraState) {
    return [
      { key: "idx", label: "#", width: 22, align: "left" },
      { key: "desc", label: "Item Description", width: 155, align: "left" },
      { key: "hsn", label: "HSN/SAC", width: 54, align: "center" },
      { key: "qty", label: "Qty", width: 28, align: "center" },
      { key: "taxable", label: "Taxable", width: 68, align: "right" },
      { key: "cgst", label: "CGST", width: 64, align: "right" },
      { key: "sgst", label: "SGST", width: 64, align: "right" },
      { key: "total", label: "Total", width: 68.28, align: "right" },
    ];
  }
  return [
    { key: "idx", label: "#", width: 22, align: "left" },
    { key: "desc", label: "Item Description", width: 195, align: "left" },
    { key: "hsn", label: "HSN/SAC", width: 58, align: "center" },
    { key: "qty", label: "Qty", width: 30, align: "center" },
    { key: "taxable", label: "Taxable", width: 72, align: "right" },
    { key: "igst", label: "IGST", width: 72, align: "right" },
    { key: "total", label: "Total", width: 74.28, align: "right" },
  ];
}

function drawTableHeader(doc, columns, y) {
  const headerH = 22;
  doc.rect(PAGE.margin, y, CONTENT_WIDTH, headerH).fill(COLORS.forest);
  let x = PAGE.margin;
  doc.font("Helvetica-Bold").fontSize(8).fillColor(COLORS.white);
  for (const col of columns) {
    doc.text(col.label, x + 4, y + 7, { width: col.width - 8, align: col.align });
    x += col.width;
  }
  return y + headerH;
}

function drawGstItemsTable(doc, gst, startY) {
  const columns = getTableColumns(gst.isIntraState);
  let y = drawTableHeader(doc, columns, startY);

  const ensureSpace = (needed) => {
    if (y + needed > PAGE.height - PAGE.margin - 90) {
      doc.addPage();
      y = drawTableHeader(doc, columns, PAGE.margin);
    }
  };

  for (const line of gst.allLines) {
    const descText = line.productSku && line.productSku !== "SHIPPING"
      ? `${line.productName}\nSKU: ${line.productSku}`
      : line.productName;
    const descWidth = columns[1].width - 8;
    doc.font("Helvetica").fontSize(8.2);
    const descHeight = doc.heightOfString(descText, { width: descWidth });
    const rowH = Math.max(24, descHeight + 10);

    ensureSpace(rowH);

    // Subtle alternating row tint
    if (line.index % 2 === 0) {
      doc.rect(PAGE.margin, y, CONTENT_WIDTH, rowH).fill("#fcfaf6");
    }

    let x = PAGE.margin;
    const textY = y + 5;
    for (const col of columns) {
      doc.fillColor(COLORS.ink).font("Helvetica").fontSize(8);
      if (col.key === "idx") {
        doc.text(String(line.index), x + 4, textY, { width: col.width - 8, align: col.align });
      } else if (col.key === "desc") {
        doc.font("Helvetica-Bold").text(line.productName, x + 4, textY, { width: col.width - 8 });
        if (line.productSku && line.productSku !== "SHIPPING") {
          const nameH = doc.heightOfString(line.productName, { width: col.width - 8 });
          doc.font("Helvetica").fontSize(7).fillColor(COLORS.muted).text(`SKU: ${line.productSku}`, x + 4, textY + nameH + 1, { width: col.width - 8 });
        }
      } else if (col.key === "hsn") {
        doc.text(line.hsn, x + 4, textY, { width: col.width - 8, align: col.align });
      } else if (col.key === "qty") {
        doc.text(String(line.quantity), x + 4, textY, { width: col.width - 8, align: col.align });
      } else if (col.key === "taxable") {
        doc.text(formatRs(line.taxablePaise), x + 4, textY, { width: col.width - 8, align: col.align });
      } else if (col.key === "cgst") {
        doc.text(`${formatRs(line.cgstPaise)}\n(${line.cgstRate}%)`, x + 4, textY, { width: col.width - 8, align: col.align });
      } else if (col.key === "sgst") {
        doc.text(`${formatRs(line.sgstPaise)}\n(${line.sgstRate}%)`, x + 4, textY, { width: col.width - 8, align: col.align });
      } else if (col.key === "igst") {
        doc.text(`${formatRs(line.igstPaise)}\n(${line.igstRate}%)`, x + 4, textY, { width: col.width - 8, align: col.align });
      } else if (col.key === "total") {
        doc.font("Helvetica-Bold").text(formatRs(line.grossPaise), x + 4, textY, { width: col.width - 8, align: col.align });
      }
      x += col.width;
    }

    y += rowH;
    doc.moveTo(PAGE.margin, y).lineTo(PAGE.margin + CONTENT_WIDTH, y).lineWidth(0.5).strokeColor(COLORS.line).stroke();
  }

  // Table Totals row
  const totH = 22;
  ensureSpace(totH);
  doc.rect(PAGE.margin, y, CONTENT_WIDTH, totH).fill(COLORS.cream);
  doc.rect(PAGE.margin, y, CONTENT_WIDTH, totH).lineWidth(0.6).strokeColor(COLORS.line).stroke();

  let x = PAGE.margin;
  for (const col of columns) {
    doc.font("Helvetica-Bold").fontSize(8).fillColor(COLORS.forest);
    if (col.key === "desc") {
      doc.text("Total", x + 4, y + 7, { width: col.width - 8, align: "left" });
    } else if (col.key === "qty") {
      const totalQty = gst.itemLines.reduce((s, l) => s + l.quantity, 0);
      doc.text(String(totalQty), x + 4, y + 7, { width: col.width - 8, align: "center" });
    } else if (col.key === "taxable") {
      doc.text(formatRs(gst.totalTaxablePaise), x + 4, y + 7, { width: col.width - 8, align: "right" });
    } else if (col.key === "cgst") {
      doc.text(formatRs(gst.totalCgstPaise), x + 4, y + 7, { width: col.width - 8, align: "right" });
    } else if (col.key === "sgst") {
      doc.text(formatRs(gst.totalSgstPaise), x + 4, y + 7, { width: col.width - 8, align: "right" });
    } else if (col.key === "igst") {
      doc.text(formatRs(gst.totalIgstPaise), x + 4, y + 7, { width: col.width - 8, align: "right" });
    } else if (col.key === "total") {
      doc.text(formatRs(gst.grandTotalPaise), x + 4, y + 7, { width: col.width - 8, align: "right" });
    }
    x += col.width;
  }

  return y + totH;
}

function drawGstSummaryAndFooter(doc, gst, startY, { compact = false } = {}) {
  let y = startY + 12;
  if (y + 135 > PAGE.height - PAGE.margin) {
    doc.addPage();
    y = PAGE.margin;
  }

  const leftW = 285;
  const rightX = PAGE.margin + leftW + 14;
  const rightW = CONTENT_WIDTH - leftW - 14;

  // Left: Amount in words & tax note
  doc.font("Helvetica-Bold").fontSize(8).fillColor(COLORS.muted).text("AMOUNT CHARGEABLE (IN WORDS)", PAGE.margin, y);
  doc.font("Helvetica-Bold").fontSize(9).fillColor(COLORS.ink).text(`INR ${amountInWordsINR(gst.grandTotalPaise)}`, PAGE.margin, y + 12, { width: leftW });
  doc
    .font("Helvetica")
    .fontSize(7.8)
    .fillColor(COLORS.muted)
    .text(
      gst.isGstInclusive
        ? "Note: All product and shipping prices are inclusive of applicable GST."
        : `Note: Applicable GST (${gst.seller.defaultGstRate}%) is added on product value (after discount).`,
      PAGE.margin,
      y + 38,
      { width: leftW }
    );
  if (gst.discountPaise > 0) {
    const label = gst.couponCode ? `Discount applied (${gst.couponCode})` : "Discount applied";
    doc.text(`${label}: ${formatRs(gst.discountPaise)}`, PAGE.margin, y + 50, { width: leftW });
  }

  // Right: Tax & Grand Total Breakdown box
  const summaryRows = [
    ["Taxable Value", formatRs(gst.totalTaxablePaise)],
    ...(gst.isIntraState
      ? [
          [`CGST (${gst.seller.defaultGstRate / 2}%)`, formatRs(gst.totalCgstPaise)],
          [`SGST (${gst.seller.defaultGstRate / 2}%)`, formatRs(gst.totalSgstPaise)],
        ]
      : [[`IGST (${gst.seller.defaultGstRate}%)`, formatRs(gst.totalIgstPaise)]]),
    ["Total GST", formatRs(gst.totalTaxPaise)],
  ];
  const rowStep = 15;
  const boxH = summaryRows.length * rowStep + 30;
  doc.rect(rightX, y, rightW, boxH).fillAndStroke(COLORS.cream, COLORS.line);

  let sy = y + 8;
  for (const [label, val] of summaryRows) {
    doc.font("Helvetica").fontSize(8.2).fillColor(COLORS.muted).text(label, rightX + 10, sy, { width: rightW - 20, align: "left" });
    doc.font("Helvetica").fontSize(8.2).fillColor(COLORS.ink).text(val, rightX + 10, sy, { width: rightW - 20, align: "right" });
    sy += rowStep;
  }

  doc.moveTo(rightX + 8, sy).lineTo(rightX + rightW - 8, sy).lineWidth(0.7).strokeColor(COLORS.line).stroke();
  sy += 6;
  doc.font("Helvetica-Bold").fontSize(10).fillColor(COLORS.forest).text("Grand Total", rightX + 10, sy, { width: rightW - 20, align: "left" });
  doc.font("Helvetica-Bold").fontSize(10).fillColor(COLORS.forest).text(formatRs(gst.grandTotalPaise), rightX + 10, sy, { width: rightW - 20, align: "right" });

  // Declaration & Signatory
  const decY = Math.max(y + boxH + 16, y + 72);
  const sigSpace = compact ? 18 : 26;
  doc.moveTo(PAGE.margin, decY).lineTo(PAGE.margin + CONTENT_WIDTH, decY).lineWidth(0.6).strokeColor(COLORS.line).stroke();

  doc
    .font("Helvetica-Bold")
    .fontSize(8)
    .fillColor(COLORS.ink)
    .text("Declaration", PAGE.margin, decY + 8);
  doc
    .font("Helvetica")
    .fontSize(7.5)
    .fillColor(COLORS.muted)
    .text(
      "We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.",
      PAGE.margin,
      decY + 19,
      { width: 310 }
    );

  doc
    .font("Helvetica-Bold")
    .fontSize(8.5)
    .fillColor(COLORS.forest)
    .text(`For ${gst.seller.legalName}`, PAGE.margin + 320, decY + 8, { width: CONTENT_WIDTH - 320, align: "right" });
  doc
    .font("Helvetica")
    .fontSize(8)
    .fillColor(COLORS.ink)
    .text("Authorized Signatory", PAGE.margin + 320, decY + 8 + sigSpace, { width: CONTENT_WIDTH - 320, align: "right" });
  doc
    .font("Helvetica")
    .fontSize(7)
    .fillColor(COLORS.muted)
    .text("Computer-generated document. No physical signature required.", PAGE.margin + 320, decY + 19 + sigSpace, { width: CONTENT_WIDTH - 320, align: "right" });

  const footerY = PAGE.height - PAGE.margin - 14;
  doc
    .font("Helvetica")
    .fontSize(7.5)
    .fillColor(COLORS.muted)
    .text(
      `${gst.seller.legalName}  |  GSTIN: ${gst.seller.gstin}  |  ${gst.seller.address}  |  Nutraceutical — Not for medicinal use.`,
      PAGE.margin,
      footerY,
      { width: CONTENT_WIDTH, align: "center" }
    );
}

/** Generates a formatted GST Tax Invoice PDF buffer for an order. */
export async function generateTaxInvoicePdf(order, sellerOverrides = {}) {
  const gst = calculateOrderGstBreakdown(order, sellerOverrides);

  return collectPdfBuffer((doc) => {
    let y = drawBrandHeader(doc, "TAX INVOICE", "Original for Recipient");

    // Seller & Invoice Meta Row
    const leftW = 265;
    const metaX = PAGE.margin + leftW + 12;
    const metaW = CONTENT_WIDTH - leftW - 12;
    const topBoxH = 104;

    doc.rect(PAGE.margin, y, leftW, topBoxH).lineWidth(0.7).strokeColor(COLORS.line).stroke();
    doc.font("Helvetica-Bold").fontSize(7.5).fillColor(COLORS.muted).text("SOLD BY / SUPPLIER", PAGE.margin + 10, y + 8);
    doc.font("Helvetica-Bold").fontSize(11).fillColor(COLORS.forest).text(gst.seller.legalName, PAGE.margin + 10, y + 20);
    doc.font("Helvetica").fontSize(8.5).fillColor(COLORS.ink).text(gst.seller.address, PAGE.margin + 10, y + 35, { width: leftW - 20 });
    doc.font("Helvetica-Bold").fontSize(9).fillColor(COLORS.ink).text(`GSTIN: ${gst.seller.gstin}`, PAGE.margin + 10, y + 51);
    doc.font("Helvetica").fontSize(8).fillColor(COLORS.muted).text(`State: ${gst.seller.state} (Code: ${gst.seller.stateCode})`, PAGE.margin + 10, y + 66);
    doc.text(`Email: ${gst.seller.email}  |  Ph: ${gst.seller.phone}`, PAGE.margin + 10, y + 79, { width: leftW - 20 });

    doc.rect(metaX, y, metaW, topBoxH).fillAndStroke(COLORS.cream, COLORS.line);
    const metaRows = [
      ["Invoice No:", gst.invoiceNumber],
      ["Invoice Date:", formatDateIST(gst.invoiceDate)],
      ["Order No:", order.orderNumber],
      ["Payment Status:", order.paymentStatus || "PAID"],
      ...(order.razorpayPaymentId ? [["Payment Ref:", order.razorpayPaymentId]] : []),
      ["Place of Supply:", gst.placeOfSupply],
      ["Reverse Charge:", "No"],
    ];
    let my = y + 8;
    for (const [label, value] of metaRows) {
      doc.font("Helvetica").fontSize(8).fillColor(COLORS.muted).text(label, metaX + 10, my, { width: 90 });
      doc.font("Helvetica-Bold").fontSize(8).fillColor(COLORS.ink).text(String(value), metaX + 95, my, { width: metaW - 105, align: "right" });
      my += 13.5;
    }

    y += topBoxH + 10;

    // Billed To & Shipped To Row
    const colW = (CONTENT_WIDTH - 10) / 2;
    const addrText = drawAddressLines(order);
    doc.font("Helvetica").fontSize(8.3);
    const addrH = doc.heightOfString(addrText, { width: colW - 20 });
    const partyBoxH = Math.max(82, addrH + 54);

    // Billed To
    doc.rect(PAGE.margin, y, colW, partyBoxH).lineWidth(0.7).strokeColor(COLORS.line).stroke();
    doc.font("Helvetica-Bold").fontSize(7.5).fillColor(COLORS.muted).text("BILLED TO", PAGE.margin + 10, y + 8);
    doc.font("Helvetica-Bold").fontSize(9.5).fillColor(COLORS.ink).text(order.customerName, PAGE.margin + 10, y + 20, { width: colW - 20 });
    doc.font("Helvetica").fontSize(8.2).fillColor(COLORS.ink).text(addrText, PAGE.margin + 10, y + 34, { width: colW - 20 });
    doc.font("Helvetica").fontSize(8).fillColor(COLORS.muted).text(`Ph: ${order.customerPhone}  |  ${order.customerEmail}`, PAGE.margin + 10, y + partyBoxH - 16, { width: colW - 20 });

    // Shipped To
    const rightColX = PAGE.margin + colW + 10;
    doc.rect(rightColX, y, colW, partyBoxH).lineWidth(0.7).strokeColor(COLORS.line).stroke();
    doc.font("Helvetica-Bold").fontSize(7.5).fillColor(COLORS.muted).text("SHIPPED TO (DELIVERY ADDRESS)", rightColX + 10, y + 8);
    doc.font("Helvetica-Bold").fontSize(9.5).fillColor(COLORS.ink).text(order.customerName, rightColX + 10, y + 20, { width: colW - 20 });
    doc.font("Helvetica").fontSize(8.2).fillColor(COLORS.ink).text(addrText, rightColX + 10, y + 34, { width: colW - 20 });
    doc.font("Helvetica").fontSize(8).fillColor(COLORS.muted).text(`Supply Type: ${gst.supplyType}`, rightColX + 10, y + partyBoxH - 16, { width: colW - 20 });

    y += partyBoxH + 12;

    const tableEndY = drawGstItemsTable(doc, gst, y);
    drawGstSummaryAndFooter(doc, gst, tableEndY);
  });
}

/** Generates a printable GST Shipping Bill & Dispatch Label PDF buffer for admin fulfilment. */
export async function generateShippingBillPdf(order, sellerOverrides = {}) {
  const gst = calculateOrderGstBreakdown(order, sellerOverrides);
  const totalUnits = gst.itemLines.reduce((sum, l) => sum + l.quantity, 0);
  const paymentBadge = order.paymentStatus === "PAID" ? "PREPAID (PAID)" : order.paymentStatus || "PENDING";

  return collectPdfBuffer((doc) => {
    let y = drawBrandHeader(doc, "SHIPPING BILL", "Dispatch Label & GST Tax Invoice");

    // Top Shipping Label Card
    const labelBoxH = 152;
    doc.rect(PAGE.margin, y, CONTENT_WIDTH, labelBoxH).lineWidth(1.3).strokeColor(COLORS.forest).stroke();

    // Label top strip
    doc.rect(PAGE.margin, y, CONTENT_WIDTH, 24).fill(COLORS.forest);
    doc.font("Helvetica-Bold").fontSize(9.5).fillColor(COLORS.white).text(`ORDER #${order.orderNumber}`, PAGE.margin + 10, y + 7);
    doc.font("Helvetica-Bold").fontSize(9.5).fillColor(COLORS.gold).text(paymentBadge, PAGE.margin + 10, y + 7, { width: CONTENT_WIDTH - 20, align: "right" });

    const bodyY = y + 32;
    const shipToW = 285;
    const shipFromX = PAGE.margin + shipToW + 12;
    const shipFromW = CONTENT_WIDTH - shipToW - 12;

    // Vertical divider inside label
    doc.moveTo(shipFromX - 6, y + 24).lineTo(shipFromX - 6, y + labelBoxH - 22).lineWidth(0.6).strokeColor(COLORS.line).stroke();

    // Deliver To (prominent for courier)
    doc.font("Helvetica-Bold").fontSize(7.5).fillColor(COLORS.muted).text("SHIP TO / DELIVER TO:", PAGE.margin + 10, bodyY);
    doc.font("Helvetica-Bold").fontSize(12).fillColor(COLORS.ink).text(order.customerName, PAGE.margin + 10, bodyY + 11, { width: shipToW - 16 });
    const shipAddr = [order.addressLine1, order.addressLine2].filter(Boolean).join(", ");
    doc.font("Helvetica").fontSize(9).fillColor(COLORS.ink).text(shipAddr, PAGE.margin + 10, bodyY + 27, { width: shipToW - 16 });
    const addrLineH = doc.heightOfString(shipAddr, { width: shipToW - 16 });
    doc
      .font("Helvetica-Bold")
      .fontSize(9.5)
      .fillColor(COLORS.forest)
      .text(`${order.city}, ${order.state} - PIN: ${order.postalCode}`, PAGE.margin + 10, bodyY + 30 + addrLineH, { width: shipToW - 16 });
    doc
      .font("Helvetica-Bold")
      .fontSize(8.5)
      .fillColor(COLORS.ink)
      .text(`Phone: ${order.customerPhone}`, PAGE.margin + 10, bodyY + 46 + addrLineH);
    doc
      .font("Helvetica")
      .fontSize(7.8)
      .fillColor(COLORS.muted)
      .text(`Email: ${order.customerEmail}`, PAGE.margin + 10, bodyY + 59 + addrLineH, { width: shipToW - 16 });

    // Ship From & Dispatch Details
    doc.font("Helvetica-Bold").fontSize(7.5).fillColor(COLORS.muted).text("SHIP FROM (RETURN ADDRESS):", shipFromX, bodyY);
    doc.font("Helvetica-Bold").fontSize(9.5).fillColor(COLORS.forest).text(gst.seller.legalName, shipFromX, bodyY + 11);
    doc.font("Helvetica").fontSize(8).fillColor(COLORS.ink).text(gst.seller.address, shipFromX, bodyY + 24, { width: shipFromW - 8 });
    doc.font("Helvetica-Bold").fontSize(8.5).fillColor(COLORS.ink).text(`GSTIN: ${gst.seller.gstin}`, shipFromX, bodyY + 36);
    doc.font("Helvetica").fontSize(7.8).fillColor(COLORS.muted).text(`Support: ${gst.seller.phone}`, shipFromX, bodyY + 48);

    doc.moveTo(shipFromX, bodyY + 60).lineTo(PAGE.margin + CONTENT_WIDTH - 8, bodyY + 60).lineWidth(0.5).strokeColor(COLORS.line).stroke();
    doc.font("Helvetica").fontSize(7.8).fillColor(COLORS.muted).text(`Invoice No: `, shipFromX, bodyY + 65);
    doc.font("Helvetica-Bold").fillColor(COLORS.ink).text(gst.invoiceNumber, shipFromX + 54, bodyY + 65);
    doc.font("Helvetica").fillColor(COLORS.muted).text(`Date: ${formatDateTimeIST(gst.invoiceDate)}`, shipFromX, bodyY + 77);
    doc.font("Helvetica-Bold").fillColor(COLORS.ink).text(`Items: ${totalUnits} unit(s)  |  Value: ${formatRs(gst.grandTotalPaise)}`, shipFromX, bodyY + 89);

    // Bottom dispatch strip inside label
    const stripY = y + labelBoxH - 22;
    doc.rect(PAGE.margin, stripY, CONTENT_WIDTH, 22).fill(COLORS.cream);
    doc.moveTo(PAGE.margin, stripY).lineTo(PAGE.margin + CONTENT_WIDTH, stripY).lineWidth(0.6).strokeColor(COLORS.line).stroke();
    doc
      .font("Helvetica-Bold")
      .fontSize(7.8)
      .fillColor(COLORS.ink)
      .text(
        `Status: ${order.orderStatus || "CONFIRMED"}   |   Place of Supply: ${gst.placeOfSupply}   |   Supply: ${gst.supplyType}`,
        PAGE.margin + 10,
        stripY + 7,
        { width: CONTENT_WIDTH - 20 }
      );

    y += labelBoxH + 12;

    // Dashed tear/cut line
    doc
      .save()
      .dash(4, { space: 3 })
      .moveTo(PAGE.margin, y)
      .lineTo(PAGE.margin + CONTENT_WIDTH, y)
      .lineWidth(0.7)
      .strokeColor(COLORS.muted)
      .stroke()
      .restore();
    doc
      .font("Helvetica-Bold")
      .fontSize(7.5)
      .fillColor(COLORS.muted)
      .text("TAX INVOICE / GST SHIPPING BILL SUMMARY", PAGE.margin, y + 6, { width: CONTENT_WIDTH, align: "center" });

    y += 20;

    // GST Summary Strip above items table
    doc.font("Helvetica-Bold").fontSize(8.2).fillColor(COLORS.forest).text(`Seller: ${gst.seller.legalName} (GSTIN: ${gst.seller.gstin})`, PAGE.margin, y);
    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor(COLORS.ink)
      .text(`Invoice: ${gst.invoiceNumber}  |  Order: ${order.orderNumber}`, PAGE.margin, y, { width: CONTENT_WIDTH, align: "right" });

    y += 14;
    const tableEndY = drawGstItemsTable(doc, gst, y);
    drawGstSummaryAndFooter(doc, gst, tableEndY, { compact: true });
  });
}
