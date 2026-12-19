export const round2 = (num) => Math.round((Number(num) + Number.EPSILON) * 100) / 100;

/**
 * Determine Invoice Type & Title based on GST Settings
 */
export const getInvoiceMeta = (settings, isEstimate = false) => {
  if (isEstimate) {
    return { invoice_type: 'ESTIMATE', title: 'ESTIMATE / QUOTATION' };
  }
  if (!settings.enable_gst || settings.gst_reg_type === 'UNREGISTERED') {
    return { invoice_type: 'BILL_OF_SUPPLY', title: 'RETAIL INVOICE' };
  }
  if (settings.gst_reg_type === 'COMPOSITION') {
    return { invoice_type: 'BILL_OF_SUPPLY', title: 'BILL OF SUPPLY (COMPOSITION)' };
  }
  return { invoice_type: 'TAX_INVOICE', title: 'TAX INVOICE' };
};

/**
 * Calculate single line item GST (Supports Goods HSN & Services SAC, Inclusive & Exclusive)
 */
export const calculateLineItem = (item, { settings, isInterstate }) => {
  const qty = Number(item.qty || 0);
  const rate = Number(item.rate || 0);
  const discountPct = Number(item.discount_percent || 0);
  const isFreeWarranty = Boolean(item.is_covered_free);

  if (isFreeWarranty || qty <= 0) {
    return {
      ...item,
      discount_amount: 0,
      taxable_value: 0,
      gst_rate: 0,
      cgst_rate: 0, cgst_amount: 0,
      sgst_rate: 0, sgst_amount: 0,
      igst_rate: 0, igst_amount: 0,
      line_total: 0,
    };
  }

  const gstActive = settings.enable_gst && settings.gst_reg_type === 'REGULAR';
  const gstRate = gstActive ? Number(item.gst_rate || 0) : 0;
  const isInclusive = item.is_tax_inclusive ?? settings.default_tax_inclusive;

  const grossAmount = round2(qty * rate);
  const discountAmount = round2((grossAmount * discountPct) / 100);
  const netAfterDiscount = round2(Math.max(0, grossAmount - discountAmount));

  let taxableValue = netAfterDiscount;
  let totalTax = 0;

  if (gstActive && gstRate > 0) {
    if (isInclusive) {
      // Reverse GST calculation: Base = Net / (1 + rate/100)
      taxableValue = round2(netAfterDiscount / (1 + gstRate / 100));
      totalTax = round2(netAfterDiscount - taxableValue);
    } else {
      taxableValue = netAfterDiscount;
      totalTax = round2((taxableValue * gstRate) / 100);
    }
  }

  let cgstRate = 0, cgstAmt = 0, sgstRate = 0, sgstAmt = 0, igstRate = 0, igstAmt = 0;

  if (gstActive && gstRate > 0) {
    if (isInterstate) {
      igstRate = gstRate;
      igstAmt = totalTax;
    } else {
      cgstRate = gstRate / 2;
      sgstRate = gstRate / 2;
      cgstAmt = round2(totalTax / 2);
      sgstAmt = round2(totalTax - cgstAmt); // avoids 1 paisa rounding drift
    }
  }

  const lineTotal = round2(taxableValue + cgstAmt + sgstAmt + igstAmt);

  return {
    ...item,
    discount_amount: discountAmount,
    taxable_value: taxableValue,
    gst_rate: gstRate,
    cgst_rate: cgstRate,
    cgst_amount: cgstAmt,
    sgst_rate: sgstRate,
    sgst_amount: sgstAmt,
    igst_rate: igstRate,
    igst_amount: igstAmt,
    line_total: lineTotal,
  };
};

/**
 * Full Enterprise Invoice Calculation (Goods + Services + Exchange + Loyalty + RoundOff)
 */
export const calculateInvoiceTotals = ({
  items = [],
  settings,
  shopStateCode = '33',
  customerStateCode = '33',
  billDiscountAmount = 0,
  exchangeCredit = 0,
  loyaltyDiscount = 0,
  couponDiscount = 0,
}) => {
  const isInterstate = Boolean(
    settings.enable_gst &&
    shopStateCode &&
    customerStateCode &&
    shopStateCode !== customerStateCode
  );

  const computedItems = items.map((item) =>
    calculateLineItem(item, { settings, isInterstate })
  );

  const subTotal = round2(computedItems.reduce((s, i) => s + i.taxable_value, 0));
  const itemDiscounts = round2(computedItems.reduce((s, i) => s + i.discount_amount, 0));
  const cgstTotal = round2(computedItems.reduce((s, i) => s + i.cgst_amount, 0));
  const sgstTotal = round2(computedItems.reduce((s, i) => s + i.sgst_amount, 0));
  const igstTotal = round2(computedItems.reduce((s, i) => s + i.igst_amount, 0));
  const grossTaxTotal = round2(cgstTotal + sgstTotal + igstTotal);

  const extraDeductions = round2(
    Number(billDiscountAmount || 0) +
    Number(loyaltyDiscount || 0) +
    Number(couponDiscount || 0)
  );

  const rawTotal = round2(Math.max(0, subTotal + grossTaxTotal - extraDeductions));
  const roundedTotal = settings.enable_round_off ? Math.round(rawTotal) : rawTotal;
  const roundOff = round2(roundedTotal - rawTotal);

  // Net Payable after Trade-In / Exchange offer
  const netPayable = round2(Math.max(0, roundedTotal - Number(exchangeCredit || 0)));

  return {
    isInterstate,
    computedItems,
    subTotal,
    itemDiscounts,
    cgstTotal,
    sgstTotal,
    igstTotal,
    totalTax: grossTaxTotal,
    roundOff,
    grandTotal: roundedTotal,
    netPayable,
    requiresEwayBill: roundedTotal >= Number(settings.eway_bill_threshold || 50000),
  };
};

/**
 * Convert Amount to Indian Rupees in Words (Mandatory for GST Rule 46 A4 Invoices)
 */
export const amountToWordsINR = (amount) => {
  const num = Math.floor(Number(amount || 0));
  if (num === 0) return 'Rupees Zero Only';
  const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ',
    'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const inWords = (n) => {
    if (n < 20) return a[n];
    if (n < 100) return b[Math.floor(n / 10)] + (n % 10 ? ' ' + a[n % 10] : ' ');
    if (n < 1000) return a[Math.floor(n / 100)] + 'Hundred ' + (n % 100 ? 'and ' + inWords(n % 100) : '');
    if (n < 100000) return inWords(Math.floor(n / 1000)) + 'Thousand ' + inWords(n % 1000);
    if (n < 10000000) return inWords(Math.floor(n / 100000)) + 'Lakh ' + inWords(n % 100000);
    return inWords(Math.floor(n / 10000000)) + 'Crore ' + inWords(n % 10000000);
  };

  return `Rupees ${inWords(num).trim()} Only`;
};