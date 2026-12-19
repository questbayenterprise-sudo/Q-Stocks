import React, { useEffect, useState, useMemo } from 'react';
import {
  AlertTriangle, Edit3, Plus, Loader2, Trash2, Search,
  X, CheckCircle2, Package, AlertCircle, Barcode
} from 'lucide-react';
import { getStocks, updateStock, deleteStock } from '../../api/inventoryApi';
import { fetchShops } from '../../api/shopApi';
import { getProducts } from '../../api/productApi';
import { getAvailableSerials, addProductSerials } from '../../api/billingApi';
import CustomSelect from '../../components/Common/CustomSelect';

const StocksPage = () => {
  const [stocks, setStocks] = useState([]);
  const [shops, setShops] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Add/Edit & Delete Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [itemToDelete, setItemToDelete] = useState(null);

  // Serial / Chassis Manager Modal
  const [serialModal, setSerialModal] = useState({
    open: false,
    item: null,
    list: [],
    loading: false,
    inputText: '',
    saving: false,
    message: '',
  });

  const [formData, setFormData] = useState({
    shop_id: '',
    product_id: '',
    quantity: '',
    min_level: '5',
  });

  const loadInitialData = async () => {
    setLoading(true);
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const role = user.UserType || user.userType_id || 'admin';

    const [sRes, shopRes, pRes] = await Promise.allSettled([
      getStocks(),
      fetchShops(user.id, role),
      getProducts(),
    ]);

    if (sRes.status === 'fulfilled') setStocks(Array.isArray(sRes.value) ? sRes.value : []);
    if (shopRes.status === 'fulfilled') setShops(Array.isArray(shopRes.value) ? shopRes.value : []);
    if (pRes.status === 'fulfilled') setProducts(Array.isArray(pRes.value) ? pRes.value : []);

    setLoading(false);
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  // Map product_id -> product metadata (to detect track_serial)
  const productMap = useMemo(() => {
    const map = {};
    products.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [products]);

  const shopOptions = shops.map((s) => ({
    value: String(s.id),
    label: s.name,
    subLabel: s.location,
    tag: s.invoice_prefix || 'BR',
  }));

  const productOptions = products
    .filter((p) => (p.item_type || 'GOODS') === 'GOODS')
    .map((p) => ({
      value: String(p.id),
      label: p.name,
      subLabel: p.hsn_code ? `HSN: ${p.hsn_code}` : '',
      tag: p.track_serial ? 'S/N' : p.uom || 'PCS',
    }));

  // --- DELETE LOGIC ---
  const openDeleteModal = (e, item) => {
    e.stopPropagation();
    setItemToDelete(item);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    setSubmitting(true);
    try {
      await deleteStock(itemToDelete.shop_id, itemToDelete.product_id);
      setIsDeleteModalOpen(false);
      loadInitialData();
    } catch {
      alert('Failed to delete stock record');
    } finally {
      setSubmitting(false);
    }
  };

  // --- ADD / EDIT STOCK MODAL ---
  const openModal = (item = null) => {
    if (item) {
      setEditingItem(item);
      setFormData({
        shop_id: String(item.shop_id),
        product_id: String(item.product_id),
        quantity: item.current_qty,
        min_level: item.min_stock_lvl,
      });
    } else {
      setEditingItem(null);
      setFormData({
        shop_id: shops[0]?.id ? String(shops[0].id) : '',
        product_id: '',
        quantity: '',
        min_level: '5',
      });
    }
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.shop_id || !formData.product_id) {
      return alert('Please select Branch and Product');
    }
    setSubmitting(true);
    try {
      await updateStock({
        shop_id: parseInt(formData.shop_id, 10),
        product_id: parseInt(formData.product_id, 10),
        quantity: parseFloat(formData.quantity || 0),
        min_level: parseFloat(formData.min_level || 0),
      });
      setIsModalOpen(false);
      loadInitialData();
    } catch {
      alert('Failed to update stock');
    } finally {
      setSubmitting(false);
    }
  };

  // --- SERIAL / CHASSIS / IMEI MANAGER ---
  const openSerialManager = async (item) => {
    setSerialModal({
      open: true,
      item,
      list: [],
      loading: true,
      inputText: '',
      saving: false,
      message: '',
    });
    try {
      const list = await getAvailableSerials(item.shop_id, item.product_id);
      setSerialModal((prev) => ({
        ...prev,
        list: Array.isArray(list) ? list : [],
        loading: false,
      }));
    } catch {
      setSerialModal((prev) => ({ ...prev, loading: false }));
    }
  };

  const handleSaveSerials = async (e) => {
    e.preventDefault();
    if (!serialModal.item) return;

    // Split by newline or comma so barcode scanners or bulk paste both work
    const parsed = serialModal.inputText
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (parsed.length === 0) {
      setSerialModal((prev) => ({ ...prev, message: 'Enter at least one Serial / Chassis No' }));
      return;
    }

    setSerialModal((prev) => ({ ...prev, saving: true, message: '' }));
    try {
      const res = await addProductSerials(
        serialModal.item.shop_id,
        serialModal.item.product_id,
        parsed
      );
      const updatedList = await getAvailableSerials(
        serialModal.item.shop_id,
        serialModal.item.product_id
      );

      setSerialModal((prev) => ({
        ...prev,
        list: Array.isArray(updatedList) ? updatedList : [],
        inputText: '',
        saving: false,
        message: `Added ${res.added ?? parsed.length} serial(s) successfully!`,
      }));
    } catch (err) {
      setSerialModal((prev) => ({
        ...prev,
        saving: false,
        message: err.response?.data?.message || 'Failed to add serial numbers',
      }));
    }
  };

  const filteredStocks = stocks.filter(
    (s) =>
      (s.product_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.shop_name || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-app-bg p-4 md:p-8 lg:p-10 transition-colors duration-300 relative">
      {/* --- DELETE CONFIRMATION MODAL --- */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/75 backdrop-blur-sm">
          <div className="bg-card-bg w-full max-w-sm rounded-[2rem] p-8 shadow-2xl border border-v-border text-center">
            <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-5">
              <AlertCircle className="text-red-500 w-8 h-8" />
            </div>
            <h3 className="text-xl font-black text-text-h uppercase">Remove Stock?</h3>
            <p className="text-text-m text-sm mt-2">
              Remove <b className="text-text-h">{itemToDelete?.product_name}</b> from{' '}
              <b className="text-text-h">{itemToDelete?.shop_name}</b> inventory.
            </p>
            <div className="grid grid-cols-2 gap-3 mt-7">
              <button
                onClick={() => setIsDeleteModalOpen(false)}
                className="py-3.5 bg-app-bg border border-v-border rounded-2xl font-black text-text-m text-xs uppercase"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                disabled={submitting}
                className="py-3.5 bg-red-500 text-white rounded-2xl font-black text-xs uppercase flex items-center justify-center"
              >
                {submitting ? <Loader2 className="animate-spin w-4 h-4" /> : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- SERIAL / CHASSIS / IMEI MANAGER MODAL --- */}
      {serialModal.open && serialModal.item && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm overflow-y-auto">
          <div className="bg-card-bg w-full max-w-xl rounded-[2rem] p-6 md:p-8 shadow-2xl border border-v-border my-8">
            <div className="flex justify-between items-start gap-3 mb-5">
              <div>
                <h2 className="text-lg font-black text-text-h uppercase flex items-center gap-2">
                  <Barcode size={20} className="text-q-green" /> Serial / Chassis / IMEI
                </h2>
                <p className="text-xs font-bold text-text-m mt-0.5">
                  {serialModal.item.product_name} • {serialModal.item.shop_name}
                </p>
              </div>
              <button
                onClick={() => setSerialModal((prev) => ({ ...prev, open: false }))}
                className="p-2 bg-app-bg rounded-full text-text-m hover:text-text-h"
              >
                <X size={18} />
              </button>
            </div>

            {/* Add New Serials Form */}
            <form onSubmit={handleSaveSerials} className="space-y-3 mb-6">
              <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-1 block">
                Add Serial / Chassis / VIN Numbers (One per line or comma separated)
              </label>
              <textarea
                rows={3}
                value={serialModal.inputText}
                onChange={(e) => setSerialModal((prev) => ({ ...prev, inputText: e.target.value, message: '' }))}
                placeholder={'MA1THAR202600001\nMA1THAR202600002'}
                className="w-full p-3.5 bg-app-bg border-2 border-v-border rounded-2xl text-sm font-mono font-bold text-text-h outline-none focus:border-q-green resize-none"
              />

              {serialModal.message && (
                <p className="text-xs font-bold text-q-green bg-q-green/10 px-3 py-2 rounded-xl">
                  {serialModal.message}
                </p>
              )}

              <div className="flex items-center justify-between gap-3">
                <p className="text-[10px] font-bold text-text-m">
                  Tip: Keep branch <b>Stock Qty</b> matched with serial count.
                </p>
                <button
                  type="submit"
                  disabled={serialModal.saving}
                  className="bg-q-green hover:bg-q-green-dark text-white px-5 py-2.5 rounded-xl font-black text-xs uppercase flex items-center gap-1.5 shadow-md disabled:opacity-50"
                >
                  {serialModal.saving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                  Add Serials
                </button>
              </div>
            </form>

            {/* In-Stock Serial List */}
            <div className="border-t border-v-border pt-4">
              <p className="text-[10px] font-black text-text-m uppercase tracking-widest mb-3">
                In-Stock Serials ({serialModal.list.length})
              </p>

              {serialModal.loading ? (
                <div className="py-8 text-center">
                  <Loader2 className="animate-spin text-q-green mx-auto" />
                </div>
              ) : serialModal.list.length === 0 ? (
                <div className="py-8 text-center bg-app-bg rounded-2xl border border-dashed border-v-border text-xs font-bold text-text-m">
                  No serial numbers added yet for this branch.
                </div>
              ) : (
                <div className="max-h-56 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 custom-scrollbar">
                  {serialModal.list.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between px-3.5 py-2.5 bg-app-bg border border-v-border rounded-xl"
                    >
                      <span className="text-xs font-mono font-black text-text-h truncate">
                        {s.serial_no}
                      </span>
                      <span className="text-[9px] font-black text-q-green bg-q-green/10 px-2 py-0.5 rounded uppercase shrink-0 ml-2">
                        IN STOCK
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
          <div>
            <h1 className="text-3xl font-black text-text-h tracking-tight">Stock Master</h1>
            <p className="text-text-m font-medium mt-1">
              Manage branch quantities &amp; Serial / Chassis / IMEI numbers.
            </p>
          </div>
          <button
            onClick={() => openModal()}
            className="bg-q-green hover:bg-q-green-dark text-white px-7 py-3.5 rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-q-green/20 transition-all flex items-center gap-2 active:scale-95"
          >
            <Plus size={18} /> Add Stock Record
          </button>
        </div>

        {/* Search */}
        <div className="relative mb-8 max-w-md">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-text-m" size={18} />
          <input
            type="text"
            placeholder="Search products or branches..."
            className="w-full pl-12 pr-4 py-3.5 bg-card-bg border-2 border-v-border rounded-2xl outline-none focus:border-q-green text-text-h font-medium"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {loading ? (
          <div className="py-20 text-center">
            <Loader2 className="animate-spin text-q-green mx-auto" size={36} />
          </div>
        ) : filteredStocks.length === 0 ? (
          <div className="text-center py-20 bg-card-bg rounded-[3rem] border-2 border-dashed border-v-border">
            <Package size={48} className="mx-auto text-text-m opacity-20 mb-3" />
            <p className="text-sm font-black text-text-m uppercase tracking-widest">No stock records found</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {filteredStocks.map((item) => {
              const isLow = item.current_qty <= item.min_stock_lvl;
              const isSerialized = Boolean(productMap[item.product_id]?.track_serial);

              return (
                <div
                  key={item.id}
                  className="bg-card-bg p-5 rounded-[2rem] border border-v-border shadow-sm flex items-center gap-4 hover:shadow-md transition-all"
                >
                  <div
                    className={`p-4 rounded-2xl shrink-0 ${
                      isLow ? 'bg-red-500/10 text-red-500' : 'bg-q-green/10 text-q-green'
                    }`}
                  >
                    <Package size={24} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-black text-text-h leading-tight uppercase truncate">
                        {item.product_name}
                      </h3>
                      {isSerialized && (
                        <span className="text-[9px] font-black px-2 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400">
                          S/N
                        </span>
                      )}
                    </div>
                    <p className="text-text-m text-[10px] font-black uppercase tracking-widest mt-0.5 truncate">
                      {item.shop_name}
                    </p>
                    <div className="flex items-center gap-3 mt-2.5">
                      <p className={`font-black text-xl ${isLow ? 'text-red-500' : 'text-text-h'}`}>
                        {item.current_qty} <span className="text-xs font-bold text-text-m">{item.uom}</span>
                      </p>
                      {isLow && <AlertTriangle size={16} className="text-red-500 animate-pulse" />}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center gap-2 shrink-0">
                    {isSerialized && (
                      <button
                        onClick={() => openSerialManager(item)}
                        className="px-3.5 py-2.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500 hover:text-white rounded-xl font-black text-[10px] uppercase flex items-center gap-1.5 transition-all"
                        title="Add / View Serial or Chassis Numbers"
                      >
                        <Barcode size={14} /> S/N
                      </button>
                    )}
                    <button
                      onClick={() => openModal(item)}
                      className="p-2.5 bg-app-bg rounded-xl text-blue-500 hover:bg-blue-500/10 transition-colors"
                      title="Edit Quantity"
                    >
                      <Edit3 size={16} />
                    </button>
                    <button
                      onClick={(e) => openDeleteModal(e, item)}
                      className="p-2.5 bg-app-bg rounded-xl text-red-500 hover:bg-red-500 hover:text-white transition-all"
                      title="Delete Stock"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* --- ADD / EDIT STOCK MODAL --- */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-card-bg w-full max-w-md rounded-[2rem] p-7 shadow-2xl border border-v-border">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-black text-text-h uppercase">
                {editingItem ? 'Edit Stock' : 'Add Stock Record'}
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 bg-app-bg rounded-full text-text-m"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-5">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-1">
                  Select Branch
                </label>
                {editingItem ? (
                  <div className="p-3.5 bg-app-bg rounded-2xl border border-v-border text-sm font-bold text-text-m">
                    {editingItem.shop_name}
                  </div>
                ) : (
                  <CustomSelect
                    value={formData.shop_id}
                    onChange={(v) => setFormData({ ...formData, shop_id: v })}
                    placeholder="Choose Branch"
                    options={shopOptions}
                  />
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-1">
                  Product
                </label>
                {editingItem ? (
                  <div className="p-3.5 bg-app-bg rounded-2xl border border-v-border text-sm font-bold text-text-m">
                    {editingItem.product_name}
                  </div>
                ) : (
                  <CustomSelect
                    searchable
                    value={formData.product_id}
                    onChange={(v) => setFormData({ ...formData, product_id: v })}
                    placeholder="Choose Product"
                    options={productOptions}
                  />
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-1">
                    Current Qty
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                    className="w-full p-3.5 bg-app-bg border-2 border-v-border rounded-2xl outline-none focus:border-q-green text-text-h font-black text-center"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-1">
                    Alert At
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={formData.min_level}
                    onChange={(e) => setFormData({ ...formData, min_level: e.target.value })}
                    className="w-full p-3.5 bg-app-bg border-2 border-v-border rounded-2xl outline-none focus:border-q-green text-text-h font-black text-center"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-q-green hover:bg-q-green-dark text-white font-black py-4 rounded-2xl shadow-xl shadow-q-green/20 flex items-center justify-center gap-2 uppercase text-xs tracking-widest active:scale-95 disabled:opacity-50"
              >
                {submitting ? <Loader2 className="animate-spin" size={18} /> : <><CheckCircle2 size={18} /> Save Stock</>}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default StocksPage;