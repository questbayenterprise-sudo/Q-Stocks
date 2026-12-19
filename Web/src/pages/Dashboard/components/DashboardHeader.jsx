import React, { useState } from 'react';
import { Bell, User, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const DashboardHeader = ({ onRefresh, isRefreshing: parentRefreshing }) => {
  const [localSpin, setLocalSpin] = useState(false);
  const navigate = useNavigate();

  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const username = user.username || 'Manager';
  const role = user.UserType || user.userType_id || 'Store Manager';

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';

  const spinning = Boolean(localSpin || parentRefreshing);

  const handleRefresh = async () => {
    if (!onRefresh || spinning) return;
    setLocalSpin(true);
    try {
      await onRefresh();
    } finally {
      setTimeout(() => setLocalSpin(false), 500);
    }
  };

  return (
    <div className="flex items-center justify-between gap-4 transition-colors duration-300">
      {/* Left: User Avatar & Greeting */}
      <div className="flex items-center gap-4 min-w-0">
        <div
          onClick={() => navigate('/profile')}
          className="h-12 w-12 shrink-0 rounded-2xl bg-gradient-to-br from-q-green/20 to-emerald-400/10 flex items-center justify-center border border-q-green/30 shadow-sm cursor-pointer hover:scale-105 transition-transform"
        >
          <User className="text-q-green w-6 h-6" />
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-q-green">
              {greeting}
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-q-green/10 text-[9px] font-black text-q-green uppercase">
              <span className="w-1.5 h-1.5 rounded-full bg-q-green animate-pulse" />
              Live
            </span>
          </div>
          <h2 className="text-xl md:text-2xl font-black text-text-h tracking-tight leading-tight truncate">
            {username}
          </h2>
          <p className="text-[10px] font-bold text-text-m uppercase tracking-[0.15em]">
            {role}
          </p>
        </div>
      </div>

      {/* Right: Refresh & Pending Alert Bell */}
      <div className="flex items-center gap-2.5">
        <button
          onClick={handleRefresh}
          disabled={spinning}
          title="Refresh Dashboard"
          className="p-3 rounded-2xl bg-card-bg border border-v-border shadow-sm hover:border-q-green/50 hover:bg-app-bg transition-all active:scale-90 group disabled:opacity-50"
        >
          <RefreshCw
            className={`w-5 h-5 text-text-m group-hover:text-q-green transition-all ${
              spinning ? 'animate-spin text-q-green' : ''
            }`}
          />
        </button>

        <button
          onClick={() => navigate('/inventory/pending')}
          title="View Pending Dues"
          className="relative p-3 shrink-0 rounded-2xl bg-card-bg border border-v-border shadow-sm hover:border-q-green/50 hover:bg-app-bg transition-all active:scale-90 group"
        >
          <Bell className="w-5 h-5 text-text-m group-hover:text-q-green transition-colors" />
          <span className="absolute top-2.5 right-2.5 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-card-bg animate-pulse" />
        </button>
      </div>
    </div>
  );
};

export default DashboardHeader;