import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus, Search, ShoppingBag, Loader2, Edit2, Trash2,
  PackageSearch, Barcode
} from 'lucide-react';
import { getProducts, deleteProduct } from '../../api/productApi';

const ProductListPage = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await getProducts();
      const goodsOnly = (Array.isArray(data) ? data : []).filter(
        (p) => (p.item_type || 'GOODS') === 'GOODS'
      );
      setProducts(goodsOnly);
    } catch (err) {
      console.error('Failed to load products:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleDelete = async (id) => {
    if (window.confirm('Remove this product from catalog?')) {
      await deleteProduct(id);
      loadData();
    }
  };

  const filtered = products.filter((p) =>
    (p.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (p.hsn_code || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-app-bg p-4 md:p-8 lg:p-10 transition-colors duration-300">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
          <div>
            <h1 className="text-3xl font-black text-text-h tracking-tight leading-tight">
              Products
            </h1>
            <p className="text-text-m font-medium mt-1">
              Manage showroom products, spare parts &amp; accessories (HSN &amp; GST 2.0).
            </p>
          </div>

          <button
            onClick={() => navigate('/products/add', { state: { defaultType: 'GOODS' } })}
            className="flex items-center gap-2 bg-q-green hover:bg-q-green-dark text-white px-7 py-3.5 rounded-2xl font-black shadow-lg shadow-q-green/20 transition-all active:scale-95"
          >
            <Plus size={20} />
            <span>ADD PRODUCT</span>
          </button>
        </div>

        <div className="relative mb-8">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-text-m" size={18} />
          <input
            type="text"
            placeholder="Search by product name or HSN code..."
            className="w-full pl-12 pr-4 py-4 bg-card-bg border-2 border-v-border rounded-2xl outline-none focus:border-q-green text-text-h font-medium shadow-sm"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="animate-spin text-q-green w-10 h-10 mb-4" />
            <p className="text-text-m font-bold uppercase tracking-widest text-[10px]">Syncing Products...</p>
          </div>
        ) : filtered.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
            {filtered.map((p) => (
              <div
                key={p.id}
                className="bg-card-bg rounded-[2rem] p-5 border border-v-border shadow-sm hover:shadow-md transition-all group relative overflow-hidden"
              >
                <div className="w-full h-44 bg-app-bg rounded-2xl flex items-center justify-center mb-4 overflow-hidden border border-v-border">
                  {p.image_url ? (
                    <img
                      src={`${import.meta.env.VITE_API_BASE_URL}/${p.image_url.replace(/\\/g, '/')}`}
                      className="w-full h-full object-contain p-2 group-hover:scale-105 transition-transform duration-500"
                      alt={p.name}
                    />
                  ) : (
                    <ShoppingBag size={44} className="text-text-m opacity-20" />
                  )}
                </div>

                <div className="flex items-center gap-1.5 flex-wrap mb-2">
                  <span className="text-[9px] font-black px-2 py-0.5 rounded bg-app-bg border border-v-border text-text-m">
                    HSN: {p.hsn_code || '—'}
                  </span>
                  <span className="text-[9px] font-black px-2 py-0.5 rounded bg-q-green/10 text-q-green">
                    GST {p.gst_rate ?? 0}%
                  </span>
                  {p.track_serial && (
                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 flex items-center gap-0.5">
                      <Barcode size={10} /> S/N
                    </span>
                  )}
                </div>

                <h3 className="font-black text-text-h text-lg uppercase tracking-tight leading-tight truncate">
                  {p.name}
                </h3>
                {p.warranty_months > 0 && (
                  <p className="text-[11px] font-bold text-text-m mt-0.5">
                    Warranty: {p.warranty_months} Months
                  </p>
                )}

                <div className="mt-3 pt-3 border-t border-v-border/70 flex items-baseline gap-1">
                  <span className="text-q-green font-black text-2xl tracking-tighter">
                    ₹{Number(p.base_price || 0).toLocaleString('en-IN')}
                  </span>
                  <span className="text-[10px] text-text-m font-bold uppercase tracking-widest">
                    / {p.uom}
                  </span>
                </div>

                <div className="absolute top-4 right-4 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-all duration-300">
                  <button
                    onClick={() => navigate(`/products/edit/${p.id}`, { state: { product: p } })}
                    className="p-2.5 bg-card-bg shadow-xl border border-v-border rounded-xl text-blue-500 hover:bg-blue-500/10"
                    title="Edit Product"
                  >
                    <Edit2 size={15} />
                  </button>
                  <button
                    onClick={() => handleDelete(p.id)}
                    className="p-2.5 bg-card-bg shadow-xl border border-v-border rounded-xl text-red-500 hover:bg-red-500/10"
                    title="Delete Product"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-20 bg-card-bg rounded-[3rem] border-2 border-dashed border-v-border">
            <PackageSearch size={64} className="mx-auto text-text-m opacity-20 mb-4" />
            <h3 className="text-xl font-bold text-text-m opacity-50 uppercase tracking-widest">No products found</h3>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductListPage;