import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { 
  ArrowLeft, User, Phone, Save, 
  Loader2, Trash2, AlertTriangle, X 
} from 'lucide-react';
import api from '../../api/axiosInstance';

const AddCustomerPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const existingCustomer = location.state?.customer;

  const [name, setName] = useState(existingCustomer?.name || '');
  const [phone, setPhone] = useState(existingCustomer?.phone || '');
  const [loading, setLoading] = useState(false);
  
  // State for Confirmation Modal
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (existingCustomer) {
        await api.post('/UpdateCustomer', { id: existingCustomer.id, name, phone });
      } else {
        await api.post('/CreateCustomer', { name, phone });
      }
      navigate('/customers');
    } catch (err) {
      alert("Failed to save customer");
    } finally {
      setLoading(false);
    }
  };

  const processDelete = async () => {
    setLoading(true);
    setShowDeleteModal(false); // Close modal immediately
    try {
      await api.delete(`/DeleteCustomer/${existingCustomer.id}`);
      navigate('/customers');
    } catch (err) {
      alert("Delete failed");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-app-bg transition-colors duration-300 relative">
      
      {/* --- DELETE CONFIRMATION MODAL --- */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-card-bg w-full max-w-sm rounded-[2.5rem] border border-border-v shadow-2xl p-8 animate-in zoom-in-95 duration-300">
            <div className="flex flex-col items-center text-center">
              <div className="w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center mb-6">
                <AlertTriangle className="text-red-500 w-10 h-10" />
              </div>
              
              <h3 className="text-xl font-black text-text-h uppercase tracking-tight">Are you sure?</h3>
              <p className="text-text-m text-sm mt-3 font-medium leading-relaxed">
                You are about to deactivate <span className="font-bold text-text-h">"{existingCustomer.name}"</span>. 
                This will hide them from your active ledger list.
              </p>

              <div className="grid grid-cols-2 gap-4 w-full mt-8">
                <button 
                  onClick={() => setShowDeleteModal(false)}
                  className="py-4 bg-app-bg border border-border-v rounded-2xl font-black text-text-m text-[10px] tracking-widest uppercase hover:bg-slate-100 transition-all"
                >
                  Cancel
                </button>
                <button 
                  onClick={processDelete}
                  className="py-4 bg-red-500 text-white rounded-2xl font-black text-[10px] tracking-widest uppercase shadow-lg shadow-red-500/20 hover:bg-red-600 transition-all"
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- HEADER --- */}
      <div className="p-6 bg-card-bg border-b border-border-v flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(-1)} className="p-2 bg-app-bg text-text-h hover:text-q-green rounded-full transition-all">
            <ArrowLeft />
          </button>
          <h1 className="text-xl font-black text-text-h uppercase tracking-tight">
            {existingCustomer ? 'Edit Customer' : 'New Customer'}
          </h1>
        </div>
        
        {existingCustomer && (
          <button 
            onClick={() => setShowDeleteModal(true)}
            className="p-3 text-red-500 bg-red-500/10 rounded-2xl hover:bg-red-500 hover:text-white transition-all active:scale-90"
            title="Delete Customer"
          >
            <Trash2 size={20} />
          </button>
        )}
      </div>

      {/* --- FORM --- */}
      <form onSubmit={handleSubmit} className="p-8 max-w-xl mx-auto space-y-8">
        <div className="bg-card-bg p-8 rounded-[2.5rem] border border-border-v shadow-sm space-y-6">
          <div className="space-y-2">
            <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-2">Full Name</label>
            <div className="relative">
              <User className="absolute left-4 top-1/2 -translate-y-1/2 text-text-m opacity-40" size={18} />
              <input 
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full pl-12 pr-4 py-4 bg-app-bg border-2 border-border-v rounded-2xl outline-none focus:border-q-green text-text-h font-bold transition-all"
                placeholder="Enter customer name"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-2">Phone Number</label>
            <div className="relative">
              <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-text-m opacity-40" size={18} />
              <input 
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full pl-12 pr-4 py-4 bg-app-bg border-2 border-border-v rounded-2xl outline-none focus:border-q-green text-text-h font-bold transition-all"
                placeholder="Optional"
              />
            </div>
          </div>
        </div>

        <button 
          type="submit"
          disabled={loading}
          className="w-full bg-q-green hover:bg-q-green-dark text-white font-black py-5 rounded-3xl shadow-xl shadow-q-green/20 flex items-center justify-center gap-3 transition-all active:scale-95 disabled:opacity-50"
        >
          {loading ? <Loader2 className="animate-spin" /> : <><Save size={20}/> {existingCustomer ? 'UPDATE CUSTOMER' : 'SAVE CUSTOMER'}</>}
        </button>
      </form>
    </div>
  );
};

export default AddCustomerPage;