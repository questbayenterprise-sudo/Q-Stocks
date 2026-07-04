import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, ReceiptText, Search, Calendar, ChevronRight, 
  ChevronLeft, Loader2, X, User, CalendarOff, Printer, 
  Share2, Plus, Clock, ArrowRight 
} from 'lucide-react';
import api from '../../api/axiosInstance';

const SalesHistoryPage = () => {
  const navigate = useNavigate();
  
  // --- REFS FOR DATE PICKERS ---
  const fromDateRef = useRef(null);
  const toDateRef = useRef(null);

  // --- DATA STATES ---
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedSale, setSelectedSale] = useState(null);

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
        page: page,
        limit: recordsPerPage,
        search: searchQuery,
        from_date: fromDate,
        to_date: toDate
      });
      setSales(response.data.data || []);
      setPagination(response.data.pagination);
    } catch (err) {
      console.error("Fetch error:", err);
    } finally {
      setLoading(false);
    }
  }, [page, searchQuery, fromDate, toDate]);

  // Debounced effect for search and filters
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
    setPage(1); // Reset to first page on filter change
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
        ref.current.showPicker(); // Modern browser support
      } catch (error) {
        ref.current.click(); // Fallback
      }
    }
  };

  const displayFormattedDate = (dateStr) => {
    if (!dateStr) return "Select Date";
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
  };

  return (
    <div className="min-h-screen bg-app-bg pb-32 transition-colors duration-300 relative">
      
      {/* --- INVOICE DETAIL MODAL --- */}
      {selectedSale && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-card-bg w-full max-w-lg rounded-[2.5rem] border border-border-v shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
            <div className="p-6 border-b border-border-v flex justify-between items-center bg-app-bg/30">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-q-green/10 rounded-xl text-q-green">
                  <ReceiptText size={20} />
                </div>
                <div>
                  <h3 className="font-black text-text-h uppercase tracking-tight text-sm md:text-base">Invoice Details</h3>
                  <p className="text-[10px] font-bold text-text-m tracking-widest">#{selectedSale.booking_ref}</p>
                </div>
              </div>
              <button onClick={() => setSelectedSale(null)} className="p-2 hover:bg-app-bg rounded-full text-text-m">
                <X size={20} />
              </button>
            </div>

            <div className="p-8 space-y-6">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-[10px] font-black text-text-m uppercase tracking-widest mb-1">Customer</p>
                  <p className="text-xl font-black text-text-h uppercase">{selectedSale.user_name || 'Walk-in'}</p>
                </div>
                <span className="bg-emerald-500/10 text-emerald-500 px-3 py-1 rounded-full text-[10px] font-black uppercase">
                    {selectedSale.status}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-app-bg p-4 rounded-2xl border border-border-v">
                  <p className="text-[9px] font-black text-text-m uppercase mb-1">Date Time</p>
                  <p className="text-xs font-bold text-text-h flex items-center gap-2">
                    <Clock size={12} className="text-q-green" /> {selectedSale.start_time}
                  </p>
                </div>
                <div className="bg-app-bg p-4 rounded-2xl border border-border-v">
                  <p className="text-[9px] font-black text-text-m uppercase mb-1">Amount Paid</p>
                  <p className="text-xs font-black text-text-h">₹{selectedSale.price.toLocaleString('en-IN')}</p>
                </div>
              </div>

              <div className="flex justify-between items-center pt-6 border-t border-border-v">
                <span className="text-xs font-black text-text-m uppercase tracking-widest">Grand Total</span>
                <span className="text-3xl font-black text-text-h">₹{selectedSale.price.toLocaleString('en-IN')}</span>
              </div>
            </div>

            <div className="p-6 bg-app-bg/50 border-t border-border-v flex gap-3">
               <button className="flex-1 bg-q-green text-white font-black py-4 rounded-2xl flex items-center justify-center gap-2 shadow-lg hover:bg-q-green-dark active:scale-95 transition-all">
                  <Printer size={18} /> PRINT INVOICE
               </button>
               <button className="p-4 bg-card-bg border border-border-v rounded-2xl text-text-h hover:bg-app-bg transition-colors">
                  <Share2 size={20}/>
               </button>
            </div>
          </div>
        </div>
      )}

      {/* --- STICKY HEADER --- */}
      <div className="bg-card-bg border-b border-border-v sticky top-0 z-30 transition-colors">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => navigate(-1)} className="p-2 bg-app-bg text-text-m hover:text-q-green rounded-full transition-all">
              <ArrowLeft size={20} />
            </button>
            <div>
               <h1 className="text-xl font-black text-text-h uppercase tracking-tight">Sales History</h1>
               <p className="text-[10px] font-bold text-text-m uppercase tracking-[0.2em]">{pagination.total_records} Total Records</p>
            </div>
          </div>
          <button 
            onClick={() => navigate('/sales/new')}
            className="hidden md:flex items-center gap-2 bg-q-green hover:bg-q-green-dark text-white px-5 py-2.5 rounded-xl font-black shadow-lg transition-all active:scale-95"
          >
            <Plus size={18} />
            <span>NEW SALE</span>
          </button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-6">
        
        {/* --- FILTER BAR --- */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 mb-8">
          
          {/* Search Box */}
          <div className="md:col-span-5 relative group">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-text-m group-focus-within:text-q-green transition-colors" size={18} />
            <input 
              type="text" 
              placeholder="Search Invoice or Customer..." 
              value={searchQuery}
              onChange={(e) => handleFilterChange('search', e.target.value)}
              className="w-full pl-12 pr-4 py-4 bg-card-bg border-2 border-border-v rounded-2xl outline-none focus:border-q-green text-text-h font-bold shadow-sm transition-all"
            />
          </div>

          {/* FROM DATE */}
          <div className="md:col-span-3">
            <div 
              onClick={() => openPicker(fromDateRef)}
              className={`flex items-center gap-3 p-4 h-full bg-card-bg border-2 rounded-2xl cursor-pointer transition-all hover:bg-slate-50 ${fromDate ? 'border-q-green bg-q-green/5' : 'border-border-v'}`}
            >
                <Calendar size={18} className={fromDate ? 'text-q-green' : 'text-text-m'} />
                <div className="flex-1">
                    <p className="text-[8px] font-black text-text-m uppercase tracking-tighter">From Date</p>
                    <p className="text-xs font-black text-text-h">{displayFormattedDate(fromDate)}</p>
                </div>
                <input 
                    ref={fromDateRef}
                    type="date" 
                    value={fromDate}
                    onChange={(e) => handleFilterChange('from', e.target.value)}
                    className="absolute w-0 h-0 opacity-0 pointer-events-none"
                />
                {fromDate && <button onClick={(e) => { e.stopPropagation(); handleFilterChange('from', ''); }} className="p-1 hover:bg-red-50 rounded-full"><X size={14} className="text-red-500" /></button>}
            </div>
          </div>

          {/* TO DATE */}
          <div className="md:col-span-3">
            <div 
              onClick={() => openPicker(toDateRef)}
              className={`flex items-center gap-3 p-4 h-full bg-card-bg border-2 rounded-2xl cursor-pointer transition-all hover:bg-slate-50 ${toDate ? 'border-q-green bg-q-green/5' : 'border-border-v'}`}
            >
                <Calendar size={18} className={toDate ? 'text-q-green' : 'text-text-m'} />
                <div className="flex-1">
                    <p className="text-[8px] font-black text-text-m uppercase tracking-tighter">To Date</p>
                    <p className="text-xs font-black text-text-h">{displayFormattedDate(toDate)}</p>
                </div>
                <input 
                    ref={toDateRef}
                    type="date" 
                    value={toDate}
                    onChange={(e) => handleFilterChange('to', e.target.value)}
                    className="absolute w-0 h-0 opacity-0 pointer-events-none"
                />
                {toDate && <button onClick={(e) => { e.stopPropagation(); handleFilterChange('to', ''); }} className="p-1 hover:bg-red-50 rounded-full"><X size={14} className="text-red-500" /></button>}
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

        {/* --- SALES LIST --- */}
        {loading ? (
          <div className="py-20 text-center">
            <Loader2 className="animate-spin text-q-green mx-auto mb-4" size={40} />
            <p className="font-black text-text-m uppercase text-[10px] tracking-widest">Updating Ledger...</p>
          </div>
        ) : (
          <div className="space-y-4">
            {sales.map((sale) => (
              <div 
                key={sale.id} 
                onClick={() => setSelectedSale(sale)}
                className="bg-card-bg p-5 rounded-[1.8rem] border border-border-v shadow-sm flex items-center gap-4 group hover:border-q-green/30 cursor-pointer transition-all duration-300"
              >
                <div className="w-12 h-12 rounded-2xl bg-app-bg flex items-center justify-center text-text-m group-hover:text-q-green">
                  <ReceiptText size={24} />
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-sm font-black text-text-h uppercase tracking-tight">INV #{sale.booking_ref}</span>
                    <span className={`text-[8px] font-black px-1.5 py-0.5 rounded uppercase ${
                      sale.status === 'COMPLETED' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-orange-500/10 text-orange-500'
                    }`}>
                      {sale.status}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-text-m truncate uppercase tracking-tight">
                    {sale.user_name || "Walk-in Customer"}
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <p className="text-lg font-black text-text-h tracking-tighter">₹{sale.price.toLocaleString('en-IN')}</p>
                  <p className="text-[9px] text-text-m font-bold uppercase tracking-widest opacity-60">{sale.start_time}</p>
                </div>
                
                <div className="hidden md:block text-q-green opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all">
                  <ChevronRight size={20}/>
                </div>
              </div>
            ))}

            {/* Empty State */}
            {sales.length === 0 && (
              <div className="text-center py-24 bg-card-bg rounded-[3rem] border-2 border-dashed border-border-v">
                <CalendarOff size={48} className="mx-auto text-text-m/20 mb-4" />
                <p className="font-black text-text-m uppercase tracking-widest text-xs italic">No matching records found</p>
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

      {/* --- MOBILE FAB --- */}
      <button 
        onClick={() => navigate('/sales/new')}
        className="fixed bottom-28 right-6 md:hidden w-14 h-14 bg-q-green text-white rounded-2xl shadow-2xl flex items-center justify-center active:scale-90 transition-all z-40 border-4 border-card-bg"
      >
        <Plus size={28} strokeWidth={3} />
      </button>

      {/* --- STICKY PAGINATION FOOTER --- */}
      {!loading && sales.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 p-6 bg-card-bg/80 backdrop-blur-md border-t border-border-v z-40">
          <div className="max-w-5xl mx-auto flex items-center justify-between">
            <button 
              disabled={page === 1}
              onClick={() => { setPage(p => p - 1); window.scrollTo(0,0); }}
              className="flex items-center gap-2 px-6 py-3 bg-app-bg border border-border-v rounded-2xl font-black text-[10px] tracking-widest text-text-h hover:bg-slate-100 disabled:opacity-20 transition-all active:scale-95"
            >
              <ChevronLeft size={16} /> PREV
            </button>

            <div className="flex flex-col items-center">
              <span className="text-[9px] font-black text-text-m uppercase tracking-[0.2em] mb-1">Page</span>
              <div className="flex items-center gap-2">
                <span className="text-lg font-black text-text-h">{page}</span>
                <span className="text-text-m/30 font-black text-lg">/</span>
                <span className="text-lg font-black text-text-m/60">{pagination.total_pages}</span>
              </div>
            </div>

            <button 
              disabled={page >= pagination.total_pages}
              onClick={() => { setPage(p => p + 1); window.scrollTo(0,0); }}
              className="flex items-center gap-2 px-6 py-3 bg-app-bg border border-border-v rounded-2xl font-black text-[10px] tracking-widest text-text-h hover:bg-slate-100 disabled:opacity-20 transition-all active:scale-95"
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