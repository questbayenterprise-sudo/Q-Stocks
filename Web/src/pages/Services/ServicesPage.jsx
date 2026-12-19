import React, { useState, useEffect, useMemo } from 'react';
import {
  Wrench, Plus, Search, Loader2, X, Edit2, Trash2,
  CheckCircle2, IndianRupee, FileBadge, Check
} from 'lucide-react';
import { getProducts, saveProduct, deleteProduct } from '../../api/productApi';
import CustomSelect from '../../components/Common/CustomSelect';

const ServicesPage = () => {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Add / Edit Modal State
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    sac_code: '998714', // Default Automobile Repair & Maintenance SAC
    base_price: '',
    gst_rate: '18',
    uom: 'SVC',
    is_tax_inclusive: true,
  });

  const loadServices = async () => {
    setLoading(true);
    try {
      const data = await getProducts();
      // Only keep Service items (item_type === 'SERVICE')
      const serviceList = (Array.isArray(data) ? data : []).filter(
        (p) => p.item_type === 'SERVICE'
      );
      setServices(serviceList);
    } catch (err) {
      console.error('Failed to load services:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadServices();
  }, []);

  const openAddModal = () => {
    setEditingId(null);
    setFormData({
      name: '',
      sac_code: '998714',
      base_price: '',
      gst_rate: '18',
      uom: 'SVC',
      is_tax_inclusive: true,
    });
    setShowModal(true);
  };

  const openEditModal = (svc) => {
    setEditingId(svc.id);
    setFormData({
      name: svc.name || '',
      sac_code: svc.sac_code || '998714',
      base_price: svc.base_price || '',
      gst_rate: String(svc.gst_rate ?? '18'),
      uom: svc.uom || 'SVC',
      is_tax_inclusive: svc.is_tax_inclusive ?? true,
    });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.base_price) {
      return alert('Service Name and Price are required');
    }

    setSubmitting(true);
    try {
      const data = new FormData();
      data.append('id', editingId ? String(editingId) : '0');
      data.append('item_type', 'SERVICE');
      data.append('name', formData.name);
      data.append('sac_code', formData.sac_code || '998714');
      data.append('base_price', formData.base_price);
      data.append('gst_rate', formData.gst_rate);
      data.append('uom', formData.uom);
      data.append('is_tax_inclusive', formData.is_tax_inclusive);

      const result = await saveProduct(data);
      if (result.success) {
        setShowModal(false);
        loadServices();
      }
    } catch (err) {
      alert('Failed to save service');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Delete this service from master?')) {
      await deleteProduct(id);
      loadServices();
    }
  };

  const filtered = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return services.filter(
      (s) =>
        (s.name || '').toLowerCase().includes(q) ||
        (s.sac_code || '').toLowerCase().includes(q)
    );
  }, [services, searchQuery]);

  return (
    <div className="min-h-screen bg-app-bg p-4 md:p-8 lg:p-10 transition-colors duration-300">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
          <div>
            <h1 className="text-3xl font-black text-text-h tracking-tight flex items-center gap-3">
              <Wrench className="text-q-green" size={28} /> Service Master
            </h1>
            <p className="text-text-m font-medium mt-1">
              Manage your showroom service catalog, labour charges &amp; SAC codes (GST 2.0).
            </p>
          </div>

          <button
            onClick={openAddModal}
            className="flex items-center gap-2 bg-q-green hover:bg-q-green-dark text-white px-7 py-3.5 rounded-2xl font-black shadow-lg shadow-q-green/20 transition-all active:scale-95"
          >
            <Plus size={20} />
            <span>ADD NEW SERVICE</span>
          </button>
        </div>

        {/* Search Bar */}
        <div className="relative mb-8">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-text-m" size={18} />
          <input
            type="text"
            placeholder="Search service name or SAC code (e.g. 9987)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-12 pr-4 py-4 bg-card-bg border-2 border-v-border rounded-2xl outline-none focus:border-q-green text-text-h font-medium shadow-sm"
          />
        </div>

        {/* Services Grid */}
        {loading ? (
          <div className="py-20 text-center">
            <Loader2 className="animate-spin text-q-green mx-auto mb-3" size={36} />
            <p className="text-[10px] font-black text-text-m uppercase tracking-widest">
              Loading Service Master...
            </p>
          </div>
        ) : filtered.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filtered.map((svc) => (
              <div
                key={svc.id}
                className="bg-card-bg rounded-[2rem] p-6 border border-v-border shadow-sm hover:shadow-md transition-all group relative flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-[9px] font-black px-2.5 py-1 rounded-md bg-purple-500/10 text-purple-600 uppercase tracking-wider">
                      SERVICE
                    </span>

                    {/* Action Buttons on Hover */}
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => openEditModal(svc)}
                        className="p-1.5 rounded-xl bg-app-bg text-blue-500 hover:bg-blue-50"
                        title="Edit Service"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        onClick={() => handleDelete(svc.id)}
                        className="p-1.5 rounded-xl bg-app-bg text-red-500 hover:bg-red-50"
                        title="Delete Service"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <h3 className="text-lg font-black text-text-h uppercase tracking-tight leading-tight line-clamp-2">
                    {svc.name}
                  </h3>

                  <div className="flex items-center gap-2 mt-2 text-xs text-text-m font-bold">
                    <span className="flex items-center gap-1">
                      <FileBadge size={13} className="text-q-green" /> SAC: {svc.sac_code || '998714'}
                    </span>
                    <span>•</span>
                    <span className="text-q-green">GST {svc.gst_rate ?? 18}%</span>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-v-border flex items-baseline justify-between">
                  <div>
                    <span className="text-2xl font-black text-q-green">₹{svc.base_price}</span>
                    <span className="text-[10px] font-bold text-text-m uppercase ml-1">/ {svc.uom || 'SVC'}</span>
                  </div>
                  <span className="text-[9px] font-black uppercase text-text-m bg-app-bg px-2 py-0.5 rounded border border-v-border">
                    {svc.is_tax_inclusive ? 'MRP Incl. GST' : '+ GST Extra'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-20 bg-card-bg rounded-[3rem] border-2 border-dashed border-v-border">
            <Wrench size={52} className="mx-auto text-text-m opacity-20 mb-3" />
            <h3 className="text-xl font-bold text-text-m opacity-50 uppercase tracking-widest">
              No services added yet
            </h3>
            <p className="text-text-m/50 text-xs mt-1">
              Add services like General Checkup, Car Wash, Wheel Alignment, AC Service.
            </p>
            <button
              onClick={openAddModal}
              className="mt-6 text-q-green font-black text-xs uppercase tracking-widest hover:underline"
            >
              + Create First Service
            </button>
          </div>
        )}
      </div>

      {/* QUICK ADD / EDIT SERVICE MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-card-bg w-full max-w-lg rounded-[2rem] border border-v-border shadow-2xl p-6 md:p-8 my-8">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-black text-text-h uppercase tracking-tight">
                {editingId ? 'Edit Service' : 'Add New Service'}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="p-2 rounded-full bg-app-bg text-text-m hover:text-text-h"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-5">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-2">
                  Service Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. General Service / Wheel Alignment / Car Wash"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-3.5 bg-app-bg border-2 border-v-border rounded-2xl outline-none focus:border-q-green text-text-h font-bold text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-2">
                    SAC Code (Service Code)
                  </label>
                  <input
                    type="text"
                    placeholder="998714"
                    value={formData.sac_code}
                    onChange={(e) => setFormData({ ...formData, sac_code: e.target.value })}
                    className="w-full px-4 py-3.5 bg-app-bg border-2 border-v-border rounded-2xl outline-none focus:border-q-green text-text-h font-bold text-sm"
                  />
                  <p className="text-[9px] text-text-m ml-2">998714 = Automobile | 998715 = Appliances</p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-2">
                    GST Rate
                  </label>
                  <CustomSelect
                    value={formData.gst_rate}
                    onChange={(v) => setFormData({ ...formData, gst_rate: v })}
                    options={[
                      { value: '0', label: '0% (Exempt)', tag: '0%' },
                      { value: '5', label: '5% GST', tag: '5%' },
                      { value: '18', label: '18% GST (Standard)', tag: '18%' },
                      { value: '40', label: '40% GST', tag: '40%' },
                    ]}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-2">
                    Service Charge (₹) *
                  </label>
                  <div className="relative">
                    <IndianRupee className="absolute left-4 top-1/2 -translate-y-1/2 text-q-green" size={18} />
                    <input
                      type="number"
                      required
                      step="0.01"
                      placeholder="0.00"
                      value={formData.base_price}
                      onChange={(e) => setFormData({ ...formData, base_price: e.target.value })}
                      className="w-full pl-11 pr-4 py-3.5 bg-app-bg border-2 border-v-border rounded-2xl outline-none focus:border-q-green text-q-green font-black text-xl"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-2">
                    Unit (UOM)
                  </label>
                  <CustomSelect
                    value={formData.uom}
                    onChange={(v) => setFormData({ ...formData, uom: v })}
                    options={[
                      { value: 'SVC', label: 'Per Service Job' },
                      { value: 'HR', label: 'Per Hour (Labour)' },
                      { value: 'SET', label: 'Per Set' },
                      { value: 'PCS', label: 'Per Piece' },
                    ]}
                  />
                </div>
              </div>

              <label className="flex items-center justify-between p-4 bg-app-bg rounded-2xl border border-v-border cursor-pointer">
                <div>
                  <p className="text-xs font-black text-text-h uppercase">Price Includes GST (MRP)</p>
                  <p className="text-[10px] text-text-m">Uncheck if GST should be added extra on bill</p>
                </div>
                <input
                  type="checkbox"
                  checked={formData.is_tax_inclusive}
                  onChange={(e) => setFormData({ ...formData, is_tax_inclusive: e.target.checked })}
                  className="w-5 h-5 accent-q-green"
                />
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-q-green hover:bg-q-green-dark text-white font-black py-4 rounded-2xl shadow-xl shadow-q-green/20 flex items-center justify-center gap-2 uppercase tracking-widest text-xs transition-all active:scale-95 disabled:opacity-50"
              >
                {submitting ? <Loader2 size={18} className="animate-spin" /> : <CheckCircle2 size={18} />}
                {editingId ? 'UPDATE SERVICE' : 'SAVE TO MASTER'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ServicesPage;