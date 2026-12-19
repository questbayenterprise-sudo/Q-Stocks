import React, { useEffect, useState } from 'react';

const WeeklyChart = ({ trends = [] }) => {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 80);
    return () => clearTimeout(t);
  }, [trends]);

  const maxCount =
    trends.length > 0 ? Math.max(...trends.map((t) => t.total_bookings || 0), 1) : 1;
  const totalWeekBills = trends.reduce((s, t) => s + (t.total_bookings || 0), 0);

  return (
    <div className="bg-card-bg p-6 md:p-8 rounded-[2.5rem] border border-v-border shadow-sm h-full flex flex-col">
      <div className="flex items-start justify-between gap-4 mb-6 md:mb-8">
        <div>
          <h3 className="text-base md:text-lg font-black text-text-h uppercase tracking-tight">
            Billing Trend
          </h3>
          <p className="text-[10px] font-bold text-text-m uppercase tracking-widest mt-0.5">
            Last 7 Days Activity
          </p>
        </div>

        <span className="px-3 py-1.5 rounded-xl bg-q-green/10 text-q-green text-[10px] font-black uppercase tracking-wider">
          {totalWeekBills} {totalWeekBills === 1 ? 'Bill' : 'Bills'} This Week
        </span>
      </div>

      {/* Chart Area with Subtle Dashed Gridlines */}
      <div className="relative flex-1 flex items-end justify-between gap-2 sm:gap-4 px-2 min-h-[210px] pt-6">
        {/* Background horizontal dashed guides */}
        <div className="absolute inset-x-2 top-6 bottom-7 flex flex-col justify-between pointer-events-none">
          <div className="border-b border-dashed border-v-border/70 w-full" />
          <div className="border-b border-dashed border-v-border/70 w-full" />
          <div className="border-b border-dashed border-v-border/70 w-full" />
        </div>

        {trends.map((t, i) => {
          const count = t.total_bookings || 0;
          const pct = Math.max((count / maxCount) * 100, count > 0 ? 14 : 6);
          const isToday = i === trends.length - 1;

          return (
            <div
              key={i}
              className="relative z-10 flex flex-col items-center gap-2 flex-1 group h-full justify-end"
            >
              {/* Value Badge */}
              <span
                className={`text-[10px] font-black px-2 py-0.5 rounded-lg transition-all duration-300 ${
                  count > 0
                    ? 'bg-q-green/10 text-q-green opacity-100'
                    : 'text-text-m opacity-0 group-hover:opacity-100'
                }`}
              >
                {count}
              </span>

              {/* Animated Bar */}
              <div
                style={{ height: mounted ? `${pct}%` : '4%' }}
                className={`w-full max-w-[20px] sm:max-w-[28px] md:max-w-[34px] rounded-t-xl transition-all duration-700 ease-out cursor-pointer ${
                  count > 0
                    ? isToday
                      ? 'bg-gradient-to-t from-q-green to-emerald-400 shadow-lg shadow-q-green/30 group-hover:brightness-110'
                      : 'bg-gradient-to-t from-q-green/80 to-emerald-400/80 group-hover:from-q-green group-hover:to-emerald-400'
                    : 'bg-app-bg border border-v-border/80'
                }`}
              />

              {/* Day Label */}
              <span
                className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${
                  isToday ? 'bg-q-green/15 text-q-green' : 'text-text-m'
                }`}
              >
                {t.day_name}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default WeeklyChart;