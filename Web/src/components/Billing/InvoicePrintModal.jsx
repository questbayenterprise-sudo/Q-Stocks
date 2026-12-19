import React, { useState } from 'react';
import { Printer, X, FileText, Receipt } from 'lucide-react';
import { amountToWordsINR } from '../../utils/gstCalculator';

const fmtINR = (val) =>
  Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const InvoicePrintModal = ({ invoice, settings, onClose }) => {
  const [previewMode, setPreviewMode] = useState(
    settings.print_format?.startsWith('THERMAL') ? 'THERMAL' : 'A4'
  );

  const isThermal = previewMode === 'THERMAL';
  const shop = invoice.shop || {};
  const customer = invoice.customer || {};
  const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

  const shopLogo =
    shop.image_url && shop.image_url.trim() !== ''
      ? shop.image_url.startsWith('http')
        ? shop.image_url
        : `${baseUrl}/${shop.image_url.replace(/\\/g, '/')}`
      : null;

  const isGstBill =
    invoice.invoice_type === 'TAX_INVOICE' ||
    Number(invoice.cgst_amount || 0) +
      Number(invoice.sgst_amount || 0) +
      Number(invoice.igst_amount || 0) >
      0;

  const netPayable = Math.max(
    0,
    Number(invoice.total_amount || 0) - Number(invoice.exchange_credit_amt || 0)
  );
  const emiAmount = Number(invoice.finance_amount || 0);
  const cashPaid = Math.max(0, Number(invoice.paid_amount || 0) - emiAmount);
  const balanceDue = Number(invoice.balance_due || 0);

  const qrAmount = balanceDue > 0 ? balanceDue : netPayable;
  const upiUri = shop.upi_id
    ? `upi://pay?pa=${encodeURIComponent(shop.upi_id)}&pn=${encodeURIComponent(
        shop.legal_name || shop.name || 'Showroom'
      )}&am=${qrAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(invoice.invoice_no || '')}`
    : '';

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-[150] bg-black/75 backdrop-blur-sm flex items-start justify-center p-4 py-6 overflow-y-auto">
      <div className="bg-slate-200 text-slate-900 rounded-3xl shadow-2xl w-full max-w-4xl overflow-hidden my-auto">
        {/* Sticky Non-Print Toolbar */}
        <div className="print:hidden sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-white border-b border-slate-200">
          <div className="flex items-center gap-2">
            <span className="font-black text-xs uppercase tracking-widest text-slate-500 mr-2">
              Invoice Preview
            </span>
            <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setPreviewMode('A4')}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-black uppercase flex items-center gap-1.5 transition-all cursor-pointer ${
                  !isThermal ? 'bg-[#00A36C] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText size={13} /> A4 Showroom
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode('THERMAL')}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-black uppercase flex items-center gap-1.5 transition-all cursor-pointer ${
                  isThermal ? 'bg-[#00A36C] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Receipt size={13} /> 80mm Thermal
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="bg-[#00A36C] hover:bg-[#00875A] text-white px-5 py-2.5 rounded-xl font-black text-xs flex items-center gap-2 shadow-md cursor-pointer"
            >
              <Printer size={16} /> PRINT NOW
            </button>
            <button
              onClick={onClose}
              className="p-2.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-600 cursor-pointer"
              title="Close"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Preview Stage */}
        <div className="p-4 sm:p-6 bg-slate-200/80">
          {isThermal ? (
            /* =========================================================
               DESIGN 1: CLEAN 80MM THERMAL POS RECEIPT
               ========================================================= */
            <div
              id="printable-invoice"
              className="max-w-[340px] mx-auto bg-white text-black p-5 rounded-2xl shadow-lg text-[11px] font-mono border border-slate-300"
            >
              <div className="text-center border-b border-dashed border-slate-400 pb-3 mb-3">
                <h1 className="font-black text-base uppercase">{shop.legal_name || shop.name || 'Showroom'}</h1>
                {shop.location && <p>{shop.location}</p>}
                {shop.contact_phone && <p>Ph: {shop.contact_phone}</p>}
                {isGstBill && shop.gstin && <p className="font-bold">GSTIN: {shop.gstin}</p>}
                {settings.show_fssai_on_bill && shop.fssai_no && <p>Lic: {shop.fssai_no}</p>}
                <p className="mt-2 font-black text-xs border border-black inline-block px-3 py-0.5 uppercase">
                  {invoice.title || 'TAX INVOICE'}
                </p>
              </div>

              <div className="flex justify-between gap-2 mb-3 border-b border-dashed border-slate-300 pb-2 text-[10px]">
                <div>
                  <p><strong>No:</strong> {invoice.invoice_no}</p>
                  <p><strong>Date:</strong> {new Date(invoice.created_at).toLocaleDateString('en-IN')}</p>
                </div>
                <div className="text-right">
                  <p><strong>To:</strong> {customer.name || 'Walk-in'}</p>
                  {customer.gstin && <p><strong>GST:</strong> {customer.gstin}</p>}
                  {isGstBill && <p><strong>POS:</strong> {invoice.place_of_supply_code}</p>}
                </div>
              </div>

              <div className="border-b border-slate-400 pb-2 mb-2 space-y-2">
                <div className="flex justify-between font-black border-b border-slate-400 pb-1">
                  <span>Particulars</span>
                  <span>Amount</span>
                </div>
                {(invoice.items || []).map((item, i) => (
                  <div key={i} className="border-b border-dashed border-slate-200 pb-1.5 last:border-0">
                    <div className="font-bold">{i + 1}. {item.name}</div>
                    {item.serial_no && <div className="text-[10px]">S/N: {item.serial_no}</div>}
                    {item.warranty_months > 0 && <div className="text-[10px]">Warranty: {item.warranty_months}M</div>}
                    <div className="flex justify-between mt-0.5 text-[10px]">
                      <span>{item.qty} x ₹{fmtINR(item.rate)}{isGstBill ? ` (${item.gst_rate}%)` : ''}</span>
                      <span className="font-bold text-[11px]">₹{fmtINR(item.line_total)}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-1 text-right text-[11px]">
                <p>Taxable: <strong>₹{fmtINR(invoice.sub_total)}</strong></p>
                {settings.show_tax_breakup && isGstBill && (
                  invoice.is_interstate ? (
                    <p>IGST: <strong>₹{fmtINR(invoice.igst_amount)}</strong></p>
                  ) : (
                    <>
                      <p>CGST: <strong>₹{fmtINR(invoice.cgst_amount)}</strong></p>
                      <p>SGST: <strong>₹{fmtINR(invoice.sgst_amount)}</strong></p>
                    </>
                  )
                )}
                {Number(invoice.exchange_credit_amt || 0) > 0 && (
                  <p>Exchange: - ₹{fmtINR(invoice.exchange_credit_amt)}</p>
                )}
                <p className="text-sm font-black border-t border-b border-dashed border-slate-400 py-1.5 my-1">
                  TOTAL: ₹{fmtINR(netPayable)}
                </p>
                {emiAmount > 0 && <p>EMI Financed: ₹{fmtINR(emiAmount)}</p>}
                {cashPaid > 0 && <p>Paid: ₹{fmtINR(cashPaid)}</p>}
                {balanceDue > 0 && <p className="font-bold">Balance Due: ₹{fmtINR(balanceDue)}</p>}
              </div>

              {settings.show_upi_qr_on_bill && upiUri && qrAmount > 0 && (
                <div className="mt-4 pt-3 border-t border-dashed border-slate-300 flex flex-col items-center">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(upiUri)}`}
                    alt="UPI QR"
                    className="w-24 h-24 border p-1 rounded-lg"
                  />
                  <p className="text-[10px] font-bold mt-1">Pay ₹{fmtINR(qrAmount)} ({shop.upi_id})</p>
                </div>
              )}

              <div className="mt-4 pt-2 border-t border-dashed border-slate-400 text-center text-[9px]">
                <p>{settings.invoice_terms}</p>
                <p className="mt-1.5 font-bold">Thank You! Visit Again</p>
              </div>
            </div>
          ) : (
            /* =========================================================
               DESIGN 2: COMMERCIAL SHOWROOM A4 ENTERPRISE TAX INVOICE
               ========================================================= */
            <div
              id="printable-invoice"
              className="bg-white text-slate-900 rounded-2xl shadow-lg overflow-hidden border border-slate-200 text-xs"
            >
              {/* Top Brand Accent Strip */}
              <div className="h-2.5 bg-gradient-to-r from-[#064E3B] via-[#00A36C] to-[#00C781]" />

              <div className="p-6 sm:p-8 space-y-6">
                {/* Header: Showroom Brand Left + Invoice Badge Right */}
                <div className="flex flex-col sm:flex-row justify-between items-start gap-4 pb-5 border-b border-slate-200">
                  <div className="flex items-start gap-4">
                    {shopLogo && (
                      <img
                        src={shopLogo}
                        alt={shop.name}
                        className="w-20 h-16 object-contain rounded-xl border border-slate-200 bg-slate-50 p-1 shrink-0"
                      />
                    )}
                    <div>
                      <h1 className="text-xl font-black text-slate-900 uppercase tracking-tight">
                        {shop.legal_name || shop.name || 'Showroom'}
                      </h1>
                      {shop.location && <p className="text-slate-600 mt-0.5">{shop.location}{shop.pincode ? ` - ${shop.pincode}` : ''}</p>}
                      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1.5 text-[11px] font-semibold text-slate-700">
                        {shop.contact_phone && <span>Ph: {shop.contact_phone}</span>}
                        {settings.show_fssai_on_bill && shop.fssai_no && <span>Lic No: {shop.fssai_no}</span>}
                      </div>
                      {isGstBill && shop.gstin && (
                        <span className="inline-block mt-2 px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[#064E3B] font-black text-[11px]">
                          GSTIN: {shop.gstin}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="sm:text-right shrink-0">
                    <span className="inline-block px-4 py-1.5 rounded-xl bg-[#064E3B] text-white font-black text-sm uppercase tracking-wider">
                      {invoice.title || 'TAX INVOICE'}
                    </span>
                    <div className="mt-3 space-y-0.5 text-[11px]">
                      <p><span className="text-slate-500">Invoice No:</span> <strong className="text-slate-900">{invoice.invoice_no}</strong></p>
                      <p><span className="text-slate-500">Date:</span> <strong>{new Date(invoice.created_at).toLocaleString('en-IN')}</strong></p>
                      {isGstBill && (
                        <p><span className="text-slate-500">Place of Supply:</span> <strong>State {invoice.place_of_supply_code}</strong></p>
                      )}
                    </div>
                  </div>
                </div>

                {/* 2-Column Customer & Finance/Payment Info Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                    <p className="text-[10px] font-black uppercase tracking-widest text-[#00875A] mb-1.5">
                      Billed To (Customer)
                    </p>
                    <p className="text-sm font-black text-slate-900 uppercase">
                      {customer.name || 'Walk-in Customer'}
                    </p>
                    {customer.phone && <p className="text-slate-600 mt-0.5">Ph: {customer.phone}</p>}
                    {customer.address && <p className="text-slate-600 mt-0.5">{customer.address}</p>}
                    <p className="mt-1.5 text-[11px] font-bold text-slate-700">
                      {customer.gstin ? `Customer GSTIN: ${customer.gstin}` : 'Consumer / B2C Supply'}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-widest text-[#00875A] mb-1.5">
                      Billing &amp; Delivery Summary
                    </p>
                    <p className="flex justify-between"><span className="text-slate-500">Supply Type:</span> <strong>{invoice.supply_type || 'B2C'} ({invoice.is_interstate ? 'Inter-State' : 'Intra-State'})</strong></p>
                    <p className="flex justify-between"><span className="text-slate-500">Reverse Charge:</span> <strong>No</strong></p>
                    {invoice.finance_details?.financer_name && (
                      <p className="flex justify-between"><span className="text-slate-500">Financer / EMI:</span> <strong>{invoice.finance_details.financer_name} ({invoice.finance_details.do_number || 'Loan'})</strong></p>
                    )}
                    {invoice.exchange_item?.item_description && (
                      <p className="flex justify-between"><span className="text-slate-500">Trade-In Exchange:</span> <strong>{invoice.exchange_item.item_description}</strong></p>
                    )}
                  </div>
                </div>

                {/* Items Table */}
                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#064E3B] text-white text-[10px] font-black uppercase tracking-wider">
                        <th className="py-3 px-3 w-8">#</th>
                        <th className="py-3 px-3">Item &amp; Serial / Warranty</th>
                        {settings.show_hsn_on_bill && <th className="py-3 px-3">HSN/SAC</th>}
                        <th className="py-3 px-3 text-center">Qty</th>
                        <th className="py-3 px-3 text-right">Rate</th>
                        <th className="py-3 px-3 text-right">Taxable</th>
                        {isGstBill && <th className="py-3 px-3 text-right">GST</th>}
                        <th className="py-3 px-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {(invoice.items || []).map((item, i) => (
                        <tr key={i} className={i % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}>
                          <td className="py-3 px-3 font-bold text-slate-500">{i + 1}</td>
                          <td className="py-3 px-3">
                            <p className="font-black text-slate-900 uppercase">{item.name}</p>
                            <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-slate-600 mt-0.5">
                              {item.serial_no && <span><strong>S/N / Chassis:</strong> {item.serial_no}</span>}
                              {item.warranty_months > 0 && <span><strong>Warranty:</strong> {item.warranty_months} Months</span>}
                            </div>
                          </td>
                          {settings.show_hsn_on_bill && (
                            <td className="py-3 px-3 font-semibold text-slate-700">{item.hsn_sac_code || '—'}</td>
                          )}
                          <td className="py-3 px-3 text-center font-bold">{item.qty} {item.uom || ''}</td>
                          <td className="py-3 px-3 text-right font-semibold">₹{fmtINR(item.rate)}</td>
                          <td className="py-3 px-3 text-right font-semibold">₹{fmtINR(item.taxable_value ?? item.line_total)}</td>
                          {isGstBill && (
                            <td className="py-3 px-3 text-right">
                              <span className="font-bold">{item.gst_rate}%</span>
                              <div className="text-[10px] text-slate-500">
                                ₹{fmtINR(Number(item.cgst_amount || 0) + Number(item.sgst_amount || 0) + Number(item.igst_amount || 0))}
                              </div>
                            </td>
                          )}
                          <td className="py-3 px-3 text-right font-black text-slate-900">₹{fmtINR(item.line_total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Bottom Grid: Left (Words, Bank, UPI QR, Terms) | Right (Totals & Signatory) */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pt-2">
                  {/* Left 7 Cols */}
                  <div className="md:col-span-7 space-y-4">
                    <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/70">
                      <p className="text-[9px] font-black uppercase tracking-widest text-[#00875A]">
                        Amount Chargeable (In Words)
                      </p>
                      <p className="font-black text-slate-900 mt-0.5 italic">
                        {amountToWordsINR(netPayable)}
                      </p>
                    </div>

                    {/* Bank + UPI QR */}
                    {(shop.bank_acc_no || (settings.show_upi_qr_on_bill && upiUri && qrAmount > 0)) && (
                      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl border border-slate-200 bg-slate-50/50">
                        {shop.bank_acc_no ? (
                          <div className="space-y-0.5 text-[11px]">
                            <p className="text-[9px] font-black uppercase tracking-widest text-slate-500 mb-1">
                              Company Bank Details
                            </p>
                            <p><strong>Bank:</strong> {shop.bank_name}</p>
                            <p><strong>A/C No:</strong> {shop.bank_acc_no}</p>
                            <p><strong>IFSC:</strong> {shop.bank_ifsc}</p>
                          </div>
                        ) : (
                          <div className="text-[11px] text-slate-600">
                            <p className="font-black uppercase text-[10px] text-slate-800">Pay via UPI</p>
                            <p>Scan QR to pay exact balance securely.</p>
                            <p className="font-bold text-[#00875A] mt-0.5">{shop.upi_id}</p>
                          </div>
                        )}

                        {settings.show_upi_qr_on_bill && upiUri && qrAmount > 0 && (
                          <div className="flex flex-col items-center">
                            <img
                              src={`https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=${encodeURIComponent(upiUri)}`}
                              alt="UPI QR"
                              className="w-20 h-20 border border-slate-300 p-1 rounded-xl bg-white"
                            />
                            <span className="text-[9px] font-black mt-1 text-slate-700">₹{fmtINR(qrAmount)}</span>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="text-[10px] text-slate-500 leading-relaxed">
                      <p className="font-black uppercase text-slate-700 mb-0.5">Terms &amp; Conditions</p>
                      <p>{settings.invoice_terms}</p>
                    </div>
                  </div>

                  {/* Right 5 Cols: Totals + Signatory */}
                  <div className="md:col-span-5 flex flex-col justify-between space-y-4">
                    <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-600">Taxable Value</span>
                        <span className="font-bold">₹{fmtINR(invoice.sub_total)}</span>
                      </div>

                      {settings.show_tax_breakup && isGstBill && (
                        invoice.is_interstate ? (
                          <div className="flex justify-between">
                            <span className="text-slate-600">IGST</span>
                            <span className="font-bold">₹{fmtINR(invoice.igst_amount)}</span>
                          </div>
                        ) : (
                          <>
                            <div className="flex justify-between">
                              <span className="text-slate-600">CGST</span>
                              <span className="font-bold">₹{fmtINR(invoice.cgst_amount)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-600">SGST</span>
                              <span className="font-bold">₹{fmtINR(invoice.sgst_amount)}</span>
                            </div>
                          </>
                        )
                      )}

                      {Number(invoice.round_off || 0) !== 0 && (
                        <div className="flex justify-between">
                          <span className="text-slate-600">Round Off</span>
                          <span className="font-bold">₹{fmtINR(invoice.round_off)}</span>
                        </div>
                      )}

                      {Number(invoice.exchange_credit_amt || 0) > 0 && (
                        <div className="flex justify-between text-[#00875A]">
                          <span>Exchange Credit</span>
                          <span className="font-bold">- ₹{fmtINR(invoice.exchange_credit_amt)}</span>
                        </div>
                      )}

                      <div className="flex justify-between items-center p-3 rounded-xl bg-[#00A36C] text-white mt-2">
                        <span className="font-black text-[11px] uppercase tracking-wider">Net Payable</span>
                        <span className="font-black text-lg">₹{fmtINR(netPayable)}</span>
                      </div>

                      {emiAmount > 0 && (
                        <div className="flex justify-between pt-1 text-blue-700 font-bold">
                          <span>EMI Financed</span>
                          <span>₹{fmtINR(emiAmount)}</span>
                        </div>
                      )}
                      {cashPaid > 0 && (
                        <div className="flex justify-between font-bold text-slate-700">
                          <span>Paid Now</span>
                          <span>₹{fmtINR(cashPaid)}</span>
                        </div>
                      )}
                      {balanceDue > 0 && (
                        <div className="flex justify-between font-black text-red-600 border-t border-slate-200 pt-1.5">
                          <span>Balance Due</span>
                          <span>₹{fmtINR(balanceDue)}</span>
                        </div>
                      )}
                    </div>

                    {/* Authorized Signatory Box */}
                    <div className="p-4 rounded-2xl border border-slate-200 text-right pt-10">
                      <p className="text-[10px] font-bold text-slate-500 uppercase">
                        For {shop.legal_name || shop.name || 'Showroom'}
                      </p>
                      <p className="text-xs font-black text-slate-900 mt-1">
                        Authorized Signatory
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default InvoicePrintModal;