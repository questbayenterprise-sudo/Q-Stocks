import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Car, Plus, Search, Loader2, X, Edit2, Trash2,
  CheckCircle2, Tag
} from 'lucide-react';
import { getBrands, getModels, saveModel, deleteModel } from '../../api/brandApi';
import CustomSelect from '../../components/Common/CustomSelect';

const ModelsPage = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const [brands, setBrands] = useState([]);
  const [models, setModels] = useState([]);
  const [loading, setLoading] = useState(true);

  const [brandFilter, setBrandFilter] = useState(location.state?.brandId || '');
  const [searchQuery, setSearchQuery] = useState('');

  // Add / Edit Modal
  const [showModal, setShowModal] = useState(false);
  const [editingModel, setEditingModel] = useState(null);
  const [selectedBrandId, setSelectedBrandId] = useState('');
  const [modelName, setModelName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    const [bRes, mRes] = await Promise.allSettled([getBrands(), getModels()]);
    if (bRes.status === 'fulfilled') setBrands(Array.isArray(bRes.value) ? bRes.value : []);
    if (mRes.status === 'fulfilled') setModels(Array.isArray(mRes.value) ? mRes.value : []);
    setLoading(false);
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (location.state?.brandId) {
      setBrandFilter(String(location.state.brandId));
    }
  }, [location.state?.brandId]);

  const openAdd = () => {
    setEditingModel(null);
    setSelectedBrandId(brandFilter || (brands[0]?.id ? String(brands[0].id) : ''));
    setModelName('');
    setShowModal(true);
  };

  const openEdit = (m) => {
    setEditingModel(m);
    setSelectedBrandId(String(m.brand_id));
    setModelName(m.name);
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!selectedBrandId || !modelName.trim()) {
      return alert('Please select a Brand and enter Model name');
    }

    setSubmitting(true);
    try {
      const res = await saveModel({
        id: editingModel ? Number(editingModel.id) : 0,
        brand_id: Number(selectedBrandId),
        name: modelName.trim(),
      });
      if (res.success) {
        setShowModal(false);
        loadAll();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save model');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Delete this model?')) {
      await deleteModel(id);
      loadAll();
    }
  };

  const filtered = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return models.filter((m) => {
      const matchesBrand = !brandFilter || String(m.brand_id) === String(brandFilter);
      const matchesSearch =
        (m.name || '').toLowerCase().includes(q) ||
        (m.brand_name || '').toLowerCase().includes(q);
      return matchesBrand && matchesSearch;
    });
  }, [models, brandFilter, searchQuery]);

  const brandFilterOptions = [
    { value: '', label: 'All Brands', tag: `${models.length}` },
    ...brands.map((b) => ({
      value: String(b.id),
      label: b.name,
      tag: `${(b.models || []).length}`,
    })),
  ];

  const brandSelectOptions = brands.map((b) => ({
    value: String(b.id),
    label: b.name,
  }));

  return (
    <div className="min-h-screen bg-app-bg p-4 md:p-8 lg:p-10 transition-colors duration-300">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
          <div>
            <h1 className="text-3xl font-black text-text-h tracking-tight flex items-center gap-3">
              <Car className="text-q-green" size={28} /> Models
            </h1>
            <p className="text-text-m font-medium mt-1">
              Manage product &amp; vehicle models mapped under each brand.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => navigate('/brands')}
              className="bg-card-bg border-2 border-v-border text-text-h hover:border-q-green hover:text-q-green px-5 py-3.5 rounded-2xl font-black text-xs tracking-widest uppercase flex items-center gap-2 transition-all active:scale-95"
            >
              <Tag size={17} /> Manage Brands
            </button>
            <button
              onClick={openAdd}
              disabled={brands.length === 0}
              className="bg-q-green hover:bg-q-green-dark text-white px-6 py-3.5 rounded-2xl font-black text-xs tracking-widest uppercase shadow-lg shadow-q-green/20 flex items-center gap-2 transition-all active:scale-95 disabled:opacity-40"
            >
              <Plus size={18} /> Add Model
            </button>
          </div>
        </div>

        {/* Search + Brand Filter */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 mb-8">
          <div className="md:col-span-8 relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-text-m" size={18} />
            <input
              type="text"
              placeholder="Search model or brand (e.g. Thar, Scorpio)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-3.5 bg-card-bg border-2 border-v-border rounded-2xl outline-none focus:border-q-green text-text-h font-medium shadow-sm"
            />
          </div>

          <div className="md:col-span-4">
            <CustomSelect
              searchable
              value={brandFilter}
              onChange={(v) => setBrandFilter(v)}
              placeholder="All Brands"
              options={brandFilterOptions}
            />
          </div>
        </div>

        {/* Models Grid */}
        {loading ? (
          <div className="py-20 text-center">
            <Loader2 className="animate-spin text-q-green mx-auto mb-3" size={36} />
            <p className="text-[10px] font-black text-text-m uppercase tracking-widest">
              Loading Models...
            </p>
          </div>
        ) : filtered.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
            {filtered.map((m) => (
              <div
                key={m.id}
                className="bg-card-bg rounded-[2rem] p-5 border border-v-border shadow-sm hover:shadow-md transition-all group flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-q-green/10 text-q-green flex items-center justify-center shrink-0">
                    <Car size={22} />
                  </div>
                  <div className="min-w-0">
                    <span className="inline-block px-2 py-0.5 rounded-md bg-app-bg border border-v-border text-[9px] font-black uppercase text-text-m">
                      {m.brand_name}
                    </span>
                    <h3 className="text-lg font-black text-text-h uppercase tracking-tight truncate mt-1">
                      {m.name}
                    </h3>
                  </div>
                </div>

                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                  <button
                    onClick={() => openEdit(m)}
                    className="p-2 rounded-xl bg-app-bg text-blue-500 hover:bg-blue-500/10"
                    title="Edit Model"
                  >
                    <Edit2 size={15} />
                  </button>
                  <button
                    onClick={() => handleDelete(m.id)}
                    className="p-2 rounded-xl bg-app-bg text-red-500 hover:bg-red-500/10"
                    title="Delete Model"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-20 bg-card-bg rounded-[3rem] border-2 border-dashed border-v-border">
            <Car size={56} className="mx-auto text-text-m opacity-20 mb-3" />
            <h3 className="text-xl font-bold text-text-m opacity-50 uppercase tracking-widest">
              {brands.length === 0 ? 'Add a Brand First' : 'No models found'}
            </h3>
            <button
              onClick={brands.length === 0 ? () => navigate('/brands') : openAdd}
              className="mt-5 text-q-green font-black text-xs uppercase tracking-widest hover:underline"
            >
              {brands.length === 0 ? '+ Go to Brands' : '+ Add First Model'}
            </button>
          </div>
        )}
      </div>

      {/* ADD / EDIT MODEL MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card-bg w-full max-w-md rounded-[2rem] border border-v-border shadow-2xl p-6 md:p-8 animate-in zoom-in-95 duration-150">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-black text-text-h uppercase tracking-tight">
                {editingModel ? 'Edit Model' : 'Add New Model'}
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
                  Select Brand *
                </label>
                <CustomSelect
                  searchable
                  value={selectedBrandId}
                  onChange={(v) => setSelectedBrandId(v)}
                  placeholder="Select Brand"
                  options={brandSelectOptions}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-2">
                  Model Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Thar / Scorpio-N / XUV700"
                  value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  className="w-full px-4 py-3.5 bg-app-bg border-2 border-v-border rounded-2xl outline-none focus:border-q-green text-text-h font-bold text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-q-green hover:bg-q-green-dark text-white font-black py-4 rounded-2xl shadow-lg uppercase tracking-widest text-xs flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50"
              >
                {submitting ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                {editingModel ? 'UPDATE MODEL' : 'SAVE MODEL'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ModelsPage;