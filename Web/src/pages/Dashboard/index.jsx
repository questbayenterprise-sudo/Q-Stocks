import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

import DashboardHeader from './components/DashboardHeader';
import QuickActions from './components/QuickActions';
import AnalyticsCards from './components/AnalyticsCards';
import WeeklyChart from './components/WeeklyChart';
import RecentSales from './components/RecentSales';
import { fetchDashboardData } from '../../api/dashboardApi';

const DashboardPage = () => {
  const navigate = useNavigate();
  const [data, setData] = useState({ analytics: null, recentSales: [] });
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadData = useCallback(
    async (showFullLoader = true) => {
      if (showFullLoader) setLoading(true);
      else setIsRefreshing(true);

      try {
        const userStr = localStorage.getItem('user');
        if (!userStr) {
          navigate('/');
          return;
        }

        const user = JSON.parse(userStr);
        const result = await fetchDashboardData(user.id, user.userType_id || user.UserType);
        setData(result);
      } catch (err) {
        console.error('Dashboard Sync Error:', err);
      } finally {
        setLoading(false);
        setIsRefreshing(false);
      }
    },
    [navigate]
  );

  useEffect(() => {
    loadData(true);
  }, [loadData]);

  if (loading) {
    return (
      <div className="flex h-[calc(100vh-3.5rem)] flex-col items-center justify-center bg-app-bg transition-colors duration-300">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-q-green border-t-transparent" />
        <p className="mt-4 font-black text-text-m animate-pulse tracking-widest uppercase text-[10px]">
          Loading Showroom Dashboard...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-app-bg p-4 md:p-8 lg:p-10 transition-colors duration-300">
      <div className="max-w-7xl mx-auto space-y-7 pb-10 animate-in fade-in slide-in-from-bottom-3 duration-500">
        {/* Header with Working Refresh */}
        <DashboardHeader onRefresh={() => loadData(false)} isRefreshing={isRefreshing} />

        {/* Animated Quick Shortcuts */}
        <QuickActions />

        {/* Animated KPI Cards */}
        <AnalyticsCards analytics={data.analytics} />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Animated Weekly Chart */}
          <div className="lg:col-span-2">
            <WeeklyChart trends={data.analytics?.weekly_trend || []} />
          </div>

          {/* Clickable Recent Bills */}
          <div className="lg:col-span-1">
            <RecentSales sales={data.recentSales} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;