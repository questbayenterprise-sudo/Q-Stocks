import React, { useEffect, useState } from 'react';
import { TrendingUp, Calendar, BarChart3, Package, AlertCircle } from 'lucide-react';

const useCountUp = (target, duration = 650) => {
  const [val, setVal] = useState(0);

  useEffect(() => {
    const end = Number(target || 0);
    if (end === 0) {
      setVal(0);
      return;
    }
    let startTime = null;
    let rafId;
    const step = (ts) => {
      if (!startTime) startTime = ts;
      const progress = Math.min((ts - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // cubic ease-out
      setVal(Math.round(end * eased));
      if (progress < 1) rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target, duration]);

  return val;
};

const KpiCard = ({ label, rawValue, isCurrency = true, color, barColor, bgTint, icon: Icon, fullSpan }) => {
  const animated = useCountUp(rawValue);
  const formatted = animated.toLocaleString('en-IN');

  return (
    <div
      className={`group bg-card-bg p-5 rounded-[2rem] border border-v-border shadow-sm hover:-translate-y-1 hover:shadow-lg transition-all duration-300 ${
        fullSpan ? 'col-span-2 md:col-span-1' : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-black uppercase tracking-[0.14em] text-text-m truncate">
          {label}
        </p>
        <div className={`p-2 rounded-xl ${bgTint} ${color} group-hover:scale-110 transition-transform`}>
          <Icon size={15} strokeWidth={2.5} />
        </div>
      </div>

      <p className={`text-xl md:text-2xl font-black mt-2 tracking-tight truncate tabular-nums ${color}`}>
        {isCurrency ? `₹${formatted}` : formatted}
      </p>

      <div className="mt-3 w-full h-1.5 rounded-full bg-app-bg overflow-hidden">
        <div
          className={`h-full rounded-full ${barColor} transition-all duration-700 w-1/2 group-hover:w-3/4`}
        />
      </div>
    </div>
  );
};

const AnalyticsCards = ({ analytics }) => {
  const cards = [
    {
      label: 'Today Sales',
      rawValue: analytics?.today_sales || 0,
      isCurrency: true,
      color: 'text-emerald-500',
      barColor: 'bg-emerald-500',
      bgTint: 'bg-emerald-500/10',
      icon: TrendingUp,
    },
    {
      label: 'Weekly Sales',
      rawValue: analytics?.weekly_sales || 0,
      isCurrency: true,
      color: 'text-cyan-500',
      barColor: 'bg-cyan-500',
      bgTint: 'bg-cyan-500/10',
      icon: Calendar,
    },
    {
      label: 'Monthly Sales',
      rawValue: analytics?.monthly_sales || 0,
      isCurrency: true,
      color: 'text-indigo-500',
      barColor: 'bg-indigo-500',
      bgTint: 'bg-indigo-500/10',
      icon: BarChart3,
    },
    {
      label: 'Stock Units',
      rawValue: analytics?.total_stock || 0,
      isCurrency: false,
      color: 'text-blue-500',
      barColor: 'bg-blue-500',
      bgTint: 'bg-blue-500/10',
      icon: Package,
    },
    {
      label: 'Pending Dues',
      rawValue: analytics?.total_pending || 0,
      isCurrency: true,
      color: 'text-red-500',
      barColor: 'bg-red-500',
      bgTint: 'bg-red-500/10',
      icon: AlertCircle,
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 md:gap-4">
      {cards.map((card, i) => (
        <KpiCard key={i} {...card} fullSpan={i === 4} />
      ))}
    </div>
  );
};

export default AnalyticsCards;