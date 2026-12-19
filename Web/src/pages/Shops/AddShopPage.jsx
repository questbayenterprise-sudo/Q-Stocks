import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  ArrowLeft, Camera, MapPin, Store, Info, Loader2,
  CheckCircle2, Power, FileBadge, QrCode, Phone, Hash, Landmark
} from 'lucide-react';
import api from '../../api/axiosInstance';

const INDIAN_STATES = [
  { code: '33', name: '33 - Tamil Nadu' },
  { code: '29', name: '29 - Karnataka' },
  { code: '32', name: '32 - Kerala' },
  { code: '37', name: '37 - Andhra Pradesh' },
  { code: '36', name: '36 - Telangana' },
  { code: '34', name: '34 - Puducherry' },
  { code: '27', name: '27 - Maharashtra' },
  { code: '07', name: '07 - Delhi' },
];

const AddShopPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const existingShop = location.state?.shop;

  const [formData, setFormData] = useState({
    id: existingShop?.id || '0',
    name: existingShop?.name || '',
    legal_name: existingShop?.legal_name || '',
    location: existingShop?.location || '',
    pincode: existingShop?.pincode || '',
    contact_phone: existingShop?.contact_phone || '',
    description: existingShop?.description || '',
    gstin: existingShop?.gstin || '',
    state_code: existingShop?.state_code || '33',
    fssai_no: existingShop?.fssai_no || '',
    upi_id: existingShop?.upi_id || '',
    bank_name: existingShop?.bank_name || '',
    bank_acc_no: existingShop?.bank_acc_no || '',
    bank_ifsc: existingShop?.bank_ifsc || '',
    invoice_prefix: existingShop?.invoice_prefix || 'QS',
    is_active: existingShop?.is_active ?? true,
  });

  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (existingShop?.image_url) {
      const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
      setImagePreview(`${baseUrl}/${existingShop.image_url.replace(/\\/g, '/')}`);
    }
  }, [existingShop]);

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleGstinChange = (val) => {
    const gstin = val.toUpperCase().trim();
    const autoState = gstin.length >= 2 && /^\d{2}/.test(gstin) ? gstin.substring(0, 2) : formData.state_code;
    setFormData({ ...formData, gstin, state_code: autoState });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const data = new FormData();
    data.append('id', formData.id);
    data.append('name', formData.name);
    data.append('legal_name', formData.legal_name);
    data.append('location', formData.location);
    data.append('pincode', formData.pincode);
    data.append('contact_phone', formData.contact_phone);
    data.append('description', formData.description);
    data.append('gstin', formData.gstin);
    data.append('state_code', formData.state_code);
    data.append('fssai_no', formData.fssai_no);
    data.append('upi_id', formData.upi_id);
    data.append('bank_name', formData.bank_name);
    data.append('bank_acc_no', formData.bank_acc_no);
    data.append('bank_ifsc', formData.bank_ifsc);
    data.append('invoice_prefix', formData.invoice_prefix);
    data.append('userid', user.id);
    data.append('is_active', formData.is_active);

    if (imageFile) {
      data.append('image', imageFile);
    }

    try {
      const response = await api.post('/SaveShop', data, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (response.data.success) {
        setSuccess(true);
        setTimeout(() => navigate('/shops'), 1200);
      }
    } catch (err) {
      alert('Error saving shop details.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-app-bg pb-20 transition-colors duration-300">
      <div className="bg-card-bg border-b border-v-border sticky top-0 z-30">
        <div className="max-w-3xl mx-auto px-6 py-4 flex items-center gap-4">
          <button onClick={() => navigate(-1)} className="p-2 bg-app-bg text-text-m hover:text-q-green rounded-full">
            <ArrowLeft size={20} />
          </button>
          <h1 className="text-xl font-black text-text-h uppercase tracking-tight">
            {existingShop ? 'Edit Showroom Branch' : 'New Showroom Branch'}
          </h1>
        </div>
      </div>

      <div className="max-w-3xl mx-auto p-6">
        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Shop Image - Full View (No Top/Bottom Cropping) */}
          <div className="relative group w-full aspect-video max-h-96 bg-card-bg rounded-[2.5rem] border-2 border-dashed border-v-border overflow-hidden flex items-center justify-center hover:border-q-green shadow-sm">
            {imagePreview ? (
              <img
                src={imagePreview}
                alt="Preview"
                className="w-full h-full object-contain bg-slate-900/5"
              />
            ) : (
              <div className="text-center">
                <Camera className="text-text-m opacity-20 mx-auto mb-2" size={44} />
                <p className="text-text-m font-black uppercase tracking-widest text-[10px]">Add Branch Logo / Photo</p>
              </div>
            )}
            <input type="file" accept="image/*" onChange={handleImageChange} className="absolute inset-0 opacity-0 cursor-pointer" />
          </div>

          {/* Basic Info Card */}
          <div className="bg-card-bg rounded-[2.5rem] p-8 shadow-xl border border-v-border space-y-5">
            <div className="flex items-center justify-between p-4 bg-app-bg rounded-2xl border border-v-border">
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${formData.is_active ? 'bg-q-green/10 text-q-green' : 'bg-red-500/10 text-red-500'}`}>
                  <Power size={18} />
                </div>
                <div>
                  <p className="text-xs font-black text-text-h uppercase">Operation Status</p>
                  <p className="text-[10px] text-text-m font-bold uppercase opacity-60">
                    {formData.is_active ? 'Branch Active' : 'Branch Closed'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFormData({ ...formData, is_active: !formData.is_active })}
                className={`w-14 h-8 rounded-full transition-all relative ${formData.is_active ? 'bg-q-green' : 'bg-slate-300'}`}
              >
                <div className={`absolute top-1 w-6 h-6 bg-white rounded-full transition-all ${formData.is_active ? 'left-7' : 'left-1'}`} />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Branch Display Name *" icon={<Store size={18} />} value={formData.name} onChange={(v) => setFormData({ ...formData, name: v })} placeholder="e.g. Chennai Main Showroom" required />
              <Field label="Legal Business Name (For GST Bill)" icon={<FileBadge size={18} />} value={formData.legal_name} onChange={(v) => setFormData({ ...formData, legal_name: v })} placeholder="e.g. KJR Enterprises Pvt Ltd" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <Field label="Location / Address *" icon={<MapPin size={18} />} value={formData.location} onChange={(v) => setFormData({ ...formData, location: v })} placeholder="Street, Area, City" required />
              </div>
              <Field label="Pincode" icon={<MapPin size={18} />} maxLength={6} value={formData.pincode} onChange={(v) => setFormData({ ...formData, pincode: v })} placeholder="600001" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Contact Phone" icon={<Phone size={18} />} value={formData.contact_phone} onChange={(v) => setFormData({ ...formData, contact_phone: v })} placeholder="9876543210" />
              <Field label="Invoice Prefix" icon={<Hash size={18} />} maxLength={6} value={formData.invoice_prefix} onChange={(v) => setFormData({ ...formData, invoice_prefix: v.toUpperCase() })} placeholder="QS" />
            </div>

            {/* GST, FSSAI, UPI */}
            <div className="pt-4 border-t border-v-border space-y-4">
              <p className="text-[10px] font-black text-q-green uppercase tracking-[0.2em]">GST, Billing & UPI QR Details</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Branch GSTIN (15 Chars)" icon={<FileBadge size={18} />} maxLength={15} value={formData.gstin} onChange={handleGstinChange} placeholder="33ABCDE1234F1Z5" />
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-2">Place of Supply State</label>
                  <select
                    value={formData.state_code}
                    onChange={(e) => setFormData({ ...formData, state_code: e.target.value })}
                    className="w-full p-4 bg-app-bg border-2 border-v-border rounded-2xl outline-none focus:border-q-green text-text-h font-bold text-sm"
                  >
                    {INDIAN_STATES.map((st) => <option key={st.code} value={st.code}>{st.name}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="FSSAI / License No" icon={<FileBadge size={18} />} value={formData.fssai_no} onChange={(v) => setFormData({ ...formData, fssai_no: v })} placeholder="Optional" />
                <Field label="UPI ID (For Bill QR)" icon={<QrCode size={18} />} value={formData.upi_id} onChange={(v) => setFormData({ ...formData, upi_id: v })} placeholder="shop@okaxis" />
              </div>
            </div>

            {/* Bank Details (For A4 Invoice) */}
            <div className="pt-4 border-t border-v-border space-y-4">
              <p className="text-[10px] font-black text-text-m uppercase tracking-[0.2em]">Bank Details (Optional — For A4 Invoice)</p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Field label="Bank Name" icon={<Landmark size={18} />} value={formData.bank_name} onChange={(v) => setFormData({ ...formData, bank_name: v })} placeholder="HDFC / SBI" />
                <Field label="Account No" icon={<Landmark size={18} />} value={formData.bank_acc_no} onChange={(v) => setFormData({ ...formData, bank_acc_no: v })} placeholder="1234567890" />
                <Field label="IFSC Code" icon={<Landmark size={18} />} maxLength={11} value={formData.bank_ifsc} onChange={(v) => setFormData({ ...formData, bank_ifsc: v.toUpperCase() })} placeholder="HDFC0001234" />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-2">Description</label>
              <div className="relative">
                <Info className="absolute left-4 top-4 text-text-m opacity-40" size={18} />
                <textarea
                  rows="2" value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full pl-12 pr-4 py-3 bg-app-bg border-2 border-v-border rounded-2xl outline-none focus:border-q-green text-text-h font-medium resize-none"
                  placeholder="Optional branch notes..."
                />
              </div>
            </div>
          </div>

          <button
            type="submit" disabled={loading || success}
            className="w-full bg-q-green hover:bg-q-green-dark text-white font-black py-5 rounded-[1.5rem] shadow-xl shadow-q-green/20 flex items-center justify-center gap-3 disabled:opacity-50"
          >
            {loading ? <Loader2 className="animate-spin" /> : success ? <CheckCircle2 /> : 'SAVE BRANCH DETAILS'}
          </button>
        </form>
      </div>
    </div>
  );
};

const Field = ({ label, icon, value, onChange, placeholder, required, maxLength }) => (
  <div className="space-y-1.5">
    <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-2">{label}</label>
    <div className="relative">
      <div className="absolute left-4 top-1/2 -translate-y-1/2 text-text-m opacity-40">{icon}</div>
      <input
        type="text" required={required} maxLength={maxLength} value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full pl-12 pr-4 py-4 bg-app-bg border-2 border-v-border rounded-2xl outline-none focus:border-q-green text-text-h font-bold text-sm"
      />
    </div>
  </div>
);

export default AddShopPage;