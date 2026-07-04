import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { 
  ArrowLeft, Camera, MapPin, Store, 
  Info, Loader2, CheckCircle2, Power 
} from 'lucide-react';
import api from '../../api/axiosInstance';

const AddShopPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const existingShop = location.state?.shop;

  // 1. Form State
  const [formData, setFormData] = useState({
    id: existingShop?.id || "0",
    name: existingShop?.name || "",
    location: existingShop?.location || "",
    description: existingShop?.description || "",
    is_active: existingShop?.is_active ?? true, // Defaults to Active
  });

  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  // 2. Load existing image preview if editing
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

  // 3. Submit Logic
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    const userStr = localStorage.getItem('user');
    const user = JSON.parse(userStr);
    
    // We use FormData because we are sending a File
    const data = new FormData();
    data.append("id", formData.id);
    data.append("name", formData.name);
    data.append("location", formData.location);
    data.append("description", formData.description);
    data.append("userid", user.id);
    data.append("is_active", formData.is_active); // Matches Go c.PostForm("is_active")

    if (imageFile) {
      data.append("image", imageFile);
    }

    try {
      const response = await api.post('/SaveShop', data, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      if (response.data.success) {
        setSuccess(true);
        setTimeout(() => navigate('/shops'), 1500);
      }
    } catch (err) {
      alert("Error saving shop. Check console.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-app-bg pb-20 transition-colors duration-300">
      
      {/* Sticky Header */}
      <div className="bg-card-bg border-b border-border-v sticky top-0 z-30">
        <div className="max-w-3xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => navigate(-1)} className="p-2 bg-app-bg text-text-m hover:text-q-green rounded-full">
              <ArrowLeft size={20} />
            </button>
            <h1 className="text-xl font-black text-text-h uppercase tracking-tight">
              {existingShop ? 'Edit Branch' : 'New Branch'}
            </h1>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto p-6">
        <form onSubmit={handleSubmit} className="space-y-8">
          
          {/* Image Upload Section */}
          <div className="relative group w-full h-64 bg-card-bg rounded-[2.5rem] border-2 border-dashed border-border-v overflow-hidden flex items-center justify-center transition-all hover:border-q-green shadow-sm">
            {imagePreview ? (
              <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
            ) : (
              <div className="text-center">
                <Camera className="text-text-m opacity-20 mx-auto mb-2" size={48} />
                <p className="text-text-m font-black uppercase tracking-widest text-[10px]">Add Shop Photo</p>
              </div>
            )}
            <input type="file" accept="image/*" onChange={handleImageChange} className="absolute inset-0 opacity-0 cursor-pointer" />
          </div>

          <div className="bg-card-bg rounded-[2.5rem] p-8 shadow-xl border border-border-v space-y-6">
            
            {/* Status Toggle */}
            <div className="flex items-center justify-between p-4 bg-app-bg rounded-2xl border border-border-v">
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${formData.is_active ? 'bg-q-green/10 text-q-green' : 'bg-red-500/10 text-red-500'}`}>
                  <Power size={18} />
                </div>
                <div>
                  <p className="text-xs font-black text-text-h uppercase tracking-widest">Operation Status</p>
                  <p className="text-[10px] text-text-m font-bold uppercase opacity-60">
                    {formData.is_active ? 'Branch is currently active' : 'Branch is temporarily closed'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFormData({...formData, is_active: !formData.is_active})}
                className={`w-14 h-8 rounded-full transition-all relative ${formData.is_active ? 'bg-q-green' : 'bg-slate-300'}`}
              >
                <div className={`absolute top-1 w-6 h-6 bg-white rounded-full transition-all ${formData.is_active ? 'left-7' : 'left-1'}`} />
              </button>
            </div>

            {/* Input: Name */}
            <div className="space-y-2">
              <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-2">Branch Name</label>
              <div className="relative">
                <Store className="absolute left-4 top-1/2 -translate-y-1/2 text-text-m opacity-40" size={18} />
                <input 
                  type="text" required value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                  className="w-full pl-12 pr-4 py-4 bg-app-bg border-2 border-border-v rounded-2xl outline-none focus:border-q-green text-text-h font-bold transition-all"
                  placeholder="e.g. Downtown Center"
                />
              </div>
            </div>

            {/* Input: Location */}
            <div className="space-y-2">
              <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-2">Location Area</label>
              <div className="relative">
                <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 text-text-m opacity-40" size={18} />
                <input 
                  type="text" required value={formData.location}
                  onChange={(e) => setFormData({...formData, location: e.target.value})}
                  className="w-full pl-12 pr-4 py-4 bg-app-bg border-2 border-border-v rounded-2xl outline-none focus:border-q-green text-text-h font-bold transition-all"
                  placeholder="Street, City"
                />
              </div>
            </div>

            {/* Input: Description */}
            <div className="space-y-2">
              <label className="text-[10px] font-black text-text-m uppercase tracking-widest ml-2">Description</label>
              <div className="relative">
                <Info className="absolute left-4 top-4 text-text-m opacity-40" size={18} />
                <textarea 
                  rows="3" value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  className="w-full pl-12 pr-4 py-4 bg-app-bg border-2 border-border-v rounded-2xl outline-none focus:border-q-green text-text-h font-medium transition-all resize-none"
                  placeholder="Optional details about this branch..."
                />
              </div>
            </div>
          </div>

          <button 
            type="submit" disabled={loading || success}
            className="w-full bg-q-green hover:bg-q-green-dark text-white font-black py-5 rounded-[1.5rem] shadow-xl shadow-q-green/20 transition-all flex items-center justify-center gap-3 disabled:opacity-50"
          >
            {loading ? <Loader2 className="animate-spin" /> : success ? <CheckCircle2 /> : 'SAVE BRANCH DETAILS'}
          </button>

        </form>
      </div>
    </div>
  );
};

export default AddShopPage;