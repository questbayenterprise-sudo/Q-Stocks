import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown, Check, Search } from 'lucide-react';

const CustomSelect = ({
  value,
  onChange,
  options = [],
  placeholder = 'Select option',
  searchable = false,
  className = '',
  size = 'md', // 'sm' | 'md'
}) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef(null);

  const selected = options.find((o) => String(o.value) === String(value));

  useEffect(() => {
    const onOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  const filteredOptions = searchable && search.trim()
    ? options.filter((o) =>
        `${o.label} ${o.subLabel || ''} ${o.tag || ''}`
          .toLowerCase()
          .includes(search.toLowerCase())
      )
    : options;

  const padClass = size === 'sm' ? 'px-3 py-2 text-xs' : 'px-4 py-3.5 text-sm';

  return (
    <div ref={ref} className={`relative w-full ${className}`}>
      <button
        type="button"
        onClick={() => {
          setOpen((p) => !p);
          setSearch('');
        }}
        className={`w-full flex items-center justify-between gap-2 ${padClass} bg-app-bg rounded-2xl border-2 text-left transition-all ${
          open
            ? 'border-q-green ring-4 ring-q-green/10'
            : 'border-v-border hover:border-q-green/50'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {selected?.tag && (
            <span className="shrink-0 px-2 py-0.5 rounded-md bg-q-green/15 text-q-green text-[9px] font-black uppercase">
              {selected.tag}
            </span>
          )}
          <span
            className={`truncate font-bold ${
              selected ? 'text-text-h' : 'text-text-m/60'
            }`}
          >
            {selected ? selected.label : placeholder}
          </span>
        </div>

        <ChevronDown
          size={16}
          className={`shrink-0 text-text-m transition-transform duration-200 ${
            open ? 'rotate-180 text-q-green' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-2 bg-card-bg border border-v-border rounded-2xl shadow-2xl shadow-slate-900/20 p-1.5 z-[60] animate-in fade-in zoom-in-95 duration-150">
          {searchable && (
            <div className="relative mb-1.5 px-1 pt-1">
              <Search
                size={14}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 mt-0.5 text-text-m"
              />
              <input
                type="text"
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search..."
                className="w-full pl-8 pr-3 py-2 bg-app-bg border border-v-border rounded-xl text-xs font-bold text-text-h outline-none focus:border-q-green"
              />
            </div>
          )}

          <div className="max-h-56 overflow-y-auto space-y-0.5 custom-scrollbar">
            {filteredOptions.length === 0 ? (
              <div className="py-4 text-center text-xs font-bold text-text-m opacity-60">
                No options available
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = String(opt.value) === String(value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(String(opt.value));
                      setOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left transition-all ${
                      isSelected
                        ? 'bg-q-green/12 text-q-green'
                        : 'text-text-h hover:bg-app-bg'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {opt.tag && (
                          <span
                            className={`shrink-0 px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                              isSelected
                                ? 'bg-q-green text-white'
                                : 'bg-app-bg text-text-m border border-v-border'
                            }`}
                          >
                            {opt.tag}
                          </span>
                        )}
                        <span className="text-xs font-bold truncate">
                          {opt.label}
                        </span>
                      </div>
                      {opt.subLabel && (
                        <p className="text-[10px] text-text-m truncate mt-0.5">
                          {opt.subLabel}
                        </p>
                      )}
                    </div>

                    {isSelected && <Check size={15} className="shrink-0 text-q-green" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default CustomSelect;