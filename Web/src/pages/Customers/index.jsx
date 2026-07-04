import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  UserPlus, Search, Phone, ChevronRight, 
  Loader2, Edit3, Trash2, AlertTriangle 
} from 'lucide-react';
import { getCustomers } from '../../api/customerApi';
import api from '../../api/axiosInstance';

const CustomerListPage = () => {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();

  // Modal States
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [customerToDelete, setCustomerToDelete] = useState(null);

  useEffect(() => {
    loadCustomers();
  }, []);

  const loadCustomers = async () => {
    setLoading(true);
    const data = await getCustomers();
    setCustomers(data);
    setLoading(false);
  };

  const handleDeleteClick = (e, customer) => {
    e.stopPropagation(); // Prevent navigating to ledger
    setCustomerToDelete(customer);
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (!customerToDelete) return;
    try {
      await api.delete(`/DeleteCustomer/${customerToDelete.id}`);
      setShowDeleteModal(false);
      loadCustomers(); // Refresh list
    } catch (err) {
      alert("Delete failed");
    }
  };

  const filtered = customers.filter(c => 
    c.name.toLowerCase().includes(search.toLowerCase()) || 
    (c.phone && c.phone.includes(search))
  );

  return (
    <div className="min-h-screen bg-[#F8F9FA] p-6 lg:p-10 relative">
      
      {/* --- DELETE CONFIRMATION MODAL --- */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white w-full max-w-sm rounded-[2.5rem] p-8 shadow-2xl animate-in zoom-in-95">
            <div className="flex flex-col items-center text-center">
              <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mb-4 text-white">
                <AlertTriangle size={32} />
              </div>
              <h3 className="text-xl font-black text-slate-900">Remove Customer?</h3>
              <p className="text-slate-500 text-sm mt-2">
                This will deactivate <b>{customerToDelete?.name}</b>. Their ledger history will be preserved but hidden.
              </p>
              <div className="grid grid-cols-2 gap-3 w-full mt-8">
                <button onClick={() => setShowDeleteModal(false)} className="py-3 bg-slate-100 rounded-2xl font-bold text-slate-600">Cancel</button>
                <button onClick={confirmDelete} className="py-3 bg-red-500 text-white rounded-2xl font-bold shadow-lg shadow-red-200">Confirm</button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-5xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-black text-slate-900 uppercase tracking-tight">Customer Ledger</h1>
          <button 
            onClick={() => navigate('/customers/add')}
            className="bg-q-green text-white px-6 py-3 rounded-2xl font-bold flex gap-2 items-center hover:bg-q-green-dark transition-all shadow-lg shadow-q-green/20"
          >
            <UserPlus size={20} /> NEW CUSTOMER
          </button>
        </div>

        <div className="relative mb-8">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
          <input 
            className="w-full pl-12 pr-4 py-5 bg-white border border-slate-200 rounded-[1.5rem] outline-none focus:border-q-green focus:ring-4 focus:ring-q-green/5 transition-all shadow-sm"
            placeholder="Search customer name or phone..."
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="animate-spin text-q-green" size={40} /></div>
        ) : (
          <div className="grid gap-4">
            {filtered.map(customer => (
              <div 
                key={customer.id} 
                onClick={() => navigate(`/customers/ledger/${customer.id}`)}
                className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm flex items-center gap-4 hover:shadow-md transition-all cursor-pointer group"
              >
                {/* Avatar */}
                <div className="w-14 h-14 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-q-green/10 group-hover:text-q-green transition-colors font-black text-xl">
                  {customer.name[0].toUpperCase()}
                </div>

                {/* Info */}
                <div className="flex-1">
                  <h3 className="font-black text-slate-800 text-lg leading-tight uppercase tracking-tight">{customer.name}</h3>
                  <div className="flex items-center gap-1 text-slate-400 text-xs mt-1 font-medium">
                    <Phone size={12} /> {customer.phone || 'No phone'}
                  </div>
                </div>

                {/* Balance */}
                <div className="text-right px-4 border-r border-slate-100">
                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Balance</p>
                  <p className={`font-black text-lg ${customer.current_balance > 0 ? 'text-red-500' : 'text-emerald-500'}`}>
                    ₹{customer.current_balance.toLocaleString()}
                  </p>
                </div>

                {/* --- ACTION BUTTONS --- */}
                <div className="flex items-center gap-1">
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate('/customers/add', { state: { customer } });
                    }}
                    className="p-3 text-slate-400 hover:text-q-green hover:bg-q-green/5 rounded-xl transition-all"
                  >
                    <Edit3 size={18} />
                  </button>
                  <button 
                    onClick={(e) => handleDeleteClick(e, customer)}
                    className="p-3 text-slate-400 hover:text-red-500 hover:bg-red-500/5 rounded-xl transition-all"
                  >
                    <Trash2 size={18} />
                  </button>
                  <div className="pl-2">
                    <ChevronRight className="text-slate-300 group-hover:text-q-green group-hover:translate-x-1 transition-all" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default CustomerListPage;