import React from 'react';

const AnalyticsCards = ({ analytics }) => {
  const cards = [
    { 
      label: "Today Sales", 
      value: `₹${analytics?.today_sales || 0}`, 
      color: "text-emerald-500" 
    },
    { 
      label: "Weekly Sales", 
      value: `₹${analytics?.weekly_sales || 0}`, 
      color: "text-cyan-500" 
    },
    { 
      label: "Monthly Sales", 
      value: `₹${analytics?.monthly_sales || 0}`, 
      color: "text-indigo-500" 
    },
    { 
      label: "Stock (kg)", 
      value: `${analytics?.total_stock || 0}`, 
      color: "text-blue-500" 
    },
    { 
      label: "Pending Dues", 
      value: `₹${analytics?.total_pending || 0}`, 
      color: "text-red-500" 
    },
  ];

 return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 md:gap-4">
      {cards.map((card, i) => (
        <div 
          key={i} 
          className={`bg-card-bg p-5 rounded-[2rem] border border-border-v shadow-sm transition-all ${i === 4 ? 'col-span-2 md:col-span-1' : ''}`}
        >
          <p className="text-[9px] md:text-[10px] font-black uppercase tracking-[0.15em] text-text-muted truncate">
            {card.label}
          </p>
          
          <p className={`text-xl md:text-2xl font-black mt-1 tracking-tight truncate ${card.color}`}>
            {card.value}
          </p>
          
          <div className="mt-3 w-10 h-1 rounded-full bg-slate-100 dark:bg-slate-800">
            <div className={`h-full rounded-full ${card.color.replace('text', 'bg')} w-1/2`} />
          </div>
        </div>
      ))}
    </div>
  );
};

export default AnalyticsCards;