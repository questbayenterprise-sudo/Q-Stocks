import React from 'react';
import { ShoppingBasket, NotebookText, Warehouse, BarChart3 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const QuickActions = () => {
  const navigate = useNavigate();

  const actions = [
    // Using 500-weight colors with opacity (applied in JSX) for a unified look
    { label: "Products", icon: ShoppingBasket, color: "text-orange-500", bgColor: "bg-orange-500/10", path: "/products" },
    { label: "Ledger", icon: NotebookText, color: "text-blue-500", bgColor: "bg-blue-500/10", path: "/customers" },
    { label: "Stocks", icon: Warehouse, color: "text-teal-500", bgColor: "bg-teal-500/10", path: "/stocks" },
    { label: "Reports", icon: BarChart3, color: "text-purple-500", bgColor: "bg-purple-500/10", path: "/reports" },
  ];

return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6">
      {actions.map((action, i) => (
        <button
          key={i}
          onClick={() => navigate(action.path)}
          className="flex flex-row md:flex-col items-center gap-4 md:gap-3 p-4 md:p-6 bg-card-bg rounded-3xl border border-border-v shadow-sm hover:bg-app-bg transition-all active:scale-95 group"
        >
          <div className={`p-3 md:p-4 rounded-2xl ${action.bgColor} ${action.color} group-hover:scale-110 transition-transform`}>
            <action.icon className="w-5 h-5 md:w-6 md:h-6" strokeWidth={2.5} />
          </div>
          <span className="text-xs md:text-sm font-black text-text-h tracking-tight">
            {action.label}
          </span>
        </button>
      ))}
    </div>
  );
};

export default QuickActions;