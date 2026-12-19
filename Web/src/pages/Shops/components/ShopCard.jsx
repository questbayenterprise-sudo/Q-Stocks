import React from 'react';
import { MapPin, Edit3, Trash2, Store, Phone, FileBadge } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const ShopCard = ({ shop, isGrid, onDelete }) => {
  const navigate = useNavigate();
  const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

  const getImageUrl = () => {
    if (!shop.image_url || shop.image_url.trim() === '' || shop.image_url === 'uploads/shops/') {
      return null;
    }
    if (shop.image_url.startsWith('http')) {
      return shop.image_url;
    }
    const cleanPath = shop.image_url.replace(/\\/g, '/');
    return `${baseUrl}/${cleanPath}`;
  };

  const imageUrl = getImageUrl();

  return (
    <div
      onClick={() => navigate(`/shops/edit/${shop.id}`, { state: { shop } })}
      className={`bg-card-bg rounded-3xl border border-v-border shadow-sm hover:shadow-lg transition-all duration-300 cursor-pointer group flex overflow-hidden 
        ${isGrid ? 'flex-col' : 'flex-col sm:flex-row sm:items-center p-4 gap-5'}`}
    >
      {/* --- IMAGE SECTION --- */}
      <div
        className={`relative bg-app-bg overflow-hidden shrink-0 transition-colors ${
          isGrid
            ? 'w-full h-48 border-b border-v-border'
            : 'w-full sm:w-64 h-40 rounded-2xl border border-v-border'
        }`}
      >
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={shop.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            onError={(e) => {
              e.target.onerror = null;
              e.target.parentElement.innerHTML = `
                <div class="w-full h-full flex items-center justify-center bg-app-bg text-text-m opacity-20">
                  <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
                </div>`;
            }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-text-m opacity-20">
            <Store size={isGrid ? 44 : 36} />
          </div>
        )}
      </div>

      {/* --- INFO SECTION --- */}
      <div className={`flex-1 min-w-0 ${isGrid ? 'p-4' : 'py-1'}`}>
        <div className="flex justify-between items-start mb-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`text-[9px] font-black px-2 py-0.5 rounded-md uppercase tracking-[0.1em] ${
                shop.is_active
                  ? 'text-q-green bg-q-green/10'
                  : 'text-red-500 bg-red-500/10'
              }`}
            >
              {shop.is_active ? 'Active Branch' : 'Inactive'}
            </span>

            {shop.invoice_prefix && (
              <span className="text-[9px] font-black text-text-m bg-app-bg px-2 py-0.5 rounded-md border border-v-border uppercase">
                Prefix: {shop.invoice_prefix}
              </span>
            )}
          </div>

          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete(shop.id);
              }}
              className="p-1.5 text-text-m hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-all"
              title="Deactivate Branch"
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>

        <h3 className="text-lg font-black text-text-h tracking-tight leading-tight mb-1 uppercase truncate">
          {shop.name}
        </h3>

        <div className="flex items-center gap-1.5 text-text-m font-medium">
          <MapPin size={13} className="text-red-500 shrink-0" />
          <span className="text-xs truncate">{shop.location}</span>
        </div>

        {/* Contact Phone & GSTIN */}
        {(shop.contact_phone || shop.gstin) && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-[11px] text-text-m font-bold">
            {shop.contact_phone && (
              <span className="flex items-center gap-1">
                <Phone size={11} className="text-q-green" /> {shop.contact_phone}
              </span>
            )}
            {shop.gstin && (
              <span className="flex items-center gap-1 uppercase">
                <FileBadge size={11} className="text-q-green" /> {shop.gstin}
              </span>
            )}
          </div>
        )}

        {!isGrid && shop.description && (
          <p className="text-xs text-text-m mt-2 line-clamp-1 italic opacity-70">
            {shop.description}
          </p>
        )}

        <div
          className={`flex justify-between items-center transition-colors ${
            isGrid ? 'mt-3 pt-3 border-t border-v-border' : 'mt-3 pt-2 border-t border-v-border/60'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-q-green animate-pulse" />
            <span className="text-[10px] font-black text-text-m uppercase tracking-tighter">
              Inventory &amp; GST Sync
            </span>
          </div>
          <Edit3 size={14} className="text-text-m group-hover:text-q-green transition-colors" />
        </div>
      </div>
    </div>
  );
};

export default ShopCard;