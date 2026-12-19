import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Tag, Plus, Search, Loader2, X, Edit2, Trash2,
  CheckCircle2, Car, ArrowRight
} from 'lucide-react';
import { getBrands, saveBrand, deleteBrand } from '../../api/brandApi';

const BrandsPage = () => {
  const navigate = useNavigate();
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Add / Edit Modal
  const [showModal, setShowModal] = useState(false);
  const [editingBrand, setEditingBrand] = useState(null);
  const [brandName, setBrandName] = useState('');
  const [brandLogo, setBrandLogo] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

  const loadBrands = async () => {
    setLoading(true);
    try {
      const data = await getBrands();
      setBrands(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load brands:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBrands();
  }, []);

  const openAdd = () => {
    setEditingBrand(null);
    setBrandName('');
    setBrandLogo(null);
    setLogoPreview(null);
    setShowModal(true);
  };

  const openEdit = (b) => {
    setEditingBrand(b);
    setBrandName(b.name);
    setBrandLogo(null);
    setLogoPreview(b.logo_url ? `${baseUrl}/${b.logo_url.replace(/\\/g, '/')}` : null);
    setShowModal(true);
  };

  const handleLogoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setBrandLogo(file);
      setLogoPreview(URL.createObjectURL(file));
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!brandName.trim()) return alert('Brand name is required');

    setSubmitting(true);
    try {
      const data = new FormData();
      data.append('id', editingBrand ? String(editingBrand.id) : '0');
      data.append('name', brandName.trim());
      if (brandLogo) data.append('logo', brandLogo);

      const res = await saveBrand(data);
      if (res.success) {
        setShowModal(false);
        loadBrands();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save brand');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Deactivate this brand?')) {
      await deleteBrand(id);
      loadBrands();
    }
  };

  const filtered = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return brands.filter((b) => (b.name || '').toLowerCase().includes(q));
  }, [brands, searchQuery]);

  return (
    <div className="min-h-screen bg-app-bg p-4 md:p-8 lg:p-10 transition-colors duration-300">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
          <div>
            <h1 className="text-3xl font-black text-text-h tracking-tight flex items-center gap-3">
              <Tag className="text-q-green" size={28} /> Brands
            </h1>
            <p className="text-text-m font-medium mt-1">
              Manage showroom brands &amp; logos.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => navigate('/models')}
              className="bg-card-bg border-2 border-v-border text-text-h hover:border-q-green hover:text-q-green px-5 py-3.5 rounded-2xl font-black text-xs tracking-widest uppercase flex items-center gap-2 transition-all active:scale-95"
            >
              <Car size={17} /> View Models
            </button>
            <button
              onClick={openAdd}
              className="bg-q-green hover:bg-q-green-dark text-white px-6 py-3.5 rounded-2xl font-black text-xs tracking-widest uppercase shadow-lg shadow-q-green/20 flex items-center gap-2 transition-all active:scale-95"
            >
              <Plus size={18} /> Add Brand
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="relative mb-8">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-text-m" size={18} />
          <input
            type="text"
            placeholder="Search brand name (e.g. Mahindra, Tata, Samsung)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-12 pr-4 py-4 bg-card-bg border-2 border-v-border rounded-2xl outline-none focus:border-q-green text-text-h font-medium shadow-sm"
          />
        </div>

        {/* Brands Grid */}
        {loading ? (
          <div className="py-20 text-center">
            <Loader2 className="animate-spin text-q-green mx-auto mb-3" size={36} />
            <p className="text-[10px] font-black text-text-m uppercase tracking-widest">
              Loading Brands...
            </p>
          </div>
        ) : filtered.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
            {filtered.map((b) => {
              const modelCount = (b.models || []).length;
              return (
                <div
                  key={b.id}
                  className="bg-card-bg rounded-[2rem] p-6 border border-v-border shadow-sm hover:shadow-md transition-all group flex flex-col justify-between"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-16 h-16 rounded-2xl bg-app-bg border border-v-border flex items-center justify-center overflow-hidden shrink-0">
                        {b.logo_url ? (
                          <img
                            src={`${baseUrl}/${b.logo_url.replace(/\\/g, '/')}`}
                            alt={b.name}
                            className="w-full h-full object-contain p-1.5"
                          />
                        ) : (
                          <Tag size={24} className="text-q-green" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-lg font-black text-text-h uppercase tracking-tight truncate">
                          {b.name}
                        </h3>
                        <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-q-green/10 text-q-green text-[10px] font-black uppercase">
                          {modelCount} {modelCount === 1 ? 'Model' : 'Models'}
                        </span>
                      </div>
                    </div>

                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                      <button
                        onClick={() => openEdit(b)}
                        className="p-2 rounded-xl bg-app-bg text-blue-500 hover:bg-blue-500/10"
                        title="Edit Brand"
                      >
                        <Edit2 size={15} />
                      </button>
                      <button
                        onClick={() => handleDelete(b.id)}
                        className="p-2 rounded-xl bg-app-bg text-red-500 hover:bg-red-500/10"
                        title="Delete Brand"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  <button
                    onClick={() => navigate('/models', { state: { brandId: String(b.id) } })}
                    className="mt-5 pt-3 border-t border-v-border flex items-center justify-between text-xs font-black text-text-m hover:text-q-green transition-colors uppercase tracking-wider"
                  >
                    <span>Manage {b.name} Models</span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-20 bg-card-bg rounded-[3rem] border-2 border-dashed border-v-border">
            <Tag size={56} className="mx-auto text-text-m opacity-20 mb-3" />
            <h3 className="text-xl font-bold text-text-m opacity-50 uppercase tracking-widest">
              No brands found
            </h3>
            <button
              onClick={openAdd}
              className="mt-5 text-q-green font-black text-xs uppercase tracking-widest hover:underline"
            >
              + Create First Brand
            </button>
          </div>
        )}
      </div>

      {/* ADD / EDIT BRAND MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card-bg w-full max-w-md rounded-[2rem] border border-v-border shadow-2xl p-6 md:p-8 animate-in zoom-in-95 duration-150">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-black text-text-h uppercase tracking-tight">
                {editingBrand ? 'Edit Brand' : 'Add New Brand'}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="p-2 rounded-full bg-app-bg text-text-m hover:text-text-h"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-5">
              {logoPreview && (
                <div className="w-24 h-24 mx-auto rounded-2xl bg-app-bg border border-v-border overflow-hidden flex items-center justify-center">
                  <img src={logoPreview} alt="Logo" className="w-full h-full object-contain p-2" />
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-2">
                  Brand Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mahindra / Tata / Toyota"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  className="w-full px-4 py-3.5 bg-app-bg border-2 border-v-border rounded-2xl outline-none focus:border-q-green text-text-h font-bold text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-2">
                  Brand Logo (Optional)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoChange}
                  className="w-full p-3 bg-app-bg border border-v-border rounded-2xl text-xs text-text-m file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-black file:bg-q-green/10 file:text-q-green"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-q-green hover:bg-q-green-dark text-white font-black py-4 rounded-2xl shadow-lg uppercase tracking-widest text-xs flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50"
              >
                {submitting ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                {editingBrand ? 'UPDATE BRAND' : 'SAVE BRAND'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default BrandsPage;