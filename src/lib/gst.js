// Indian GST invoice calculations and metadata helpers.
// All monetary amounts are integer paise to match pricing-rules.js and Prisma.

export const DEFAULT_SELLER = {
  legalName: "Aaurawell Nutra",
  gstin: "24ACQFA1226Q1Z3",
  address: "Ahmedabad, Gujarat, India",
  state: "Gujarat",
  stateCode: "24",
  email: "support@aaurawell.com",
  phone: "+91 95756 69166",
  defaultHsn: "21069099", // Food preparations / nutraceutical gummies
  shippingSac: "996812", // Courier / delivery services
  defaultGstRate: 5, // 5% GST (2.5% CGST + 2.5% SGST intra-state, 5% IGST inter-state)
};

export const INDIAN_STATE_CODES = {
  "andaman and nicobar islands": "35",
  "andhra pradesh": "37",
  "arunachal pradesh": "12",
  "assam": "18",
  "bihar": "10",
  "chandigarh": "04",
  "chhattisgarh": "22",
  "dadra and nagar haveli and daman and diu": "26",
  "delhi": "07",
  "goa": "30",
  "gujarat": "24",
  "haryana": "06",
  "himachal pradesh": "02",
  "jammu and kashmir": "01",
  "jharkhand": "20",
  "karnataka": "29",
  "kerala": "32",
  "ladakh": "38",
  "lakshadweep": "31",
  "madhya pradesh": "23",
  "maharashtra": "27",
  "manipur": "14",
  "meghalaya": "17",
  "mizoram": "15",
  "nagaland": "13",
  "odisha": "21",
  "puducherry": "34",
  "punjab": "03",
  "rajasthan": "08",
  "sikkim": "11",
  "tamil nadu": "33",
  "telangana": "36",
  "tripura": "16",
  "uttar pradesh": "09",
  "uttarakhand": "05",
  "west bengal": "19",
};

const CODE_TO_STATE = Object.fromEntries(
  Object.entries(INDIAN_STATE_CODES).map(([name, code]) => [
    code,
    name.replace(/\b\w/g, (c) => c.toUpperCase()),
  ])
);

export function getStateCode(stateName) {
  if (!stateName) return "";
  return INDIAN_STATE_CODES[String(stateName).trim().toLowerCase()] || "";
}

export function getSellerProfile(overrides = {}) {
  const gstin = String(overrides.gstin || DEFAULT_SELLER.gstin).trim().toUpperCase();
  const stateCode = gstin.slice(0, 2) || DEFAULT_SELLER.stateCode;
  const state = overrides.state || CODE_TO_STATE[stateCode] || DEFAULT_SELLER.state;
  return {
    legalName: overrides.legalName || DEFAULT_SELLER.legalName,
    gstin,
    address: overrides.address || DEFAULT_SELLER.address,
    state,
    stateCode,
    email: overrides.email || DEFAULT_SELLER.email,
    phone: overrides.phone || DEFAULT_SELLER.phone,
    defaultHsn: overrides.defaultHsn || DEFAULT_SELLER.defaultHsn,
    shippingSac: overrides.shippingSac || DEFAULT_SELLER.shippingSac,
    defaultGstRate: Number(overrides.defaultGstRate ?? DEFAULT_SELLER.defaultGstRate),
  };
}

/**
 * Derives a GST-compliant (<= 16 chars) invoice number from the order number.
 * Example: AW261213ABC123 -> INV-261213ABC123
 */
export function getInvoiceNumber(orderNumber) {
  const clean = String(orderNumber || "").trim().toUpperCase();
  if (!clean) return "INV-UNKNOWN";
  const body = clean.startsWith("AW") ? clean.slice(2) : clean;
  return `INV-${body}`.slice(0, 16);
}

/**
 * Splits a GST-inclusive amount in paise into taxable value + CGST/SGST or IGST.
 * All returned values are integer paise and strictly satisfy:
 *   taxablePaise + cgstPaise + sgstPaise + igstPaise === inclusivePaise
 */
export function splitInclusiveGst(inclusivePaise, gstRatePercent, isIntraState) {
  const gross = Math.max(0, Math.round(Number(inclusivePaise) || 0));
  const rate = Math.max(0, Number(gstRatePercent) || 0);
  if (gross === 0 || rate === 0) {
    return {
      grossPaise: gross,
      taxablePaise: gross,
      gstRate: rate,
      cgstRate: 0,
      sgstRate: 0,
      igstRate: 0,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: 0,
      totalTaxPaise: 0,
    };
  }

  const taxablePaise = Math.round((gross * 100) / (100 + rate));
  const totalTaxPaise = gross - taxablePaise;

  if (isIntraState) {
    const cgstPaise = Math.floor(totalTaxPaise / 2);
    const sgstPaise = totalTaxPaise - cgstPaise;
    return {
      grossPaise: gross,
      taxablePaise,
      gstRate: rate,
      cgstRate: rate / 2,
      sgstRate: rate / 2,
      igstRate: 0,
      cgstPaise,
      sgstPaise,
      igstPaise: 0,
      totalTaxPaise,
    };
  }

  return {
    grossPaise: gross,
    taxablePaise,
    gstRate: rate,
    cgstRate: 0,
    sgstRate: 0,
    igstRate: rate,
    cgstPaise: 0,
    sgstPaise: 0,
    igstPaise: totalTaxPaise,
    totalTaxPaise,
  };
}

function buildExclusiveGstLine(taxablePaise, totalTaxPaise, gstRatePercent, isIntraState) {
  const taxable = Math.max(0, Math.round(Number(taxablePaise) || 0));
  const tax = Math.max(0, Math.round(Number(totalTaxPaise) || 0));
  const rate = Math.max(0, Number(gstRatePercent) || 0);

  if (tax === 0 || rate === 0) {
    return {
      grossPaise: taxable,
      taxablePaise: taxable,
      gstRate: rate,
      cgstRate: 0,
      sgstRate: 0,
      igstRate: 0,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: 0,
      totalTaxPaise: 0,
    };
  }

  if (isIntraState) {
    const cgstPaise = Math.floor(tax / 2);
    const sgstPaise = tax - cgstPaise;
    return {
      grossPaise: taxable + tax,
      taxablePaise: taxable,
      gstRate: rate,
      cgstRate: rate / 2,
      sgstRate: rate / 2,
      igstRate: 0,
      cgstPaise,
      sgstPaise,
      igstPaise: 0,
      totalTaxPaise: tax,
    };
  }

  return {
    grossPaise: taxable + tax,
    taxablePaise: taxable,
    gstRate: rate,
    cgstRate: 0,
    sgstRate: 0,
    igstRate: rate,
    cgstPaise: 0,
    sgstPaise: 0,
    igstPaise: tax,
    totalTaxPaise: tax,
  };
}

/**
 * Computes a complete GST breakdown for an order.
 * - When `order.taxAmount > 0`, GST is treated as exclusive (added on top of subtotal + shipping - discount).
 * - When `order.taxAmount === 0` (legacy orders), GST is split inclusively from `order.totalAmount`.
 */
export function calculateOrderGstBreakdown(order, sellerOverrides = {}) {
  const seller = getSellerProfile(sellerOverrides);
  const placeOfSupplyCode = getStateCode(order.state);
  const isIntraState =
    Boolean(placeOfSupplyCode && placeOfSupplyCode === seller.stateCode) ||
    String(order.state || "").trim().toLowerCase() === seller.state.toLowerCase();

  const rawItems = Array.isArray(order.items) ? order.items : [];
  const itemsGrossSum = rawItems.reduce((sum, item) => sum + (item.totalPrice || 0), 0);
  const discountTotal = Math.max(0, order.discountAmount || 0);
  const orderTaxPaise = Math.max(0, Math.round(Number(order.taxAmount) || 0));
  const isGstInclusive = orderTaxPaise === 0;

  let remainingDiscount = Math.min(discountTotal, itemsGrossSum);
  const baseItemLines = rawItems.map((item, idx) => {
    const grossBeforeDiscount = Math.max(0, item.totalPrice || 0);
    let lineDiscount = 0;
    if (remainingDiscount > 0 && itemsGrossSum > 0) {
      lineDiscount =
        idx === rawItems.length - 1
          ? remainingDiscount
          : Math.min(remainingDiscount, Math.round((discountTotal * grossBeforeDiscount) / itemsGrossSum));
      remainingDiscount -= lineDiscount;
    }
    const netAmount = Math.max(0, grossBeforeDiscount - lineDiscount);
    return { item, idx, lineDiscount, netAmount };
  });

  const shippingAmount = Math.max(0, order.shippingAmount || 0);
  const remainingAfterItems = Math.max(0, discountTotal - itemsGrossSum);
  const shippingDiscount = remainingAfterItems > 0 && shippingAmount > 0 ? Math.min(remainingAfterItems, shippingAmount) : 0;
  const netShipping = Math.max(0, shippingAmount - shippingDiscount);

  let itemLines;
  let shippingLine = null;

  if (isGstInclusive) {
    itemLines = baseItemLines.map(({ item, idx, lineDiscount, netAmount }) => {
      const tax = splitInclusiveGst(netAmount, seller.defaultGstRate, isIntraState);
      const qty = Math.max(1, item.quantity || 1);
      return {
        index: idx + 1,
        productName: item.productName,
        productSku: item.productSku || "",
        hsn: seller.defaultHsn,
        quantity: qty,
        unitPricePaise: item.unitPrice,
        discountPaise: lineDiscount,
        unitTaxablePaise: Math.round(tax.taxablePaise / qty),
        ...tax,
      };
    });

    if (shippingAmount > 0) {
      const shippingTax = splitInclusiveGst(netShipping, seller.defaultGstRate, isIntraState);
      shippingLine = {
        index: itemLines.length + 1,
        productName: "Shipping & Handling Charges",
        productSku: "SHIPPING",
        hsn: seller.shippingSac,
        quantity: 1,
        unitPricePaise: shippingAmount,
        discountPaise: shippingDiscount,
        unitTaxablePaise: shippingTax.taxablePaise,
        ...shippingTax,
      };
    }
  } else {
    const allNetAmounts = [
      ...baseItemLines.map((l) => l.netAmount),
      ...(shippingAmount > 0 ? [netShipping] : []),
    ];
    const totalTaxableSum = allNetAmounts.reduce((s, a) => s + a, 0);
    let lastPositiveIdx = -1;
    for (let i = allNetAmounts.length - 1; i >= 0; i--) {
      if (allNetAmounts[i] > 0) {
        lastPositiveIdx = i;
        break;
      }
    }

    let remainingTax = orderTaxPaise;
    const allocatedTaxes = allNetAmounts.map((amt, i) => {
      if (amt <= 0 || totalTaxableSum <= 0) return 0;
      if (i === lastPositiveIdx) {
        const t = remainingTax;
        remainingTax = 0;
        return t;
      }
      const t = Math.min(remainingTax, Math.round((orderTaxPaise * amt) / totalTaxableSum));
      remainingTax -= t;
      return t;
    });

    itemLines = baseItemLines.map(({ item, idx, lineDiscount, netAmount }) => {
      const tax = buildExclusiveGstLine(netAmount, allocatedTaxes[idx], seller.defaultGstRate, isIntraState);
      const qty = Math.max(1, item.quantity || 1);
      return {
        index: idx + 1,
        productName: item.productName,
        productSku: item.productSku || "",
        hsn: seller.defaultHsn,
        quantity: qty,
        unitPricePaise: item.unitPrice,
        discountPaise: lineDiscount,
        unitTaxablePaise: Math.round(tax.taxablePaise / qty),
        ...tax,
      };
    });

    if (shippingAmount > 0) {
      const shippingTax = buildExclusiveGstLine(
        netShipping,
        allocatedTaxes[baseItemLines.length],
        seller.defaultGstRate,
        isIntraState
      );
      shippingLine = {
        index: itemLines.length + 1,
        productName: "Shipping & Handling Charges",
        productSku: "SHIPPING",
        hsn: seller.shippingSac,
        quantity: 1,
        unitPricePaise: shippingAmount,
        discountPaise: shippingDiscount,
        unitTaxablePaise: shippingTax.taxablePaise,
        ...shippingTax,
      };
    }
  }

  const allTaxedLines = shippingLine ? [...itemLines, shippingLine] : itemLines;
  const totalTaxablePaise = allTaxedLines.reduce((s, l) => s + l.taxablePaise, 0);
  const totalCgstPaise = allTaxedLines.reduce((s, l) => s + l.cgstPaise, 0);
  const totalSgstPaise = allTaxedLines.reduce((s, l) => s + l.sgstPaise, 0);
  const totalIgstPaise = allTaxedLines.reduce((s, l) => s + l.igstPaise, 0);
  const totalTaxPaise = totalCgstPaise + totalSgstPaise + totalIgstPaise;
  const computedTotalPaise = totalTaxablePaise + totalTaxPaise;

  return {
    seller,
    invoiceNumber: getInvoiceNumber(order.orderNumber),
    invoiceDate: order.paidAt || order.createdAt || new Date(),
    placeOfSupply: placeOfSupplyCode ? `${order.state} (${placeOfSupplyCode})` : order.state || "India",
    placeOfSupplyCode,
    isIntraState,
    isGstInclusive,
    supplyType: isIntraState ? "Intra-State (CGST + SGST)" : "Inter-State (IGST)",
    itemLines,
    shippingLine,
    allLines: allTaxedLines,
    subtotalPaise: order.subtotal ?? itemsGrossSum,
    discountPaise: discountTotal,
    couponCode: order.couponCode || null,
    shippingPaise: shippingAmount,
    totalTaxablePaise,
    totalCgstPaise,
    totalSgstPaise,
    totalIgstPaise,
    totalTaxPaise,
    grandTotalPaise: order.totalAmount ?? computedTotalPaise,
  };
}

const ONES = [
  "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
  "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function twoDigitsToWords(n) {
  if (n === 0) return "";
  if (n < 20) return ONES[n];
  return TENS[Math.floor(n / 10)] + (n % 10 ? ` ${ONES[n % 10]}` : "");
}

function integerToIndianWords(num) {
  if (num === 0) return "Zero";
  const parts = [];
  const crore = Math.floor(num / 10_000_000);
  num %= 10_000_000;
  const lakh = Math.floor(num / 100_000);
  num %= 100_000;
  const thousand = Math.floor(num / 1000);
  num %= 1000;
  const hundred = Math.floor(num / 100);
  const rest = num % 100;

  if (crore) parts.push(`${integerToIndianWords(crore)} Crore`);
  if (lakh) parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  if (hundred) parts.push(`${ONES[hundred]} Hundred`);
  if (rest) parts.push(twoDigitsToWords(rest));
  return parts.join(" ");
}

export function amountInWordsINR(paise) {
  const totalPaise = Math.max(0, Math.round(Number(paise) || 0));
  const rupees = Math.floor(totalPaise / 100);
  const remPaise = totalPaise % 100;
  const rupeePart = `Rupees ${integerToIndianWords(rupees)}`;
  if (remPaise === 0) return `${rupeePart} Only`;
  return `${rupeePart} and ${twoDigitsToWords(remPaise)} Paise Only`;
}

export function formatRs(paise) {
  const num = (Number(paise) || 0) / 100;
  const formatted = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
  return `Rs. ${formatted}`;
}
