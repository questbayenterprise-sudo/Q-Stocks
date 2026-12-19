import React from 'react';
import {
  ShoppingBasket, NotebookText, Warehouse, BarChart3, Wrench, ArrowUpRight
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useSettings } from '../../../context/SettingsContext';

const QuickActions = () => {
  const navigate = useNavigate();
  const { settings } = useSettings();

  const actions = [
    {
      label: 'Products',
      sub: 'Goods & HSN',
      icon: ShoppingBasket,
      color: 'text-orange-500',
      bgColor: 'bg-orange-500/10',
      hoverBorder: 'hover:border-orange-500/40',
      path: '/products',
    },
    ...(settings?.enable_service_module
      ? [
          {
            label: 'Services',
            sub: 'SAC Rate Card',
            icon: Wrench,
            color: 'text-q-green',
            bgColor: 'bg-q-green/10',
            hoverBorder: 'hover:border-q-green/40',
            path: '/services',
          },
        ]
      : []),
    {
      label: 'Ledger',
      sub: 'Customer Dues',
      icon: NotebookText,
      color: 'text-blue-500',
      bgColor: 'bg-blue-500/10',
      hoverBorder: 'hover:border-blue-500/40',
      path: '/customers',
    },
    {
      label: 'Stocks',
      sub: 'Qty & Serials',
      icon: Warehouse,
      color: 'text-teal-500',
      bgColor: 'bg-teal-500/10',
      hoverBorder: 'hover:border-teal-500/40',
      path: '/stocks',
    },
    {
      label: 'Reports',
      sub: 'GST & Export',
      icon: BarChart3,
      color: 'text-purple-500',
      bgColor: 'bg-purple-500/10',
      hoverBorder: 'hover:border-purple-500/40',
      path: '/reports',
    },
  ];

  return (
    <div className={`grid grid-cols-2 sm:grid-cols-3 ${actions.length >= 5 ? 'lg:grid-cols-5' : 'lg:grid-cols-4'} gap-3 md:gap-4`}>
      {actions.map((action, i) => {
        const Icon = action.icon;
        return (
          <button
            key={i}
            onClick={() => navigate(action.path)}
            className={`group relative flex items-center gap-3.5 p-4 md:p-5 bg-card-bg rounded-3xl border border-v-border shadow-sm ${action.hoverBorder} hover:-translate-y-1 hover:shadow-md transition-all duration-300 active:scale-95 text-left`}
          >
            <div className={`p-3 rounded-2xl ${action.bgColor} ${action.color} group-hover:scale-110 transition-transform duration-300 shrink-0`}>
              <Icon className="w-5 h-5" strokeWidth={2.5} />
            </div>
            <div className="min-w-0 flex-1">
              <span className="block text-sm font-black text-text-h tracking-tight truncate">
                {action.label}
              </span>
              <span className="block text-[10px] font-bold text-text-m truncate">
                {action.sub}
              </span>
            </div>
            <ArrowUpRight
              size={15}
              className="text-text-m/40 group-hover:text-q-green group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0"
            />
          </button>
        );
      })}
    </div>
  );
};

export default QuickActions;