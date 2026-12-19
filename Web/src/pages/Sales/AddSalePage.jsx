import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Plus, Trash2, ShoppingCart, Loader2, X,
  Barcode, RefreshCw, CreditCard, ShieldAlert, Printer
} from 'lucide-react';
import { getProducts } from '../../api/productApi';
import { getCustomers, createCustomer } from '../../api/customerApi';
import { fetchShops } from '../../api/shopApi';
import { getAvailableSerials, createEnterpriseSale, verifyManagerPin } from '../../api/billingApi';
import { useSettings } from '../../context/SettingsContext';
import { calculateInvoiceTotals, getInvoiceMeta } from '../../utils/gstCalculator';
import InvoicePrintModal from '../../components/Billing/InvoicePrintModal';
import CustomSelect from '../../components/Common/CustomSelect';

const NO_SPINNER =
  '[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none';

const emptyLine = () => ({
  product_id: '',
  name: '',
  item_type: 'GOODS',
  hsn_sac_code: '',
  uom: 'PCS',
  qty: 1,
  rate: 0,
  discount_percent: 0,
  gst_rate: 18,
  is_tax_inclusive: true,
  track_serial: false,
  serial_id: null,
  serial_no: '',
  warranty_months: 0,
  is_covered_free: false,
});

const PAYMENT_OPTIONS = [
  { value: 'Cash', label: 'Cash' },
  { value: 'UPI', label: 'UPI / G-Pay' },
  { value: 'Card', label: 'Card' },
  { value: 'Bank', label: 'Bank Transfer' },
];

const AddSalePage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { settings, refreshSettings } = useSettings();

  const sourceJobCard = location.state?.jobCard || null;
  const sourceQuote = location.state?.quotation || null;

  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [shops, setShops] = useState([]);
  const [loading, setLoading] = useState(false);

  const [selectedShopId, setSelectedShopId] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [items, setItems] = useState([emptyLine()]);
  const [billDiscount, setBillDiscount] = useState(0);

  // Split Payments
  const [payments, setPayments] = useState([{ mode: 'Cash', paymode_id: 1, amount: 0, reference_no: '' }]);

  // Exchange / Trade-In State
  const [useExchange, setUseExchange] = useState(false);
  const [exchangeItem, setExchangeItem] = useState({ item_description: '', serial_or_imei: '', assessed_value: 0 });

  // EMI / Finance State
  const [useEmi, setUseEmi] = useState(false);
  const [emiDetails, setEmiDetails] = useState({ financer_name: 'Bajaj Finserv', do_number: '', down_payment: 0, loan_amount: 0, tenure_months: 6 });

  // Serial Picker Modal
  const [serialModal, setSerialModal] = useState({ open: false, rowIndex: null, list: [], loading: false });

  // Manager PIN Approval Modal
  const [pinModal, setPinModal] = useState({ open: false, pin: '', error: '' });
  const [approvedBy, setApprovedBy] = useState(null);

  // Quick Add Customer Modal
  const [showCustModal, setShowCustModal] = useState(false);
  const [newCust, setNewCust] = useState({ name: '', phone: '', customer_type: 'B2C', gstin: '', state_code: '33' });

  // Post-save Print Preview Modal
  const [savedInvoice, setSavedInvoice] = useState(null);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) return navigate('/');
    const user = JSON.parse(userStr);
    const roleKey = user.UserType || user.userType_id || 'admin';

    Promise.allSettled([getProducts(), getCustomers(), fetchShops(user.id, roleKey)]).then(
      ([pRes, cRes, sRes]) => {
        if (pRes.status === 'fulfilled') setProducts(Array.isArray(pRes.value) ? pRes.value : []);
        if (cRes.status === 'fulfilled') setCustomers(Array.isArray(cRes.value) ? cRes.value : []);
        if (sRes.status === 'fulfilled') {
          const sList = Array.isArray(sRes.value) ? sRes.value : [];
          setShops(sList);
          if (sList.length > 0) {
            setSelectedShopId(String(sourceJobCard?.shop_id || sourceQuote?.shop_id || sList[0].id));
          }
        }
        if (sourceJobCard) {
          setSelectedCustomerId(String(sourceJobCard.customer_id));
          if (sourceJobCard.items?.length) setItems(sourceJobCard.items);
        } else if (sourceQuote) {
          setSelectedCustomerId(String(sourceQuote.customer_id));
          if (sourceQuote.items?.length) setItems(sourceQuote.items);
        }
      }
    );
  }, [navigate, sourceJobCard, sourceQuote]);

  useEffect(() => {
    if (selectedShopId) refreshSettings(selectedShopId);
  }, [selectedShopId, refreshSettings]);

  const activeShop = useMemo(
    () => shops.find((s) => String(s.id) === String(selectedShopId)),
    [shops, selectedShopId]
  );
  const activeCustomer = useMemo(
    () => customers.find((c) => String(c.id) === String(selectedCustomerId)),
    [customers, selectedCustomerId]
  );

  const shopOptions = useMemo(
    () =>
      shops.map((s) => ({
        value: String(s.id),
        label: s.name,
        subLabel: s.location,
        tag: s.invoice_prefix || 'BR',
      })),
    [shops]
  );

  const customerOptions = useMemo(
    () => [
      { value: '', label: 'Walk-in Customer', subLabel: 'Cash counter retail buyer', tag: 'B2C' },
      ...customers.map((c) => ({
        value: String(c.id),
        label: c.name,
        subLabel: c.gstin ? `GSTIN: ${c.gstin}` : c.phone || 'No phone',
        tag: c.gstin ? 'B2B' : 'B2C',
      })),
    ],
    [customers]
  );

  const productOptions = useMemo(
    () =>
      products.map((p) => {
        const type = p.item_type || 'GOODS';
        const code = type === 'GOODS' ? p.hsn_code : p.sac_code;
        return {
          value: String(p.id),
          label: p.name,
          subLabel: `₹${Number(p.base_price || 0).toLocaleString('en-IN')} • GST ${p.gst_rate ?? 0}%${code ? ` • ${code}` : ''}`,
          tag: type === 'SERVICE' ? 'SVC' : type === 'AMC_PLAN' ? 'AMC' : 'GOODS',
        };
      }),
    [products]
  );

  const calc = useMemo(
    () =>
      calculateInvoiceTotals({
        items,
        settings,
        shopStateCode: activeShop?.state_code || '33',
        customerStateCode: activeCustomer?.state_code || activeShop?.state_code || '33',
        billDiscountAmount: billDiscount,
        exchangeCredit: useExchange ? Number(exchangeItem.assessed_value || 0) : 0,
      }),
    [items, settings, activeShop, activeCustomer, billDiscount, useExchange, exchangeItem.assessed_value]
  );

  const emiLoanAmt = useEmi ? Number(emiDetails.loan_amount || 0) : 0;
  const totalPaid = payments.reduce((sum, p) => sum + Number(p.amount || 0), 0) + emiLoanAmt;
  const balanceDue = Math.max(0, calc.netPayable - totalPaid);
  const invoiceMeta = getInvoiceMeta(settings);

  const handleProductSelect = (index, productId) => {
    const prod = products.find((p) => String(p.id) === String(productId));
    const next = [...items];
    if (!prod) {
      next[index] = emptyLine();
    } else {
      next[index] = {
        ...next[index],
        product_id: prod.id,
        name: prod.name,
        item_type: prod.item_type || 'GOODS',
        hsn_sac_code: prod.item_type === 'SERVICE' ? (prod.sac_code || '998714') : (prod.hsn_code || ''),
        uom: prod.uom || 'PCS',
        rate: Number(prod.base_price || 0),
        gst_rate: Number(prod.gst_rate ?? 18),
        is_tax_inclusive: prod.is_tax_inclusive ?? settings.default_tax_inclusive,
        track_serial: Boolean(prod.track_serial && settings.enable_serial_tracking),
        warranty_months: Number(prod.warranty_months || 0),
        serial_id: null,
        serial_no: '',
      };
    }
    setItems(next);
  };

  const updateRowField = (index, field, value) => {
    const next = [...items];
    next[index][field] = value;
    setItems(next);
  };

  const openSerialPicker = async (index) => {
    const row = items[index];
    if (!selectedShopId || !row.product_id) return alert('Select Branch and Product first');
    setSerialModal({ open: true, rowIndex: index, list: [], loading: true });
    try {
      const list = await getAvailableSerials(selectedShopId, row.product_id);
      setSerialModal({ open: true, rowIndex: index, list, loading: false });
    } catch {
      setSerialModal({ open: true, rowIndex: index, list: [], loading: false });
    }
  };

  const selectSerial = (serialObj) => {
    const next = [...items];
    next[serialModal.rowIndex].serial_id = serialObj.id;
    next[serialModal.rowIndex].serial_no = serialObj.serial_no;
    next[serialModal.rowIndex].qty = 1;
    setItems(next);
    setSerialModal({ open: false, rowIndex: null, list: [], loading: false });
  };

  const handleQuickAddCustomer = async (e) => {
    e.preventDefault();
    if (!newCust.name) return;
    const stateCode = newCust.gstin?.length >= 2 ? newCust.gstin.substring(0, 2) : newCust.state_code;
    await createCustomer({ ...newCust, state_code: stateCode });
    const updated = await getCustomers();
    setCustomers(Array.isArray(updated) ? updated : []);
    const created = (updated || []).find((c) => c.name === newCust.name);
    if (created) setSelectedCustomerId(String(created.id));
    setShowCustModal(false);
    setNewCust({ name: '', phone: '', customer_type: 'B2C', gstin: '', state_code: '33' });
  };

  const needsManagerApproval = useMemo(() => {
    const maxPct = Number(settings.max_cashier_discount_pct || 5);
    return items.some((i) => Number(i.discount_percent || 0) > maxPct);
  }, [items, settings.max_cashier_discount_pct]);

  const handleVerifyPin = async () => {
    try {
      const res = await verifyManagerPin(pinModal.pin, selectedShopId);
      if (res.success) {
        setApprovedBy(res.manager_id);
        setPinModal({ open: false, pin: '', error: '' });
      } else {
        setPinModal((p) => ({ ...p, error: 'Invalid Manager PIN' }));
      }
    } catch {
      setPinModal((p) => ({ ...p, error: 'PIN verification failed' }));
    }
  };

  const submitInvoice = async () => {
    if (!selectedShopId) return alert('Please select a Branch');
    const validItems = calc.computedItems.filter((i) => i.product_id && Number(i.qty) > 0);
    if (validItems.length === 0) return alert('Add at least one item or service');

    const missingSerial = validItems.find((i) => i.track_serial && !i.serial_no);
    if (missingSerial) return alert(`Please scan/select Serial No for ${missingSerial.name}`);

    if (needsManagerApproval && !approvedBy) {
      setPinModal({ open: true, pin: '', error: '' });
      return;
    }

    const user = JSON.parse(localStorage.getItem('user') || '{}');
    setLoading(true);
    try {
      const payload = {
        shop_id: Number(selectedShopId),
        customer_id: selectedCustomerId ? Number(selectedCustomerId) : null,
        user_id: Number(user.id || 0),
        salesperson_id: settings.enable_salesperson_track ? Number(user.id || 0) : null,
        approved_by: approvedBy ? Number(approvedBy) : null,
        invoice_type: invoiceMeta.invoice_type,
        supply_type: activeCustomer?.gstin ? 'B2B' : 'B2C',
        place_of_supply_code: activeCustomer?.state_code || activeShop?.state_code || '33',
        is_interstate: Boolean(calc.isInterstate),
        sub_total: Number(calc.subTotal || 0),
        discount_amount: Number(calc.itemDiscounts || 0) + Number(billDiscount || 0),
        cgst_amount: Number(calc.cgstTotal || 0),
        sgst_amount: Number(calc.sgstTotal || 0),
        igst_amount: Number(calc.igstTotal || 0),
        round_off: Number(calc.roundOff || 0),
        total_amount: Number(calc.grandTotal || 0),
        exchange_credit_amt: useExchange ? Number(exchangeItem.assessed_value || 0) : 0,
        finance_amount: Number(emiLoanAmt || 0),
        paid_amount: Number(totalPaid || 0),
        balance_due: Number(balanceDue || 0),
        source_job_card_id: sourceJobCard?.id || null,
        source_quotation_id: sourceQuote?.id || null,

        items: validItems.map((it) => ({
          ...it,
          product_id: Number(it.product_id),
          qty: Number(it.qty || 0),
          rate: Number(it.rate || 0),
          discount_percent: Number(it.discount_percent || 0),
          discount_amount: Number(it.discount_amount || 0),
          taxable_value: Number(it.taxable_value || 0),
          gst_rate: Number(it.gst_rate || 0),
          cgst_rate: Number(it.cgst_rate || 0),
          cgst_amount: Number(it.cgst_amount || 0),
          sgst_rate: Number(it.sgst_rate || 0),
          sgst_amount: Number(it.sgst_amount || 0),
          igst_rate: Number(it.igst_rate || 0),
          igst_amount: Number(it.igst_amount || 0),
          line_total: Number(it.line_total || 0),
          warranty_months: Number(it.warranty_months || 0),
        })),

        payments: payments
          .filter((p) => Number(p.amount) > 0)
          .map((p) => ({
            ...p,
            paymode_id: 0,
            amount: Number(p.amount || 0),
          })),

        exchange_item: useExchange
          ? {
              ...exchangeItem,
              assessed_value: Number(exchangeItem.assessed_value || 0),
            }
          : null,

        finance_details: useEmi
          ? {
              ...emiDetails,
              down_payment: Number(emiDetails.down_payment || 0),
              loan_amount: Number(emiDetails.loan_amount || 0),
              tenure_months: Number(emiDetails.tenure_months || 6),
            }
          : null,
      };

      const res = await createEnterpriseSale(payload);
      if (res.success) {
        setSavedInvoice({
          ...payload,
          invoice_no: res.invoice_no || `INV-${Date.now().toString().slice(-6)}`,
          created_at: new Date().toISOString(),
          shop: activeShop,
          customer: activeCustomer || { name: 'Walk-in Customer' },
          title: invoiceMeta.title,
        });
      }
    } catch (err) {
      console.error('Save Invoice Error:', err);
      alert(err.response?.data?.message || err.message || 'Failed to save invoice');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-app-bg p-4 md:p-6 lg:p-8 pb-16 transition-colors duration-300">
      {/* PRINT MODAL */}
      {savedInvoice && (
        <InvoicePrintModal
          invoice={savedInvoice}
          settings={settings}
          onClose={() => {
            setSavedInvoice(null);
            navigate('/sales');
          }}
        />
      )}

      {/* MANAGER PIN APPROVAL MODAL */}
      {pinModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-card-bg w-full max-w-sm rounded-[2rem] border border-v-border p-8 text-center shadow-2xl">
            <ShieldAlert size={40} className="text-amber-500 mx-auto mb-3" />
            <h3 className="text-lg font-black text-text-h uppercase">Manager Approval Needed</h3>
            <p className="text-xs text-text-m mt-1">
              Discount exceeds cashier limit ({settings.max_cashier_discount_pct}%). Enter Manager PIN.
            </p>
            <input
              type="password"
              value={pinModal.pin}
              onChange={(e) => setPinModal({ ...pinModal, pin: e.target.value, error: '' })}
              placeholder="Enter PIN"
              className="mt-5 w-full p-4 bg-app-bg border border-v-border rounded-2xl text-center text-xl font-black tracking-widest text-text-h outline-none focus:border-q-green"
            />
            {pinModal.error && <p className="text-xs text-red-500 font-bold mt-2">{pinModal.error}</p>}
            <div className="grid grid-cols-2 gap-3 mt-6">
              <button onClick={() => setPinModal({ open: false, pin: '', error: '' })} className="py-3 bg-app-bg rounded-xl font-bold text-text-m">Cancel</button>
              <button onClick={handleVerifyPin} className="py-3 bg-q-green text-white rounded-xl font-black">Approve</button>
            </div>
          </div>
        </div>
      )}

      {/* SERIAL NUMBER PICKER MODAL */}
      {serialModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-card-bg w-full max-w-md rounded-[2rem] border border-v-border p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-black text-text-h uppercase flex items-center gap-2">
                <Barcode size={18} className="text-q-green" /> Select Serial / IMEI
              </h3>
              <button onClick={() => setSerialModal({ open: false, rowIndex: null, list: [], loading: false })}><X size={18} /></button>
            </div>
            {serialModal.loading ? (
              <div className="py-10 text-center"><Loader2 className="animate-spin mx-auto text-q-green" /></div>
            ) : serialModal.list.length === 0 ? (
              <p className="py-8 text-center text-xs text-text-m">No in-stock serial numbers found for this branch.</p>
            ) : (
              <div className="max-h-64 overflow-y-auto space-y-2">
                {serialModal.list.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => selectSerial(s)}
                    className="w-full p-3.5 bg-app-bg hover:border-q-green border border-v-border rounded-xl text-left flex justify-between items-center"
                  >
                    <span className="font-black text-sm text-text-h">{s.serial_no}</span>
                    <span className="text-[10px] font-bold text-q-green uppercase">IN STOCK</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* QUICK ADD CUSTOMER MODAL */}
      {showCustModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-card-bg w-full max-w-md rounded-[2.5rem] border border-v-border p-8 shadow-2xl">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-lg font-black text-text-h uppercase">Quick Add Customer</h3>
              <button onClick={() => setShowCustModal(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleQuickAddCustomer} className="space-y-4">
              <input
                required placeholder="Customer / Company Name"
                value={newCust.name} onChange={(e) => setNewCust({ ...newCust, name: e.target.value })}
                className="w-full p-4 bg-app-bg border-2 border-v-border rounded-2xl text-text-h font-bold outline-none focus:border-q-green"
              />
              <input
                placeholder="Phone Number"
                value={newCust.phone} onChange={(e) => setNewCust({ ...newCust, phone: e.target.value })}
                className="w-full p-4 bg-app-bg border-2 border-v-border rounded-2xl text-text-h font-bold outline-none focus:border-q-green"
              />
              <div className="grid grid-cols-2 gap-3">
                <CustomSelect
                  value={newCust.customer_type}
                  onChange={(v) => setNewCust({ ...newCust, customer_type: v })}
                  options={[
                    { value: 'B2C', label: 'B2C Retail' },
                    { value: 'B2B', label: 'B2B GST', tag: 'GST' },
                  ]}
                />
                <input
                  placeholder="GSTIN (Optional)" maxLength={15}
                  value={newCust.gstin} onChange={(e) => setNewCust({ ...newCust, gstin: e.target.value.toUpperCase() })}
                  className="p-3.5 bg-app-bg border-2 border-v-border rounded-2xl text-xs font-black text-text-h uppercase outline-none focus:border-q-green"
                />
              </div>
              <button type="submit" className="w-full bg-q-green hover:bg-q-green-dark text-white font-black py-4 rounded-2xl">
                SAVE CUSTOMER
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MAIN LAYOUT */}
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT: ITEMS, SERVICES, EXCHANGE, EMI */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-card-bg p-5 md:p-7 rounded-[2.5rem] border border-v-border shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-q-green/10 rounded-xl text-q-green">
                  <ShoppingCart size={24} />
                </div>
                <div>
                  <h2 className="text-xl font-black text-text-h uppercase">{invoiceMeta.title}</h2>
                  <p className="text-[10px] font-bold text-text-m uppercase tracking-widest">
                    {settings.enable_gst ? (calc.isInterstate ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)') : 'Non-GST Mode'}
                  </p>
                </div>
              </div>
              {calc.requiresEwayBill && (
                <span className="px-3 py-1.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-xl text-[10px] font-black uppercase">
                  E-Way Bill Required (&gt; ₹{Number(settings.eway_bill_threshold || 50000).toLocaleString('en-IN')})
                </span>
              )}
            </div>

            {/* Branch & Customer */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-2">
                  Showroom Branch
                </label>
                <CustomSelect
                  value={selectedShopId}
                  onChange={(v) => setSelectedShopId(v)}
                  placeholder="Select Branch"
                  options={shopOptions}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-2">
                  Customer (B2C / B2B)
                </label>
                <div className="flex gap-2 items-stretch">
                  <div className="flex-1 min-w-0">
                    <CustomSelect
                      searchable
                      value={selectedCustomerId}
                      onChange={(v) => setSelectedCustomerId(v)}
                      placeholder="Walk-in Customer"
                      options={customerOptions}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowCustModal(true)}
                    title="Quick Add Customer"
                    className="px-4 bg-q-green hover:bg-q-green-dark text-white rounded-2xl shrink-0 flex items-center justify-center shadow-md shadow-q-green/20 active:scale-95 transition-all"
                  >
                    <Plus size={20} />
                  </button>
                </div>
              </div>
            </div>

            {/* Goods & Services Line Items — CLEAN 2-ROW LAYOUT */}
            <div className="space-y-4">
              {calc.computedItems.map((item, idx) => (
                <div key={idx} className="bg-app-bg/60 p-4 rounded-3xl border border-v-border space-y-3.5">
                  <div className="flex items-start gap-2.5">
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2 ml-1 flex-wrap">
                        <span
                          className={`text-[9px] font-black px-2 py-0.5 rounded uppercase ${
                            item.item_type === 'SERVICE'
                              ? 'bg-purple-500/10 text-purple-600'
                              : item.item_type === 'AMC_PLAN'
                              ? 'bg-q-green/10 text-q-green'
                              : 'bg-blue-500/10 text-blue-600'
                          }`}
                        >
                          {item.item_type === 'SERVICE' ? 'SERVICE (SAC)' : item.item_type === 'AMC_PLAN' ? 'AMC PLAN' : 'GOODS (HSN)'}
                        </span>
                        {item.hsn_sac_code && (
                          <span className="text-[10px] font-bold text-text-m">#{item.hsn_sac_code}</span>
                        )}
                      </div>

                      <CustomSelect
                        size="sm"
                        searchable
                        value={item.product_id ? String(item.product_id) : ''}
                        onChange={(v) => handleProductSelect(idx, v)}
                        placeholder="Select Product / Service / AMC"
                        options={productOptions}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => items.length > 1 && setItems(items.filter((_, i) => i !== idx))}
                      className="mt-6 p-2 text-text-m hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-all shrink-0"
                      title="Remove item"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>

                  {/* QTY, RATE, DISC%, TOTAL */}
                  <div
                    className={`grid gap-3 pt-2 border-t border-v-border/60 ${
                      settings.allow_item_discount
                        ? 'grid-cols-2 sm:grid-cols-4'
                        : 'grid-cols-2 sm:grid-cols-3'
                    }`}
                  >
                    <div className="space-y-1">
                      <label className="text-[9px] font-black text-text-m uppercase tracking-wider ml-1 block">
                        Qty ({item.uom || 'PCS'})
                      </label>
                      <input
                        type="number"
                        min="0"
                        step={settings.enable_weighing_scale ? '0.001' : '1'}
                        value={item.qty}
                        onChange={(e) => updateRowField(idx, 'qty', e.target.value)}
                        className={`w-full bg-card-bg text-text-h px-3 py-2.5 rounded-xl text-sm font-black border border-v-border outline-none focus:border-q-green text-center tabular-nums ${NO_SPINNER}`}
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[9px] font-black text-text-m uppercase tracking-wider ml-1 block">
                        Rate (₹)
                      </label>
                      <input
                        type="number"
                        disabled={settings.require_mgr_pin_price_chg && !approvedBy}
                        value={item.rate}
                        onChange={(e) => updateRowField(idx, 'rate', e.target.value)}
                        className={`w-full bg-card-bg text-q-green px-3 py-2.5 rounded-xl text-sm font-black border border-v-border outline-none focus:border-q-green text-right tabular-nums disabled:opacity-60 ${NO_SPINNER}`}
                      />
                    </div>

                    {settings.allow_item_discount && (
                      <div className="space-y-1">
                        <label className="text-[9px] font-black text-text-m uppercase tracking-wider ml-1 block">
                          Disc (%)
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={item.discount_percent}
                          onChange={(e) => updateRowField(idx, 'discount_percent', e.target.value)}
                          className={`w-full bg-card-bg text-text-h px-3 py-2.5 rounded-xl text-sm font-black border border-v-border outline-none focus:border-q-green text-center tabular-nums ${NO_SPINNER}`}
                        />
                      </div>
                    )}

                    <div className="space-y-1 flex flex-col justify-center sm:items-end">
                      <label className="text-[9px] font-black text-text-m uppercase tracking-wider block">
                        Line Total ({item.gst_rate}% GST)
                      </label>
                      <p className="font-black text-text-h text-lg tabular-nums leading-tight">
                        ₹{item.line_total.toLocaleString('en-IN')}
                      </p>
                      {item.discount_amount > 0 && (
                        <p className="text-[10px] font-bold text-emerald-600">
                          Saved ₹{item.discount_amount.toLocaleString('en-IN')}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Serial/IMEI & Warranty Sub-bar */}
                  {(item.track_serial || item.warranty_months > 0) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-v-border/60 text-xs">
                      {item.track_serial && (
                        <button
                          type="button"
                          onClick={() => openSerialPicker(idx)}
                          className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 ${
                            item.serial_no ? 'bg-q-green/10 text-q-green' : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          <Barcode size={14} />
                          {item.serial_no ? `Serial: ${item.serial_no}` : 'Scan / Select Serial No *'}
                        </button>
                      )}
                      {item.warranty_months > 0 && (
                        <span className="text-[10px] font-bold text-text-m uppercase">
                          OEM Warranty: {item.warranty_months} Months
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setItems([...items, emptyLine()])}
              className="mt-5 w-full py-4 border-2 border-dashed border-v-border rounded-3xl font-black text-xs text-text-m hover:border-q-green hover:text-q-green hover:bg-q-green/5 uppercase tracking-widest transition-all"
            >
              + Add Product / Service / AMC
            </button>
          </div>

          {/* EXCHANGE & EMI */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {settings.enable_exchange_module && (
              <div className="bg-card-bg p-6 rounded-[2rem] border border-v-border space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase text-text-h flex items-center gap-2">
                    <RefreshCw size={16} className="text-q-green" /> Exchange / Trade-In
                  </span>
                  <input type="checkbox" checked={useExchange} onChange={(e) => setUseExchange(e.target.checked)} className="w-5 h-5 accent-q-green" />
                </div>
                {useExchange && (
                  <div className="space-y-2 pt-2">
                    <input
                      placeholder="Old Item (e.g., Old Car / TV)"
                      value={exchangeItem.item_description}
                      onChange={(e) => setExchangeItem({ ...exchangeItem, item_description: e.target.value })}
                      className="w-full p-3 bg-app-bg border border-v-border rounded-xl text-xs font-bold text-text-h outline-none focus:border-q-green"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        placeholder="Old Serial/Reg No"
                        value={exchangeItem.serial_or_imei}
                        onChange={(e) => setExchangeItem({ ...exchangeItem, serial_or_imei: e.target.value })}
                        className="p-3 bg-app-bg border border-v-border rounded-xl text-xs font-bold text-text-h outline-none focus:border-q-green"
                      />
                      <input
                        type="number" placeholder="Exchange ₹"
                        value={exchangeItem.assessed_value}
                        onChange={(e) => setExchangeItem({ ...exchangeItem, assessed_value: e.target.value })}
                        className={`p-3 bg-app-bg border border-v-border rounded-xl text-xs font-black text-q-green outline-none focus:border-q-green ${NO_SPINNER}`}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {settings.enable_emi_tracking && (
              <div className="bg-card-bg p-6 rounded-[2rem] border border-v-border space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase text-text-h flex items-center gap-2">
                    <CreditCard size={16} className="text-q-green" /> EMI / Finance
                  </span>
                  <input type="checkbox" checked={useEmi} onChange={(e) => setUseEmi(e.target.checked)} className="w-5 h-5 accent-q-green" />
                </div>
                {useEmi && (
                  <div className="space-y-2 pt-2">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        placeholder="Financer (Bajaj/HDFC)"
                        value={emiDetails.financer_name}
                        onChange={(e) => setEmiDetails({ ...emiDetails, financer_name: e.target.value })}
                        className="p-3 bg-app-bg border border-v-border rounded-xl text-xs font-bold text-text-h outline-none focus:border-q-green"
                      />
                      <input
                        placeholder="DO / Loan Ref No"
                        value={emiDetails.do_number}
                        onChange={(e) => setEmiDetails({ ...emiDetails, do_number: e.target.value })}
                        className="p-3 bg-app-bg border border-v-border rounded-xl text-xs font-bold text-text-h outline-none focus:border-q-green"
                      />
                    </div>
                    <input
                      type="number" placeholder="Financed Loan Amount (₹)"
                      value={emiDetails.loan_amount}
                      onChange={(e) => setEmiDetails({ ...emiDetails, loan_amount: e.target.value })}
                      className={`w-full p-3 bg-app-bg border border-v-border rounded-xl text-xs font-black text-q-green outline-none focus:border-q-green ${NO_SPINNER}`}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: TAX SUMMARY & SPLIT PAYMENT */}
        <div className="lg:col-span-1">
          <div className="bg-card-bg p-6 rounded-[2.5rem] border border-v-border shadow-xl sticky top-20 space-y-5 overflow-visible">
            <h3 className="text-xl font-black text-text-h uppercase tracking-tight">Tax &amp; Payment</h3>

            <div className="space-y-3 text-xs font-bold">
              <SummaryRow label="Taxable Value" value={`₹${calc.subTotal.toLocaleString('en-IN')}`} />
              {settings.enable_gst && settings.gst_reg_type === 'REGULAR' && (
                calc.isInterstate ? (
                  <SummaryRow label="IGST" value={`₹${calc.igstTotal.toLocaleString('en-IN')}`} />
                ) : (
                  <>
                    <SummaryRow label="CGST" value={`₹${calc.cgstTotal.toLocaleString('en-IN')}`} />
                    <SummaryRow label="SGST" value={`₹${calc.sgstTotal.toLocaleString('en-IN')}`} />
                  </>
                )
              )}
              {settings.allow_bill_discount && (
                <div className="flex justify-between items-center gap-3">
                  <span className="text-text-m uppercase text-[10px]">Extra Discount (₹)</span>
                  <input
                    type="number"
                    value={billDiscount}
                    onChange={(e) => setBillDiscount(e.target.value)}
                    className={`w-28 p-2 bg-app-bg border border-v-border rounded-xl text-right font-black text-text-h outline-none focus:border-q-green tabular-nums ${NO_SPINNER}`}
                  />
                </div>
              )}
              {settings.enable_round_off && (
                <SummaryRow label="Round Off" value={`₹${calc.roundOff}`} />
              )}
              {useExchange && Number(exchangeItem.assessed_value) > 0 && (
                <SummaryRow label="Exchange Credit" value={`- ₹${Number(exchangeItem.assessed_value).toLocaleString('en-IN')}`} highlight="text-q-green" />
              )}
              {emiLoanAmt > 0 && (
                <SummaryRow label={`EMI (${emiDetails.financer_name || 'Loan'})`} value={`- ₹${emiLoanAmt.toLocaleString('en-IN')}`} highlight="text-blue-500" />
              )}
            </div>

            {/* STACKED NET PAYABLE */}
            <div className="bg-app-bg p-5 rounded-3xl border border-v-border text-center">
              <p className="text-[10px] font-black uppercase text-text-m tracking-[0.2em]">Net Payable</p>
              <p className="text-3xl font-black text-q-green tabular-nums mt-1 tracking-tight break-all">
                ₹{calc.netPayable.toLocaleString('en-IN')}
              </p>
            </div>

            {/* Split Payments */}
            <div className="space-y-2.5">
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-black text-text-m uppercase tracking-widest">Payments Received</span>
                <button
                  type="button"
                  onClick={() => setPayments([...payments, { mode: 'UPI', paymode_id: 2, amount: 0, reference_no: '' }])}
                  className="text-[10px] font-black text-q-green uppercase hover:underline"
                >
                  + Split Mode
                </button>
              </div>

              {payments.map((p, i) => (
                <div key={i} className="flex gap-2 items-center w-full">
                  <div className="w-32 shrink-0">
                    <CustomSelect
                      size="sm"
                      value={p.mode}
                      onChange={(v) => {
                        const next = [...payments];
                        next[i].mode = v;
                        setPayments(next);
                      }}
                      options={PAYMENT_OPTIONS}
                    />
                  </div>
                  <input
                    type="number"
                    placeholder="0"
                    value={p.amount}
                    onChange={(e) => {
                      const next = [...payments];
                      next[i].amount = e.target.value;
                      setPayments(next);
                    }}
                    className={`flex-1 min-w-0 p-2.5 bg-app-bg border-2 border-v-border rounded-2xl text-right text-sm font-black text-text-h outline-none focus:border-q-green tabular-nums ${NO_SPINNER}`}
                  />
                  {payments.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setPayments(payments.filter((_, idx) => idx !== i))}
                      className="p-1.5 text-text-m hover:text-red-500 shrink-0"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex justify-between items-center text-xs font-black pt-3 border-t border-v-border gap-2">
              <span className="text-text-m uppercase text-[10px]">Balance Due (Credit)</span>
              <span className={`tabular-nums text-lg ${balanceDue > 0 ? 'text-red-500' : 'text-emerald-500'}`}>
                ₹{balanceDue.toLocaleString('en-IN')}
              </span>
            </div>

            <button
              onClick={submitInvoice}
              disabled={loading}
              className="w-full bg-q-green hover:bg-q-green-dark text-white font-black py-4 rounded-3xl shadow-xl shadow-q-green/20 flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50"
            >
              {loading ? <Loader2 className="animate-spin" /> : <><Printer size={20} /> SAVE &amp; PRINT INVOICE</>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const SummaryRow = ({ label, value, highlight = 'text-text-h' }) => (
  <div className="flex justify-between items-center gap-2">
    <span className="text-text-m uppercase text-[10px] tracking-wider">{label}</span>
    <span className={`font-black tabular-nums ${highlight}`}>{value}</span>
  </div>
);

export default AddSalePage;