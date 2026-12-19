import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Camera, User, Mail, Phone,
  MapPin, Info, Loader2, CheckCircle2, Navigation, Save
} from 'lucide-react';
import { getProfile, updateProfile, getCities } from '../../api/profileApi';

const EditProfilePage = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const [formData, setFormData] = useState({
    username: '',
    email: '',
    phoneno: '',
    bio: '',
    city: '',
  });

  const [cities, setCities] = useState([]);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      navigate('/');
      return;
    }
    const user = JSON.parse(userStr);

    Promise.allSettled([getProfile(user.id), getCities()]).then(([profRes, cityRes]) => {
      const profile = profRes.status === 'fulfilled' && profRes.value ? profRes.value : user;
      setFormData({
        username: profile.username || '',
        email: profile.email || '',
        phoneno: profile.phoneno || '',
        bio: profile.bio || '',
        city: profile.city || '',
      });

      if (profile.image_url) {
        const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
        setImagePreview(`${baseUrl}/${profile.image_url.replace(/\\/g, '/')}`);
      }

      if (cityRes.status === 'fulfilled' && Array.isArray(cityRes.value)) {
        setCities(cityRes.value);
      }
      setLoading(false);
    });
  }, [navigate]);

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const detectLocation = () => {
    if (!navigator.geolocation) return alert('Geolocation not supported');

    navigator.geolocation.getCurrentPosition(async (pos) => {
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`
        );
        const data = await res.json();
        const detectedCity = data.address?.city || data.address?.town || data.address?.village;
        if (detectedCity) setFormData((prev) => ({ ...prev, city: detectedCity }));
      } catch {
        alert('Could not determine city name');
      }
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);

    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const data = new FormData();
    data.append('id', user.id);
    data.append('username', formData.username);
    data.append('email', formData.email);
    data.append('phoneno', formData.phoneno);
    data.append('bio', formData.bio);
    data.append('city', formData.city);

    if (imageFile) data.append('image', imageFile);

    try {
      const res = await updateProfile(data);
      if (res.success) {
        setSavedSuccess(true);
        const updatedUser = {
          ...user,
          username: formData.username,
          phoneno: formData.phoneno,
          city: formData.city,
          bio: formData.bio,
        };
        localStorage.setItem('user', JSON.stringify(updatedUser));
        setTimeout(() => navigate('/profile'), 1200);
      }
    } catch {
      alert('Failed to save profile');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-app-bg flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="animate-spin text-q-green w-10 h-10" />
          <p className="font-black text-text-m tracking-widest text-[10px] uppercase">
            Preparing Profile...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-app-bg pb-20 transition-colors duration-300 relative">
      {/* Clean Success Overlay */}
      {savedSuccess && (
        <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm flex items-center justify-center p-6 animate-in fade-in duration-200">
          <div className="bg-card-bg border border-v-border rounded-[2.5rem] p-10 text-center max-w-sm w-full shadow-2xl">
            <div className="w-20 h-20 bg-q-green/15 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-12 h-12 text-q-green animate-bounce" />
            </div>
            <h2 className="text-2xl font-black text-text-h uppercase tracking-tight">Profile Updated!</h2>
            <p className="text-text-m text-sm mt-2 font-medium">Redirecting to your profile...</p>
          </div>
        </div>
      )}

      {/* Sticky Sub-Header (Offset below MainLayout top bar) */}
      <div className="sticky top-14 bg-card-bg border-b border-v-border px-6 py-4 z-20 transition-colors">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate(-1)}
              className="p-2 bg-app-bg text-text-m hover:text-q-green rounded-full transition-all"
            >
              <ArrowLeft size={20} />
            </button>
            <div>
              <h1 className="text-xl font-black text-text-h uppercase tracking-tight">Edit Profile</h1>
              <p className="text-[10px] font-bold text-text-m uppercase tracking-widest">
                Update Personal &amp; Contact Info
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="bg-q-green hover:bg-q-green-dark text-white px-5 py-2.5 rounded-2xl font-black text-xs uppercase tracking-wider shadow-md shadow-q-green/20 flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
          >
            {saving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
            <span>Save</span>
          </button>
        </div>
      </div>

      {/* Form Content */}
      <form onSubmit={handleSave} className="max-w-3xl mx-auto p-6 space-y-6 mt-2">
        {/* Avatar Card */}
        <div className="bg-card-bg rounded-[2.5rem] p-8 border border-v-border shadow-sm flex flex-col items-center">
          <div className="relative group">
            <div className="w-32 h-32 rounded-[2.2rem] bg-app-bg overflow-hidden border-4 border-app-bg shadow-xl">
              {imagePreview ? (
                <img src={imagePreview} className="w-full h-full object-cover" alt="Avatar" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-text-m opacity-30">
                  <User size={48} />
                </div>
              )}
            </div>
            <label className="absolute -bottom-1 -right-1 p-3 bg-q-green hover:bg-q-green-dark text-white rounded-2xl shadow-lg cursor-pointer transition-all active:scale-90">
              <Camera size={18} />
              <input type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
            </label>
          </div>
          <p className="text-[10px] font-black text-text-m uppercase tracking-widest mt-4">
            Tap camera icon to change profile photo
          </p>
        </div>

        {/* Inputs Card */}
        <div className="bg-card-bg rounded-[2.5rem] p-6 md:p-8 border border-v-border shadow-sm space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <InputField
              label="Full Name *"
              icon={<User />}
              value={formData.username}
              onChange={(v) => setFormData({ ...formData, username: v })}
              required
            />
            <InputField
              label="Email Address (Login ID)"
              icon={<Mail />}
              value={formData.email}
              disabled
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <InputField
              label="Phone Number"
              icon={<Phone />}
              placeholder="e.g. 9876543210"
              value={formData.phoneno}
              onChange={(v) => setFormData({ ...formData, phoneno: v })}
            />

            <div className="space-y-1.5">
              <div className="flex justify-between items-center px-2">
                <label className="text-[10px] font-black text-text-m uppercase tracking-[0.2em]">
                  Assigned City
                </label>
                <button
                  type="button"
                  onClick={detectLocation}
                  className="text-[10px] font-black text-q-green flex items-center gap-1 hover:underline"
                >
                  <Navigation size={11} /> AUTO DETECT
                </button>
              </div>
              <div className="relative">
                <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 text-text-m opacity-50" size={18} />
                <input
                  list="city-list"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  className="w-full pl-12 pr-4 py-3.5 bg-app-bg border-2 border-v-border rounded-2xl outline-none focus:border-q-green text-text-h font-bold text-sm transition-all placeholder:text-text-m/40"
                  placeholder="Select or type city"
                />
                <datalist id="city-list">
                  {cities.map((city, i) => (
                    <option key={i} value={city} />
                  ))}
                </datalist>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-text-m uppercase tracking-[0.2em] ml-2">
              Bio / Notes
            </label>
            <div className="relative">
              <Info className="absolute left-4 top-4 text-text-m opacity-50" size={18} />
              <textarea
                rows="3"
                value={formData.bio}
                onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                className="w-full pl-12 pr-4 py-3.5 bg-app-bg border-2 border-v-border rounded-2xl outline-none focus:border-q-green text-text-h font-medium text-sm transition-all resize-none placeholder:text-text-m/40"
                placeholder="Tell us about your role or branch..."
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving || savedSuccess}
          className="w-full bg-q-green hover:bg-q-green-dark text-white font-black py-4 rounded-3xl shadow-xl shadow-q-green/20 flex items-center justify-center gap-2 uppercase text-xs tracking-widest transition-all active:scale-95 disabled:opacity-50"
        >
          {saving ? <Loader2 className="animate-spin" size={18} /> : <><Save size={18} /> Update Profile</>}
        </button>
      </form>
    </div>
  );
};

const InputField = ({ label, icon, value, onChange, disabled, placeholder, required }) => (
  <div className="space-y-1.5">
    <label className="text-[10px] font-black text-text-m uppercase tracking-[0.2em] ml-2">
      {label}
    </label>
    <div className="relative">
      <div className="absolute left-4 top-1/2 -translate-y-1/2 text-text-m opacity-50">
        {React.cloneElement(icon, { size: 18 })}
      </div>
      <input
        type="text"
        value={value}
        disabled={disabled}
        required={required}
        placeholder={placeholder}
        onChange={(e) => onChange && onChange(e.target.value)}
        className={`w-full pl-12 pr-4 py-3.5 rounded-2xl outline-none transition-all font-bold text-sm ${
          disabled
            ? 'bg-app-bg/60 text-text-m cursor-not-allowed border border-v-border/70 opacity-75'
            : 'bg-app-bg text-text-h border-2 border-v-border focus:border-q-green'
        }`}
      />
    </div>
  </div>
);

export default EditProfilePage;