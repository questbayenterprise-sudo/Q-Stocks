import React from 'react';

const WeeklyChart = ({ trends }) => {
  // Logic to find max value for scaling the bars
  const maxCount = trends && trends.length > 0 
    ? Math.max(...trends.map(t => t.total_bookings || 0)) 
    : 1;

return (
    <div className="bg-card-bg p-6 md:p-8 rounded-[2.5rem] border border-border-v shadow-sm h-full flex flex-col">
      <div className="mb-6 md:mb-10">
        <h3 className="text-base md:text-lg font-black text-text-h uppercase">Sales Trend</h3>
        <p className="text-[9px] md:text-[10px] font-bold text-text-m uppercase tracking-widest mt-1">Activity per day</p>
      </div>

      <div className="flex-1 flex items-end justify-between gap-1 sm:gap-2 px-1 min-h-[180px]">
        {trends.map((t, i) => {
          const barHeight = ((t.total_bookings || 0) / (maxCount || 1)) * 100;
          return (
            <div key={i} className="flex flex-col items-center gap-2 flex-1 group h-full justify-end">
              <span className="text-[9px] font-black text-q-green opacity-0 group-hover:opacity-100 transition-all mb-1">
                {t.total_bookings}
              </span>
              <div 
                style={{ height: `${Math.max(barHeight, 8)}%` }}
                className="w-full max-w-[12px] sm:max-w-[24px] md:max-w-[32px] rounded-t-lg md:rounded-t-xl bg-gradient-to-b from-emerald-400 to-q-green shadow-lg transition-all duration-700"
              />
              <span className="text-[8px] md:text-[10px] font-black text-text-m uppercase">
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