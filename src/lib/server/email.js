import "server-only";
import nodemailer from "nodemailer";
import { env } from "./env.js";
import { logger } from "./logger.js";
import { formatPaise } from "../pricing-rules.js";
import { amountInWordsINR, calculateOrderGstBreakdown } from "../gst.js";
import { generateTaxInvoicePdf } from "./invoice-pdf.js";

let transporter;

export function getTransporter() {
  const smtp = env.smtp;
  if (!smtp.host || !smtp.from) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.port === 465,
      auth: smtp.user ? { user: smtp.user, pass: smtp.password } : undefined,
    });
  }
  return transporter;
}

export const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const SUPPORT = { phone: "+91 95756 69166", email: "support@aaurawell.com" };

function formatDate(date) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(
    date instanceof Date ? date : new Date(date)
  );
}

function addressLines(order) {
  return [order.addressLine1, order.addressLine2, `${order.city}, ${order.state} ${order.postalCode}`, order.country].filter(Boolean);
}

function gstItemsTable(order, gst) {
  const taxColHeader = gst.isIntraState
    ? `<th style="padding:8px 6px;text-align:right">CGST</th><th style="padding:8px 6px;text-align:right">SGST</th>`
    : `<th style="padding:8px 6px;text-align:right">IGST</th>`;

  const rows = gst.allLines
    .map((line) => {
      const taxCols = gst.isIntraState
        ? `<td style="padding:8px 6px;border-bottom:1px solid #e9e1d4;text-align:right;white-space:nowrap">${formatPaise(line.cgstPaise)}<br><span style="font-size:11px;color:#5f6b62">(${line.cgstRate}%)</span></td>
           <td style="padding:8px 6px;border-bottom:1px solid #e9e1d4;text-align:right;white-space:nowrap">${formatPaise(line.sgstPaise)}<br><span style="font-size:11px;color:#5f6b62">(${line.sgstRate}%)</span></td>`
        : `<td style="padding:8px 6px;border-bottom:1px solid #e9e1d4;text-align:right;white-space:nowrap">${formatPaise(line.igstPaise)}<br><span style="font-size:11px;color:#5f6b62">(${line.igstRate}%)</span></td>`;

      const skuText = line.productSku && line.productSku !== "SHIPPING" ? `<br><span style="font-size:11px;color:#5f6b62">SKU: ${escapeHtml(line.productSku)}</span>` : "";

      return `<tr>
        <td style="padding:8px 4px 8px 0;border-bottom:1px solid #e9e1d4">${escapeHtml(line.productName)}${skuText}</td>
        <td style="padding:8px 6px;border-bottom:1px solid #e9e1d4;text-align:center;font-size:12px;color:#5f6b62">${escapeHtml(line.hsn)}</td>
        <td style="padding:8px 6px;border-bottom:1px solid #e9e1d4;text-align:center">${line.quantity}</td>
        <td style="padding:8px 6px;border-bottom:1px solid #e9e1d4;text-align:right;white-space:nowrap">${formatPaise(line.taxablePaise)}</td>
        ${taxCols}
        <td style="padding:8px 0 8px 6px;border-bottom:1px solid #e9e1d4;text-align:right;font-weight:600;white-space:nowrap">${formatPaise(line.grossPaise)}</td>
      </tr>`;
    })
    .join("");

  const colSpanLabel = gst.isIntraState ? 6 : 5;
  const summaryRow = (label, value, bold) =>
    `<tr><td colspan="${colSpanLabel}" style="padding:5px 0;text-align:right;${bold ? "font-weight:700;color:#0e4a34;font-size:15px" : "color:#5f6b62"}">${label}</td><td style="padding:5px 0 5px 8px;text-align:right;white-space:nowrap;${bold ? "font-weight:700;color:#0e4a34;font-size:15px" : ""}">${value}</td></tr>`;

  return `<table style="width:100%;border-collapse:collapse;font-size:13px">
    <thead>
      <tr style="color:#5f6b62;text-align:left;border-bottom:2px solid #e9e1d4">
        <th style="padding:8px 4px 8px 0">Item</th>
        <th style="padding:8px 6px;text-align:center">HSN/SAC</th>
        <th style="padding:8px 6px;text-align:center">Qty</th>
        <th style="padding:8px 6px;text-align:right">Taxable</th>
        ${taxColHeader}
        <th style="padding:8px 0 8px 6px;text-align:right">Total</th>
      </tr>
    </thead>
    <tbody>
      ${rows}
      ${order.discountAmount ? summaryRow(order.couponCode ? `Discount (${escapeHtml(order.couponCode)})` : "Discount", `−${formatPaise(order.discountAmount)}`) : ""}
      ${summaryRow("Taxable Value", formatPaise(gst.totalTaxablePaise))}
      ${gst.isIntraState ? summaryRow(`CGST (${gst.seller.defaultGstRate / 2}%)`, formatPaise(gst.totalCgstPaise)) : ""}
      ${gst.isIntraState ? summaryRow(`SGST (${gst.seller.defaultGstRate / 2}%)`, formatPaise(gst.totalSgstPaise)) : ""}
      ${!gst.isIntraState ? summaryRow(`IGST (${gst.seller.defaultGstRate}%)`, formatPaise(gst.totalIgstPaise)) : ""}
      ${summaryRow("Grand Total (Incl. GST)", formatPaise(gst.grandTotalPaise), true)}
    </tbody>
  </table>
  <p style="margin:10px 0 0;font-size:12px;color:#5f6b62"><strong>Amount in words:</strong> INR ${escapeHtml(amountInWordsINR(gst.grandTotalPaise))}<br>${gst.isGstInclusive ? "All prices are inclusive of applicable GST." : `Applicable GST (${gst.seller.defaultGstRate}%) is added on product value (after discount).`}</p>`;
}

export function layout(title, body) {
  return `<!doctype html><html><body style="margin:0;background:#fbf7f1;font-family:Arial,Helvetica,sans-serif;color:#1d2b22">
  <div style="max-width:640px;margin:0 auto;padding:32px 20px">
    <p style="margin:0;font-family:Georgia,serif;font-size:26px;color:#0e4a34">Aaura<span style="color:#b8913a">well</span> <span style="font-size:12px;letter-spacing:3px">NUTRA</span></p>
    <div style="background:#fff;border:1px solid #e9e1d4;border-radius:16px;padding:28px;margin-top:20px">
      <h1 style="margin:0 0 16px;font-family:Georgia,serif;font-size:24px;color:#0e4a34">${title}</h1>
      ${body}
    </div>
    <p style="font-size:12px;color:#5f6b62;text-align:center;margin-top:20px">Aaurawell Nutra · GSTIN: 24ACQFA1226Q1Z3 · Ahmedabad, Gujarat, India<br>Nutraceutical — not for medicinal use.</p>
  </div></body></html>`;
}

function gstMetaBox(order, gst) {
  return `<div style="background:#fbf7f1;border:1px solid #e9e1d4;border-radius:12px;padding:14px 16px;margin:16px 0;font-size:13px;line-height:1.7">
    <strong>Invoice No:</strong> ${escapeHtml(gst.invoiceNumber)} &nbsp;|&nbsp; <strong>Order No:</strong> ${escapeHtml(order.orderNumber)}<br>
    <strong>Invoice Date:</strong> ${formatDate(gst.invoiceDate)}<br>
    <strong>Seller:</strong> ${escapeHtml(gst.seller.legalName)} &nbsp;|&nbsp; <strong>GSTIN:</strong> ${escapeHtml(gst.seller.gstin)}<br>
    <strong>Place of Supply:</strong> ${escapeHtml(gst.placeOfSupply)} (${escapeHtml(gst.supplyType)})<br>
    <strong>Payment Status:</strong> Paid${order.razorpayPaymentId ? ` (${escapeHtml(order.razorpayPaymentId)})` : ""}
  </div>`;
}

function customerEmail(order, gst) {
  const html = layout(
    "Order Confirmed — Tax Invoice",
    `<p style="font-size:14px;line-height:1.6">Hi ${escapeHtml(order.customerName)}, your payment was successful and your order has been confirmed. Your GST Tax Invoice is attached as a PDF and summarized below.</p>
     ${gstMetaBox(order, gst)}
     ${gstItemsTable(order, gst)}
     <h2 style="font-size:16px;margin:24px 0 8px">Delivery address</h2>
     <p style="font-size:14px;line-height:1.6;margin:0">${addressLines(order).map(escapeHtml).join("<br>")}</p>
     <p style="font-size:14px;line-height:1.6;margin-top:24px">Questions? Contact us at ${SUPPORT.email} or ${SUPPORT.phone}.</p>`
  );
  const text = [
    `Hi ${order.customerName}, your order ${order.orderNumber} is confirmed.`,
    `Invoice No: ${gst.invoiceNumber} | GSTIN: ${gst.seller.gstin}`,
    ...gst.allLines.map((l) => `${l.productName} (HSN ${l.hsn}) x${l.quantity} — ${formatPaise(l.grossPaise)}`),
    `Taxable: ${formatPaise(gst.totalTaxablePaise)} | GST: ${formatPaise(gst.totalTaxPaise)}`,
    `Total Paid: ${formatPaise(gst.grandTotalPaise)}`,
    `Deliver to: ${addressLines(order).join(", ")}`,
    `Your GST Tax Invoice PDF is attached.`,
    `Support: ${SUPPORT.email} / ${SUPPORT.phone}`,
  ].join("\n");
  return { subject: `Order Confirmed & Invoice ${gst.invoiceNumber} (${order.orderNumber})`, html, text };
}

function adminEmail(order, gst) {
  const html = layout(
    `Paid Order Invoice — ${escapeHtml(order.orderNumber)}`,
    `<p style="font-size:14px;line-height:1.6">A new order payment has been confirmed. A copy of the GST Tax Invoice PDF is attached.</p>
     ${gstMetaBox(order, gst)}
     <p style="font-size:14px;line-height:1.7">
      <strong>Customer:</strong> ${escapeHtml(order.customerName)}<br>
      <strong>Email:</strong> ${escapeHtml(order.customerEmail)}<br>
      <strong>Phone:</strong> ${escapeHtml(order.customerPhone)}</p>
     ${gstItemsTable(order, gst)}
     <h2 style="font-size:16px;margin:24px 0 8px">Delivery address</h2>
     <p style="font-size:14px;line-height:1.6;margin:0">${addressLines(order).map(escapeHtml).join("<br>")}</p>
     <p style="margin-top:24px">
       <a href="${env.adminUrl}/orders/${order.id}" style="display:inline-block;background:#0e4a34;color:#fff;text-decoration:none;padding:10px 18px;border-radius:999px;font-size:13px;font-weight:600">View Order &amp; Download Shipping Bill</a>
     </p>`
  );
  return {
    subject: `Order Invoice ${gst.invoiceNumber} (${order.orderNumber}) — ${formatPaise(order.totalAmount)}`,
    html,
    text: `Paid order ${order.orderNumber} (${gst.invoiceNumber}) for ${formatPaise(order.totalAmount)}. Customer: ${order.customerName} (${order.customerEmail}). GST Tax Invoice PDF attached.`,
  };
}

/** Sends customer + admin GST invoice emails with PDF attachment. Returns "SENT", "FAILED" or "NOT_SENT" (SMTP not configured). */
export async function sendOrderEmails(order) {
  const transport = getTransporter();
  if (!transport) {
    logger.warn("SMTP not configured — order emails skipped", { orderNumber: order.orderNumber });
    return "NOT_SENT";
  }

  const gst = calculateOrderGstBreakdown(order, env.business);
  let attachments = [];
  try {
    const pdfBuffer = await generateTaxInvoicePdf(order, env.business);
    attachments = [
      {
        filename: `Tax-Invoice-${order.orderNumber}.pdf`,
        content: pdfBuffer,
        contentType: "application/pdf",
      },
    ];
  } catch (err) {
    logger.error("Failed to generate invoice PDF for email", { orderNumber: order.orderNumber, error: err });
  }

  const { from, adminEmail: adminTo } = env.smtp;
  const jobs = [transport.sendMail({ from, to: order.customerEmail, ...customerEmail(order, gst), attachments })];
  if (adminTo) {
    jobs.push(transport.sendMail({ from, to: adminTo, replyTo: order.customerEmail, ...adminEmail(order, gst), attachments }));
  }

  const results = await Promise.allSettled(jobs);
  const failed = results.filter((r) => r.status === "rejected");
  failed.forEach((r) => logger.error("Email delivery failed", { orderNumber: order.orderNumber, error: r.reason }));
  return failed.length ? "FAILED" : "SENT";
}
