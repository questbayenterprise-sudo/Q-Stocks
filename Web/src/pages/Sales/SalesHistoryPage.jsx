import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, ReceiptText, Search, Calendar, ChevronRight,
  ChevronLeft, Loader2, X, CalendarOff, Printer, Share2,
  Clock, Ban, ShieldAlert
} from 'lucide-react';
import api from '../../api/axiosInstance';
import { verifyManagerPin } from '../../api/billingApi';
import { useSettings } from '../../context/SettingsContext';
import InvoicePrintModal from '../../components/Billing/InvoicePrintModal';

const STATUS_BADGE = {
  COMPLETED: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  CANCELLED: 'bg-red-500/10 text-red-500',
  HOLD: 'bg-amber-500/10 text-amber-600',
  RETURNED: 'bg-purple-500/10 text-purple-600',
};

const SalesHistoryPage = () => {
  const navigate = useNavigate();
  const { settings } = useSettings();

  // --- REFS FOR DATE PICKERS ---
  const fromDateRef = useRef(null);
  const toDateRef = useRef(null);

  // --- DATA STATES ---
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedSale, setSelectedSale] = useState(null);
  const [printInvoice, setPrintInvoice] = useState(null);

  // --- CANCEL INVOICE MODAL STATES ---
  const [cancelModal, setCancelModal] = useState({
    open: false,
    reason: '',
    pin: '',
    error: '',
    submitting: false,
  });

  // --- FILTER & PAGINATION STATES ---
  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [pagination, setPagination] = useState({ total_pages: 1, total_records: 0 });

  const recordsPerPage = 25;

  // --- FETCH DATA LOGIC ---
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.post('/GetRecentSales', {
        page,
        limit: recordsPerPage,
        search: searchQuery,
        from_date: fromDate,
        to_date: toDate,
      });
      setSales(response.data?.data || []);
      setPagination(response.data?.pagination || { total_pages: 1, total_records: 0 });
    } catch (err) {
      console.error('Fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [page, searchQuery, fromDate, toDate]);

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      fetchData();
    }, 400);
    return () => clearTimeout(delayDebounceFn);
  }, [fetchData]);

  // --- UI HANDLERS ---
  const handleFilterChange = (type, value) => {
    if (type === 'search') setSearchQuery(value);
    if (type === 'from') setFromDate(value);
    if (type === 'to') setToDate(value);
    setPage(1);
  };

  const clearFilters = () => {
    setSearchQuery('');
    setFromDate('');
    setToDate('');
    setPage(1);
  };

  const openPicker = (ref) => {
    if (ref.current) {
      try {
        ref.current.showPicker();
      } catch {
        ref.current.click();
      }
    }
  };

  const displayFormattedDate = (dateStr) => {
    if (!dateStr) return 'Select Date';
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
  };

  const handleOpenPrint = async (sale) => {
    try {
      const res = await api.get('/GetInvoiceDetail', { params: { id: sale.id } });
      if (res.data?.success && res.data?.data) {
        setPrintInvoice(res.data.data);
        return;
      }
    } catch (err) {
      console.error('Detail fetch fallback:', err);
    }

    setPrintInvoice({
      invoice_no: sale.booking_ref,
      created_at: sale.start_time || new Date().toISOString(),
      invoice_type: settings.enable_gst ? 'TAX_INVOICE' : 'BILL_OF_SUPPLY',
      title: 'TAX INVOICE',
      place_of_supply_code: '33',
      is_interstate: false,
      sub_total: Number(sale.price || 0),
      cgst_amount: 0,
      sgst_amount: 0,
      igst_amount: 0,
      round_off: 0,
      exchange_credit_amt: 0,
      total_amount: Number(sale.price || 0),
      customer: { name: sale.user_name || 'Walk-in Customer' },
      shop: {},
      items: [],
    });
  };

  const handleConfirmCancel = async (e) => {
    e.preventDefault();
    if (!selectedSale) return;
    if (!cancelModal.reason.trim()) {
      setCancelModal((m) => ({ ...m, error: 'Please enter a cancellation reason' }));
      return;
    }

    setCancelModal((m) => ({ ...m, submitting: true, error: '' }));
    const user = JSON.parse(localStorage.getItem('user') || '{}');

    try {
      // Verify Manager PIN if setting is enabled
      if (settings?.require_mgr_pin_cancel) {
        if (!cancelModal.pin.trim()) {
          setCancelModal((m) => ({ ...m, submitting: false, error: 'Manager PIN is required' }));
          return;
        }
        const pinRes = await verifyManagerPin(cancelModal.pin.trim(), selectedSale.shop_id || 0);
        if (!pinRes?.success) {
          setCancelModal((m) => ({ ...m, submitting: false, error: 'Invalid Manager PIN' }));
          return;
        }
      }

      const res = await api.post('/CancelInvoice', {
        order_id: selectedSale.id,
        user_id: user.id || 0,
        reason: cancelModal.reason.trim(),
      });

      if (res.data?.success) {
        setCancelModal({ open: false, reason: '', pin: '', error: '', submitting: false });
        setSelectedSale(null);
        fetchData();
      } else {
        setCancelModal((m) => ({
          ...m,
          submitting: false,
          error: res.data?.message || 'Failed to cancel invoice',
        }));
      }
    } catch (err) {
      setCancelModal((m) => ({
        ...m,
        submitting: false,
        error: err.response?.data?.message || 'Failed to cancel invoice',
      }));
    }
  };

  const handleShareSummary = (sale) => {
    const text = `Invoice #${sale.booking_ref}\nCustomer: ${sale.user_name || 'Walk-in'}\nAmount: ₹${Number(sale.price || 0).toLocaleString('en-IN')}\nStatus: ${sale.status}\nDate: ${sale.start_time}`;
    if (navigator.share) {
      navigator.share({ title: `Invoice #${sale.booking_ref}`, text }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(text);
      alert('Invoice summary copied to clipboard!');
    }
  };

  return (
    <div className="min-h-screen bg-app-bg pb-28 transition-colors duration-300 relative">
      {/* --- PRINT MODAL --- */}
      {printInvoice && (
        <InvoicePrintModal
          invoice={printInvoice}
          settings={settings}
          onClose={() => setPrintInvoice(null)}
        />
      )}

      {/* --- CANCEL INVOICE CONFIRMATION MODAL --- */}
      {cancelModal.open && selectedSale && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-card-bg w-full max-w-md rounded-[2rem] border border-v-border shadow-2xl p-7">
            <div className="flex flex-col items-center text-center mb-5">
              <div className="w-14 h-14 bg-red-500/10 rounded-2xl flex items-center justify-center text-red-500 mb-3">
                <ShieldAlert size={28} />
              </div>
              <h3 className="text-lg font-black text-text-h uppercase">Cancel Invoice?</h3>
              <p className="text-xs text-text-m mt-1">
                <b>#{selectedSale.booking_ref}</b> will be marked <b>CANCELLED</b> (kept for GSTR-1 Table 13) and stock/serials will be restored.
              </p>
            </div>

            <form onSubmit={handleConfirmCancel} className="space-y-4">
              <div>
                <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-1">
                  Cancellation Reason *
                </label>
                <textarea
                  rows={2}
                  required
                  value={cancelModal.reason}
                  onChange={(e) => setCancelModal((m) => ({ ...m, reason: e.target.value, error: '' }))}
                  placeholder="e.g. Wrong item billed / customer cancelled"
                  className="mt-1 w-full p-3.5 bg-app-bg border border-v-border rounded-2xl text-sm text-text-h outline-none focus:border-red-500 resize-none"
                />
              </div>

              {settings?.require_mgr_pin_cancel && (
                <div>
                  <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-1">
                    Manager Approval PIN *
                  </label>
                  <input
                    type="password"
                    required
                    value={cancelModal.pin}
                    onChange={(e) => setCancelModal((m) => ({ ...m, pin: e.target.value, error: '' }))}
                    placeholder="Enter Manager PIN"
                    className="mt-1 w-full p-3.5 bg-app-bg border border-v-border rounded-2xl text-center text-lg font-black tracking-widest text-text-h outline-none focus:border-red-500"
                  />
                </div>
              )}

              {cancelModal.error && (
                <p className="text-xs font-bold text-red-500 text-center bg-red-500/10 py-2 rounded-xl">
                  {cancelModal.error}
                </p>
              )}

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCancelModal({ open: false, reason: '', pin: '', error: '', submitting: false })}
                  className="py-3.5 bg-app-bg border border-v-border rounded-2xl font-black text-xs text-text-m uppercase"
                >
                  Keep Bill
                </button>
                <button
                  type="submit"
                  disabled={cancelModal.submitting}
                  className="py-3.5 bg-red-500 hover:bg-red-600 text-white rounded-2xl font-black text-xs uppercase shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {cancelModal.submitting ? <Loader2 size={16} className="animate-spin" /> : 'Confirm Cancel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- INVOICE DETAIL MODAL --- */}
      {selectedSale && !cancelModal.open && !printInvoice&& (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-card-bg w-full max-w-lg rounded-[2.5rem] border border-v-border shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
            <div className="p-6 border-b border-v-border flex justify-between items-center bg-app-bg/40">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-q-green/10 rounded-xl text-q-green">
                  <ReceiptText size={20} />
                </div>
                <div>
                  <h3 className="font-black text-text-h uppercase tracking-tight text-sm md:text-base">
                    Invoice Details
                  </h3>
                  <p className="text-[10px] font-bold text-text-m tracking-widest">
                    #{selectedSale.booking_ref}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedSale(null)}
                className="p-2 hover:bg-app-bg rounded-full text-text-m"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-8 space-y-6">
              <div className="flex justify-between items-start gap-3">
                <div>
                  <p className="text-[10px] font-black text-text-m uppercase tracking-widest mb-1">
                    Customer
                  </p>
                  <p className="text-xl font-black text-text-h uppercase">
                    {selectedSale.user_name || 'Walk-in'}
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${
                    STATUS_BADGE[selectedSale.status] || 'bg-app-bg text-text-m'
                  }`}
                >
                  {selectedSale.status}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-app-bg p-4 rounded-2xl border border-v-border">
                  <p className="text-[9px] font-black text-text-m uppercase mb-1">Date &amp; Time</p>
                  <p className="text-xs font-bold text-text-h flex items-center gap-2">
                    <Clock size={12} className="text-q-green" /> {selectedSale.start_time}
                  </p>
                </div>
                <div className="bg-app-bg p-4 rounded-2xl border border-v-border">
                  <p className="text-[9px] font-black text-text-m uppercase mb-1">Bill Total</p>
                  <p className="text-xs font-black text-text-h">
                    ₹{Number(selectedSale.price || 0).toLocaleString('en-IN')}
                  </p>
                </div>
              </div>

              <div className="flex justify-between items-center pt-6 border-t border-v-border">
                <span className="text-xs font-black text-text-m uppercase tracking-widest">
                  Grand Total
                </span>
                <span className="text-3xl font-black text-text-h">
                  ₹{Number(selectedSale.price || 0).toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <div className="p-5 bg-app-bg/50 border-t border-v-border flex items-center gap-2.5">
              <button
                onClick={() => handleOpenPrint(selectedSale)}
                className="flex-1 bg-q-green text-white font-black py-3.5 rounded-2xl flex items-center justify-center gap-2 text-xs uppercase shadow-lg hover:bg-q-green-dark active:scale-95 transition-all"
              >
                <Printer size={17} /> Print Invoice
              </button>

              {selectedSale.status !== 'CANCELLED' && (
                <button
                  onClick={() => setCancelModal({ open: true, reason: '', pin: '', error: '', submitting: false })}
                  className="p-3.5 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-500 hover:bg-red-500 hover:text-white transition-all"
                  title="Cancel Invoice"
                >
                  <Ban size={18} />
                </button>
              )}

              <button
                onClick={() => handleShareSummary(selectedSale)}
                className="p-3.5 bg-card-bg border border-v-border rounded-2xl text-text-h hover:bg-app-bg transition-colors"
                title="Share Summary"
              >
                <Share2 size={18} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- STICKY HEADER (Offset below MainLayout h-14 bar) --- */}
      <div className="bg-card-bg border-b border-v-border sticky top-14 z-20 transition-colors">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate(-1)}
              className="p-2 bg-app-bg text-text-m hover:text-q-green rounded-full transition-all"
            >
              <ArrowLeft size={20} />
            </button>
            <div>
              <h1 className="text-xl font-black text-text-h uppercase tracking-tight">
                Billing History
              </h1>
              <p className="text-[10px] font-bold text-text-m uppercase tracking-[0.2em]">
                {pagination.total_records} Total Records
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-6">
        {/* --- FILTER BAR --- */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 mb-8">
          {/* Search Box */}
          <div className="md:col-span-5 relative group">
            <Search
              className="absolute left-4 top-1/2 -translate-y-1/2 text-text-m group-focus-within:text-q-green transition-colors"
              size={18}
            />
            <input
              type="text"
              placeholder="Search Invoice or Customer..."
              value={searchQuery}
              onChange={(e) => handleFilterChange('search', e.target.value)}
              className="w-full pl-12 pr-4 py-4 bg-card-bg border-2 border-v-border rounded-2xl outline-none focus:border-q-green text-text-h font-bold shadow-sm transition-all"
            />
          </div>

          {/* FROM DATE */}
          <div className="md:col-span-3">
            <div
              onClick={() => openPicker(fromDateRef)}
              className={`relative flex items-center gap-3 p-4 h-full bg-card-bg border-2 rounded-2xl cursor-pointer transition-all hover:bg-app-bg ${
                fromDate ? 'border-q-green bg-q-green/5' : 'border-v-border'
              }`}
            >
              <Calendar size={18} className={fromDate ? 'text-q-green' : 'text-text-m'} />
              <div className="flex-1 min-w-0">
                <p className="text-[8px] font-black text-text-m uppercase tracking-tighter">
                  From Date
                </p>
                <p className="text-xs font-black text-text-h truncate">
                  {displayFormattedDate(fromDate)}
                </p>
              </div>
              <input
                ref={fromDateRef}
                type="date"
                value={fromDate}
                onChange={(e) => handleFilterChange('from', e.target.value)}
                className="absolute w-0 h-0 opacity-0 pointer-events-none"
              />
              {fromDate && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleFilterChange('from', '');
                  }}
                  className="p-1 hover:bg-red-500/10 rounded-full"
                >
                  <X size={14} className="text-red-500" />
                </button>
              )}
            </div>
          </div>

          {/* TO DATE */}
          <div className="md:col-span-3">
            <div
              onClick={() => openPicker(toDateRef)}
              className={`relative flex items-center gap-3 p-4 h-full bg-card-bg border-2 rounded-2xl cursor-pointer transition-all hover:bg-app-bg ${
                toDate ? 'border-q-green bg-q-green/5' : 'border-v-border'
              }`}
            >
              <Calendar size={18} className={toDate ? 'text-q-green' : 'text-text-m'} />
              <div className="flex-1 min-w-0">
                <p className="text-[8px] font-black text-text-m uppercase tracking-tighter">
                  To Date
                </p>
                <p className="text-xs font-black text-text-h truncate">
                  {displayFormattedDate(toDate)}
                </p>
              </div>
              <input
                ref={toDateRef}
                type="date"
                value={toDate}
                onChange={(e) => handleFilterChange('to', e.target.value)}
                className="absolute w-0 h-0 opacity-0 pointer-events-none"
              />
              {toDate && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleFilterChange('to', '');
                  }}
                  className="p-1 hover:bg-red-500/10 rounded-full"
                >
                  <X size={14} className="text-red-500" />
                </button>
              )}
            </div>
          </div>

          {/* RESET ALL */}
          <div className="md:col-span-1 flex items-center justify-center">
            <button
              onClick={clearFilters}
              className="p-4 bg-red-500/10 text-red-500 rounded-2xl hover:bg-red-500 hover:text-white transition-all shadow-sm"
              title="Clear All Filters"
            >
              <CalendarOff size={20} />
            </button>
          </div>
        </div>

        {/* --- BILLING LIST --- */}
        {loading ? (
          <div className="py-20 text-center">
            <Loader2 className="animate-spin text-q-green mx-auto mb-4" size={40} />
            <p className="font-black text-text-m uppercase text-[10px] tracking-widest">
              Updating Billing History...
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {sales.map((sale) => (
              <div
                key={sale.id}
                onClick={() => setSelectedSale(sale)}
                className="bg-card-bg p-5 rounded-[1.8rem] border border-v-border shadow-sm flex items-center gap-4 group hover:border-q-green/40 cursor-pointer transition-all duration-300"
              >
                <div className="w-12 h-12 rounded-2xl bg-app-bg flex items-center justify-center text-text-m group-hover:text-q-green">
                  <ReceiptText size={24} />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                    <span className="text-sm font-black text-text-h uppercase tracking-tight">
                      #{sale.booking_ref}
                    </span>
                    <span
                      className={`text-[8px] font-black px-2 py-0.5 rounded-full uppercase ${
                        STATUS_BADGE[sale.status] || 'bg-orange-500/10 text-orange-500'
                      }`}
                    >
                      {sale.status}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-text-m truncate uppercase tracking-tight">
                    {sale.user_name || 'Walk-in Customer'}
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <p
                    className={`text-lg font-black tracking-tighter ${
                      sale.status === 'CANCELLED' ? 'text-text-m line-through opacity-60' : 'text-text-h'
                    }`}
                  >
                    ₹{Number(sale.price || 0).toLocaleString('en-IN')}
                  </p>
                  <p className="text-[9px] text-text-m font-bold uppercase tracking-widest opacity-60">
                    {sale.start_time}
                  </p>
                </div>

                <div className="hidden md:block text-q-green opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all">
                  <ChevronRight size={20} />
                </div>
              </div>
            ))}

            {sales.length === 0 && (
              <div className="text-center py-24 bg-card-bg rounded-[3rem] border-2 border-dashed border-v-border">
                <CalendarOff size={48} className="mx-auto text-text-m/20 mb-4" />
                <p className="font-black text-text-m uppercase tracking-widest text-xs italic">
                  No matching records found
                </p>
                {(searchQuery || fromDate || toDate) && (
                  <button
                    onClick={clearFilters}
                    className="mt-4 text-q-green font-black text-[10px] underline tracking-widest uppercase"
                  >
                    Reset All Filters
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* --- STICKY PAGINATION FOOTER --- */}
      {!loading && sales.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-card-bg/85 backdrop-blur-md border-t border-v-border z-20">
          <div className="max-w-5xl mx-auto flex items-center justify-between">
            <button
              disabled={page === 1}
              onClick={() => {
                setPage((p) => p - 1);
                window.scrollTo(0, 0);
              }}
              className="flex items-center gap-2 px-6 py-2.5 bg-app-bg border border-v-border rounded-2xl font-black text-[10px] tracking-widest text-text-h hover:border-q-green disabled:opacity-20 transition-all active:scale-95"
            >
              <ChevronLeft size={16} /> PREV
            </button>

            <div className="flex items-center gap-2">
              <span className="text-[9px] font-black text-text-m uppercase tracking-[0.2em]">
                Page
              </span>
              <span className="text-base font-black text-text-h">{page}</span>
              <span className="text-text-m/30 font-black">/</span>
              <span className="text-base font-black text-text-m/60">
                {pagination.total_pages || 1}
              </span>
            </div>

            <button
              disabled={page >= (pagination.total_pages || 1)}
              onClick={() => {
                setPage((p) => p + 1);
                window.scrollTo(0, 0);
              }}
              className="flex items-center gap-2 px-6 py-2.5 bg-app-bg border border-v-border rounded-2xl font-black text-[10px] tracking-widest text-text-h hover:border-q-green disabled:opacity-20 transition-all active:scale-95"
            >
              NEXT <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default SalesHistoryPage;