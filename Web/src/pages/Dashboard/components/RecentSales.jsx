import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ReceiptText, ChevronRight } from 'lucide-react';

const RecentSales = ({ sales }) => {
  const navigate = useNavigate();

  return (
    <div className="bg-card-bg p-6 md:p-7 rounded-[2.5rem] border border-v-border shadow-sm h-full flex flex-col transition-colors duration-300">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h3 className="text-lg font-black text-text-h uppercase tracking-tight">
            Recent Bills
          </h3>
          <p className="text-[10px] font-bold text-text-m uppercase tracking-widest">
            Latest Transactions
          </p>
        </div>
        <button
          onClick={() => navigate('/sales')}
          className="text-xs font-black text-q-green hover:underline flex items-center gap-1 transition-all active:scale-95"
        >
          VIEW ALL <ChevronRight size={14} />
        </button>
      </div>

      <div className="space-y-3 flex-1 overflow-y-auto custom-scrollbar">
        {sales && sales.length > 0 ? (
          sales.map((sale) => (
            <div
              key={sale.id}
              onClick={() => navigate('/sales')}
              className="flex items-center gap-3.5 rounded-2xl bg-app-bg p-3.5 hover:border-q-green/40 hover:translate-x-1 transition-all duration-200 cursor-pointer group border border-v-border/60"
            >
              <div className="w-10 h-10 shrink-0 rounded-xl bg-card-bg border border-v-border flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                <ReceiptText size={18} className="text-text-m group-hover:text-q-green transition-colors" />
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-xs font-black text-text-h truncate">
                  #{sale.booking_ref}
                </p>
                <p className="text-[11px] text-text-m font-bold truncate mt-0.5">
                  {sale.user_name || 'Walk-in'}
                </p>
              </div>

              <div className="text-right shrink-0">
                <p className="font-black text-text-h text-sm tabular-nums">
                  ₹{Number(sale.price || 0).toLocaleString('en-IN')}
                </p>
                <span
                  className={`inline-block text-[9px] font-black px-2 py-0.5 rounded-md uppercase tracking-tighter ${
                    sale.status === 'CANCELLED'
                      ? 'bg-red-500/10 text-red-500'
                      : 'bg-q-green/10 text-q-green'
                  }`}
                >
                  {sale.status}
                </span>
              </div>
            </div>
          ))
        ) : (
          <div className="flex flex-col items-center justify-center h-full py-12">
            <ReceiptText size={44} className="text-text-m opacity-20 mb-2" />
            <p className="text-xs font-bold text-text-m uppercase tracking-widest opacity-60">
              No bills found today
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default RecentSales;