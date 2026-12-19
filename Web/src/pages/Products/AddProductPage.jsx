import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  ArrowLeft, Camera, ShoppingBag, IndianRupee, Loader2,
  CheckCircle2, Barcode, ShieldAlert, Sparkles
} from 'lucide-react';
import { saveProduct } from '../../api/productApi';
import CustomSelect from '../../components/Common/CustomSelect';

const AddProductPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const existingProduct = location.state?.product;

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);

  const [formData, setFormData] = useState({
    id: existingProduct?.id || '0',
    item_type: 'GOODS',
    name: existingProduct?.name || '',
    uom: existingProduct?.uom || 'PCS',
    base_price: existingProduct?.base_price || '',
    purchase_price: existingProduct?.purchase_price || '',
    hsn_code: existingProduct?.hsn_code || '',
    sac_code: '',
    gst_rate: String(existingProduct?.gst_rate ?? '18'),
    is_tax_inclusive: existingProduct?.is_tax_inclusive ?? true,
    track_serial: existingProduct?.track_serial ?? false,
    requires_installation: existingProduct?.requires_installation ?? false,
    warranty_months: existingProduct?.warranty_months || '12',
    model_no: existingProduct?.model_no || '',
    barcode: existingProduct?.barcode || '',
  });

  useEffect(() => {
    if (existingProduct?.image_url) {
      const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
      setImagePreview(`${baseUrl}/${existingProduct.image_url.replace(/\\/g, '/')}`);
    }
  }, [existingProduct]);

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.base_price) {
      return alert('Product Name and Selling Price are required');
    }

    setLoading(true);
    const data = new FormData();
    Object.entries(formData).forEach(([k, v]) => data.append(k, String(v)));

    if (imageFile) {
      data.append('image', imageFile);
    } else if (existingProduct?.image_url) {
      data.append('existing_image', existingProduct.image_url);
    }

    try {
      const result = await saveProduct(data);
      if (result.success) {
        setSuccess(true);
        setTimeout(() => navigate('/products'), 1000);
      }
    } catch (err) {
      alert('Error saving product details.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-app-bg pb-20 transition-colors duration-300">
      {/* Sticky Top Header */}
      <div className="bg-card-bg border-b border-v-border sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate(-1)}
              className="p-2 bg-app-bg text-text-m hover:text-q-green rounded-full transition-all"
            >
              <ArrowLeft size={20} />
            </button>
            <div>
              <h1 className="text-xl font-black text-text-h uppercase tracking-tight">
                {existingProduct ? 'Edit Product' : 'Add New Product'}
              </h1>
              <p className="text-[10px] font-bold text-text-m uppercase tracking-widest">
                Physical Inventory &amp; Showroom Goods
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-6 md:p-8">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Photo Upload Area */}
          <div className="relative group w-52 h-52 mx-auto bg-card-bg rounded-[2.5rem] border-2 border-dashed border-v-border overflow-hidden flex items-center justify-center hover:border-q-green shadow-sm transition-all">
            {imagePreview ? (
              <img src={imagePreview} alt="Preview" className="w-full h-full object-contain p-2" />
            ) : (
              <div className="text-center p-4">
                <Camera className="text-text-m mx-auto mb-2 opacity-30" size={36} />
                <p className="text-text-m text-[10px] font-black uppercase tracking-wider">
                  Upload Product Photo
                </p>
                <p className="text-text-m/50 text-[9px] mt-0.5 font-bold">PNG, JPG up to 5MB</p>
              </div>
            )}
            <input
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              className="absolute inset-0 opacity-0 cursor-pointer"
            />
          </div>

          {/* Details Card */}
          <div className="bg-card-bg rounded-[2.5rem] p-6 md:p-8 shadow-xl border border-v-border space-y-6">
            {/* Product Name */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-2">
                Product Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Mahindra Thar LX / Front Bumper Guard / Alloy Wheel Set"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-4 py-4 bg-app-bg border-2 border-v-border rounded-2xl outline-none focus:border-q-green text-text-h font-bold text-base transition-all"
              />
            </div>

            {/* HSN + GST 2.0 Rate + Unit (UOM) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-2">
                  HSN Code
                </label>
                <input
                  type="text"
                  placeholder="e.g. 8703 / 8708"
                  value={formData.hsn_code}
                  onChange={(e) => setFormData({ ...formData, hsn_code: e.target.value })}
                  className="w-full px-4 py-3.5 bg-app-bg border-2 border-v-border rounded-2xl outline-none focus:border-q-green text-text-h font-bold text-sm transition-all"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-2">
                  GST 2.0 Rate
                </label>
                <CustomSelect
                  value={formData.gst_rate}
                  onChange={(v) => setFormData({ ...formData, gst_rate: v })}
                  options={[
                    { value: '0', label: '0% Exempt', tag: '0%' },
                    { value: '5', label: '5% GST', tag: '5%' },
                    { value: '18', label: '18% GST', tag: '18%' },
                    { value: '40', label: '40% GST (Luxury)', tag: '40%' },
                  ]}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-2">
                  Unit (UOM)
                </label>
                <CustomSelect
                  value={formData.uom}
                  onChange={(v) => setFormData({ ...formData, uom: v })}
                  options={[
                    { value: 'PCS', label: 'Pieces (PCS)' },
                    { value: 'SET', label: 'Set / Unit' },
                    { value: 'KG', label: 'Kilogram (KG)' },
                    { value: 'LTR', label: 'Litre (LTR)' },
                    { value: 'BOX', label: 'Box' },
                  ]}
                />
              </div>
            </div>

            {/* Price Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-2">
                  Selling Price (₹) *
                </label>
                <div className="relative">
                  <IndianRupee className="absolute left-4 top-1/2 -translate-y-1/2 text-q-green" size={20} />
                  <input
                    type="number"
                    required
                    step="0.01"
                    placeholder="0.00"
                    value={formData.base_price}
                    onChange={(e) => setFormData({ ...formData, base_price: e.target.value })}
                    className="w-full pl-12 pr-4 py-4 bg-app-bg border-2 border-v-border rounded-2xl outline-none focus:border-q-green text-q-green font-black text-2xl transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-2">
                  Purchase / Cost Price (₹)
                </label>
                <div className="relative">
                  <IndianRupee className="absolute left-4 top-1/2 -translate-y-1/2 text-text-m" size={20} />
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00 (Optional for P&L)"
                    value={formData.purchase_price}
                    onChange={(e) => setFormData({ ...formData, purchase_price: e.target.value })}
                    className="w-full pl-12 pr-4 py-4 bg-app-bg border-2 border-v-border rounded-2xl outline-none focus:border-q-green text-text-h font-black text-2xl transition-all"
                  />
                </div>
              </div>
            </div>

            {/* MRP Tax Inclusive Toggle */}
            <label className="flex items-center justify-between p-4 bg-app-bg rounded-2xl border border-v-border cursor-pointer hover:border-q-green/50 transition-all">
              <div>
                <p className="text-xs font-black text-text-h uppercase tracking-wide">
                  Price Includes GST (Tax-Inclusive MRP)
                </p>
                <p className="text-[10px] text-text-m mt-0.5">
                  Uncheck if GST should be calculated and added extra on top of the selling price
                </p>
              </div>
              <input
                type="checkbox"
                checked={formData.is_tax_inclusive}
                onChange={(e) => setFormData({ ...formData, is_tax_inclusive: e.target.checked })}
                className="w-5 h-5 accent-q-green cursor-pointer"
              />
            </label>

            {/* Variant, Barcode & Warranty */}
            <div className="pt-4 border-t border-v-border space-y-4">
              <p className="text-[10px] font-black text-q-green uppercase tracking-[0.2em]">
                Product Identifiers &amp; Warranty
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-text-m uppercase ml-2">
                    Model / Variant
                  </label>
                  <input
                    type="text"
                    value={formData.model_no}
                    onChange={(e) => setFormData({ ...formData, model_no: e.target.value })}
                    placeholder="e.g. 4x4 Petrol AT"
                    className="w-full px-4 py-3.5 bg-app-bg border border-v-border rounded-2xl text-xs font-bold text-text-h outline-none focus:border-q-green transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-text-m uppercase ml-2">
                    Barcode / SKU
                  </label>
                  <div className="relative">
                    <Barcode size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-m" />
                    <input
                      type="text"
                      value={formData.barcode}
                      onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                      placeholder="Scan or type barcode"
                      className="w-full pl-9 pr-3 py-3.5 bg-app-bg border border-v-border rounded-2xl text-xs font-bold text-text-h outline-none focus:border-q-green transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-text-m uppercase ml-2">
                    Warranty (Months)
                  </label>
                  <input
                    type="number"
                    value={formData.warranty_months}
                    onChange={(e) => setFormData({ ...formData, warranty_months: e.target.value })}
                    className="w-full px-4 py-3.5 bg-app-bg border border-v-border rounded-2xl text-xs font-black text-text-h text-center outline-none focus:border-q-green transition-all"
                  />
                </div>
              </div>

              {/* Special Toggles for Showrooms */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <label className="flex items-center justify-between p-4 bg-app-bg rounded-2xl border border-v-border cursor-pointer hover:border-q-green/50 transition-all">
                  <div>
                    <span className="text-xs font-bold text-text-h block">
                      Track Serial / Chassis / IMEI No
                    </span>
                    <span className="text-[10px] text-text-m">
                      Requires cashier to select a unique unit number during billing
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={formData.track_serial}
                    onChange={(e) => setFormData({ ...formData, track_serial: e.target.checked })}
                    className="w-5 h-5 accent-q-green cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between p-4 bg-app-bg rounded-2xl border border-v-border cursor-pointer hover:border-q-green/50 transition-all">
                  <div>
                    <span className="text-xs font-bold text-text-h block">
                      Requires Fitting / Installation
                    </span>
                    <span className="text-[10px] text-text-m">
                      Automatically schedules an installation job card when sold
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={formData.requires_installation}
                    onChange={(e) => setFormData({ ...formData, requires_installation: e.target.checked })}
                    className="w-5 h-5 accent-q-green cursor-pointer"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading || success}
            className="w-full bg-q-green hover:bg-q-green-dark text-white font-black py-5 rounded-3xl shadow-xl shadow-q-green/20 flex items-center justify-center gap-3 active:scale-[0.98] disabled:opacity-50 transition-all"
          >
            {loading ? (
              <Loader2 className="animate-spin w-6 h-6" />
            ) : success ? (
              <CheckCircle2 size={24} />
            ) : (
              'SAVE PRODUCT TO CATALOG'
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

export default AddProductPage;