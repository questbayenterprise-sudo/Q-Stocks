import React, { useState } from 'react';
import { Bell, User, RefreshCw } from 'lucide-react';

const DashboardHeader = ({ onRefresh }) => {
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  // Safe parsing of user session
  const user = JSON.parse(localStorage.getItem('user')) || { username: 'Manager', UserType: 'Staff' };

  // FUNCTION: Handle Data Refresh
  const handleRefresh = async () => {
    if (!onRefresh) return;
    
    setIsRefreshing(true);
    try {
      await onRefresh(); // Calls the fetch function from the parent Dashboard
    } finally {
      // Small delay so the user sees the spin animation
      setTimeout(() => setIsRefreshing(false), 500);
    }
  };

  // FUNCTION: Handle Notifications
  const handleNotificationClick = () => {
    alert("No new notifications"); // Replace with a modal or dropdown later
  };

  return (
    <div className="flex items-center justify-between gap-4 transition-colors duration-300">
      
      {/* Left: User Profile Info */}
      <div className="flex items-center gap-4 min-w-0">
        <div className="h-12 w-12 shrink-0 rounded-2xl bg-q-green/10 flex items-center justify-center border border-q-green/20 shadow-sm">
          <User className="text-q-green w-6 h-6" />
        </div>
        
        <div className="truncate">
          <h2 className="text-xl font-black text-text-h tracking-tight leading-tight truncate">
            Hello, {user.username}!
          </h2>
          <p className="text-[10px] font-bold text-text-m uppercase tracking-[0.15em] mt-0.5">
            {user.UserType || 'Store Manager'}
          </p>
        </div>
      </div>

      {/* Right: Action Buttons */}
      <div className="flex items-center gap-3">
        
        {/* NEW: Refresh Button */}
        <button 
          onClick={handleRefresh}
          disabled={isRefreshing}
          title="Refresh Data"
          className="p-3 rounded-2xl bg-card-bg border border-border-v shadow-sm hover:bg-app-bg transition-all active:scale-95 group disabled:opacity-50"
        >
          <RefreshCw 
            className={`w-5 h-5 text-text-m group-hover:text-q-green transition-all ${isRefreshing ? 'animate-spin text-q-green' : ''}`} 
          />
        </button>

        {/* Notification Button */}
        <button 
          onClick={handleNotificationClick}
          className="relative p-3 shrink-0 rounded-2xl bg-card-bg border border-border-v shadow-sm hover:bg-app-bg transition-all active:scale-95 group"
        >
          <Bell className="w-5 h-5 text-text-m group-hover:text-q-green transition-colors" />
          
          {/* Notification Dot */}
          <span className="absolute top-3 right-3 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-card-bg"></span>
        </button>

      </div>
    </div>
  );
};

export default DashboardHeader;