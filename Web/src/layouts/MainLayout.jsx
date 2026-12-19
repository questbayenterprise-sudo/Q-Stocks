import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutGrid, Store, Tag, Car, ShoppingBasket, Users, Wrench, ReceiptText,
  Clock, Wallet, Warehouse, BarChart3, Settings, LogOut, Plus,
  ChevronLeft, ChevronRight, Menu, X, Layers, Search, Pin, PinOff,
  Sun, Moon, User, PanelLeftOpen, ArrowRight
} from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { useTheme } from '../context/ThemeContext';
import logoImg from '../image/logo.png';

const MainLayout = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { settings } = useSettings();
  const { isDarkMode, toggleTheme } = useTheme();

  const [activePrimary, setActivePrimary] = useState('masters');
  const [isSubmenuOpen, setIsSubmenuOpen] = useState(false);
  const [isPinned, setIsPinned] = useState(() => {
    return localStorage.getItem('sidebar_pinned_v2') === 'true';
  });
  const [mobileOpen, setMobileOpen] = useState(false);

  // User Avatar Popover
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileRef = useRef(null);

  // Inline submenu filter
  const [panelSearch, setPanelSearch] = useState('');

  // Global Ctrl+K Command Palette
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [cmdIndex, setCmdIndex] = useState(0);
  const cmdInputRef = useRef(null);

  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const userName = user.username || 'Manager';
  const userRole = user.UserType || user.userType_id || 'Staff';

  const navSections = useMemo(
    () => ({
      masters: {
        id: 'masters',
        shortLabel: 'Masters',
        title: 'Masters',
        subtitle: 'Core Catalogs & Setup',
        icon: Layers,
        items: [
          { to: '/shops', label: 'My Shops', icon: Store, desc: 'Showroom branches & GSTIN' },
          { to: '/brands', label: 'Brands', icon: Tag, desc: 'Showroom brands & logos' },
          { to: '/models', label: 'Models', icon: Car, desc: 'Models mapped to brands' },
          { to: '/products', label: 'Products', icon: ShoppingBasket, desc: 'Goods, HSN & warranty' },
          ...(settings?.enable_service_module
            ? [{ to: '/services', label: 'Services', icon: Wrench, desc: 'Service master & SAC rate card' }]
            : []),
          { to: '/customers', label: 'Customers', icon: Users, desc: 'Retail & B2B GST ledger' },
        ],
      },
      billing: {
        id: 'billing',
        shortLabel: 'Billing',
        title: 'Billing & POS',
        subtitle: 'Counter Invoices & Dues',
        icon: ReceiptText,
        badge: 'POS',
        cta: { to: '/sales/new', label: 'Create New Bill' },
        items: [
          { to: '/sales', label: 'Billing', icon: ReceiptText, desc: 'All invoices & cancel bill', exact: true },
          { to: '/sales/new', label: 'Create New Bill', icon: Plus, desc: 'Fast GST counter checkout' },
          { to: '/inventory/pending', label: 'Pending Dues', icon: Clock, desc: 'Customer credit recovery' },
          { to: '/income-entry', label: 'Income Entry', icon: Wallet, desc: 'Payment receipts & history', exact: true },
        ],
      },
      inventory: {
        id: 'inventory',
        shortLabel: 'Stock',
        title: 'Inventory & Reports',
        subtitle: 'Stock & GST Analytics',
        icon: Warehouse,
        items: [
          { to: '/stocks', label: 'Stock Master', icon: Warehouse, desc: 'Real-time branch stock' },
          { to: '/reports', label: 'Business Reports', icon: BarChart3, desc: 'GSTR-1, 3B & dues export' },
        ],
      },
    }),
    [settings?.enable_service_module]
  );

  // Command Palette Search Index (Pages + Quick Actions)
  const commandItems = useMemo(() => {
    const pages = [
      { id: 'home', label: 'Dashboard', group: 'Navigate', icon: LayoutGrid, action: () => navigate('/home') },
      ...Object.values(navSections).flatMap((sec) =>
        sec.items.map((it) => ({
          id: it.to,
          label: it.label,
          group: sec.title,
          icon: it.icon,
          action: () => navigate(it.to),
        }))
      ),
      { id: '/profile', label: 'My Profile', group: 'Account', icon: User, action: () => navigate('/profile') },
      { id: '/settings', label: 'Settings', group: 'Account', icon: Settings, action: () => navigate('/settings') },
    ];

    const quickActions = [
      { id: 'act-add-prod', label: 'Add New Product', group: 'Quick Actions', icon: Plus, action: () => navigate('/products/add') },
      { id: 'act-add-shop', label: 'Add New Branch', group: 'Quick Actions', icon: Plus, action: () => navigate('/shops/add') },
      { id: 'act-add-cust', label: 'Add New Customer', group: 'Quick Actions', icon: Plus, action: () => navigate('/customers/add') },
      { id: 'act-theme', label: isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode', group: 'Preferences', icon: isDarkMode ? Sun : Moon, action: () => toggleTheme() },
    ];

    const all = [...quickActions, ...pages];
    const q = cmdQuery.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (x) => x.label.toLowerCase().includes(q) || x.group.toLowerCase().includes(q)
    );
  }, [navSections, cmdQuery, isDarkMode, navigate, toggleTheme]);

  // Exact-safe active matcher (fixes /sales vs /sales/new double highlight!)
  const isRouteActive = (item) => {
    const p = location.pathname;
    if (item.exact) return p === item.to;
    return p === item.to || p.startsWith(`${item.to}/`);
  };

  // Sync primary rail & auto-close submenu on navigation unless pinned
  useEffect(() => {
    const p = location.pathname;
    setPanelSearch('');
    setMobileOpen(false);
    if (p.startsWith('/home')) {
      setActivePrimary('dashboard');
      setIsSubmenuOpen(false);
      return;
    }

    if (
      p.startsWith('/shops') ||
      p.startsWith('/brands') ||
      p.startsWith('/models') ||
      p.startsWith('/products') ||
      p.startsWith('/services') ||
      p.startsWith('/customers')
    ) {
      setActivePrimary('masters');
    } else if (
      p.startsWith('/sales') ||
      p.startsWith('/inventory/pending') ||
      p.startsWith('/income-entry')
    ) {
      setActivePrimary('billing');
    } else if (p.startsWith('/stocks') || p.startsWith('/reports')) {
      setActivePrimary('inventory');
    }

    setIsSubmenuOpen(isPinned);
  }, [location.pathname, isPinned]);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
        setCmdQuery('');
        setCmdIndex(0);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setProfileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Auto-focus command input
  useEffect(() => {
    if (cmdOpen) {
      setTimeout(() => cmdInputRef.current?.focus(), 20);
    }
  }, [cmdOpen]);

  // Keyboard navigation inside Command Palette
  const handleCmdKeyDown = (e) => {
    if (commandItems.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCmdIndex((prev) => (prev + 1) % commandItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCmdIndex((prev) => (prev - 1 + commandItems.length) % commandItems.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = commandItems[cmdIndex];
      if (target) {
        target.action();
        setCmdOpen(false);
      }
    }
  };

  // Close profile menu on outside click
  useEffect(() => {
    const onOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const handlePrimaryClick = (key) => {
    if (key === 'dashboard') {
      setActivePrimary('dashboard');
      setIsSubmenuOpen(false);
      navigate('/home');
      return;
    }
    if (activePrimary === key) {
      setIsSubmenuOpen((prev) => !prev);
    } else {
      setActivePrimary(key);
      setIsSubmenuOpen(true);
    }
  };

  const togglePin = () => {
    const next = !isPinned;
    setIsPinned(next);
    localStorage.setItem('sidebar_pinned_v2', String(next));
  };

  const handleLogout = () => {
    localStorage.removeItem('user');
    navigate('/', { replace: true });
  };

  const currentSection = navSections[activePrimary];
  const filteredSubItems = useMemo(() => {
    if (!currentSection) return [];
    const q = panelSearch.trim().toLowerCase();
    if (!q) return currentSection.items;
    return currentSection.items.filter(
      (s) => s.label.toLowerCase().includes(q) || (s.desc || '').toLowerCase().includes(q)
    );
  }, [currentSection, panelSearch]);

  // Dynamic Breadcrumb for Top Bar
  const breadcrumb = useMemo(() => {
    const p = location.pathname;
    if (p.startsWith('/home')) return { section: 'Overview', page: 'Dashboard' };
    if (p.startsWith('/settings')) return { section: 'System', page: 'Settings' };
    if (p.startsWith('/profile')) return { section: 'Account', page: 'Manager Profile' };
    for (const sec of Object.values(navSections)) {
      const hit = sec.items.find((it) => isRouteActive(it));
      if (hit) return { section: sec.title, page: hit.label };
    }
    if (p.startsWith('/products/')) return { section: 'Masters', page: 'Product Form' };
    if (p.startsWith('/shops/')) return { section: 'Masters', page: 'Branch Form' };
    if (p.startsWith('/customers/')) return { section: 'Masters', page: 'Customer Details' };
    return { section: 'Q-Stocks', page: 'Workspace' };
  }, [location.pathname, navSections]);

  const gstStatusText = settings?.enable_gst
    ? `GST ON • ${settings.gst_reg_type || 'REGULAR'}`
    : 'NON-GST MODE';

  return (
    <div className="min-h-screen flex bg-app-bg text-text-h transition-colors duration-300">
      {/* =========================================================================
          GLOBAL COMMAND PALETTE (CTRL + K)
         ========================================================================= */}
      {cmdOpen && (
        <div
          onClick={() => setCmdOpen(false)}
          className="fixed inset-0 z-[100] bg-black/55 backdrop-blur-sm flex items-start justify-center pt-[12vh] px-4 animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-card-bg border border-v-border rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
          >
            <div className="flex items-center gap-3 px-5 py-4 border-b border-v-border">
              <Search size={18} className="text-q-green shrink-0" />
              <input
                ref={cmdInputRef}
                value={cmdQuery}
                onChange={(e) => {
                  setCmdQuery(e.target.value);
                  setCmdIndex(0);
                }}
                onKeyDown={handleCmdKeyDown}
                placeholder="Jump to page or run action... (e.g. New Bill, Products, GSTR)"
                className="flex-1 bg-transparent text-sm font-bold text-text-h outline-none placeholder:text-text-m/60"
              />
              <kbd className="px-2 py-0.5 text-[10px] font-black bg-app-bg border border-v-border rounded-lg text-text-m">
                ESC
              </kbd>
            </div>

            <div className="max-h-80 overflow-y-auto p-2 custom-scrollbar">
              {commandItems.length === 0 ? (
                <p className="py-10 text-center text-xs font-bold text-text-m">
                  No matching pages or actions found
                </p>
              ) : (
                commandItems.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === cmdIndex;
                  return (
                    <button
                      key={item.id}
                      onMouseEnter={() => setCmdIndex(idx)}
                      onClick={() => {
                        item.action();
                        setCmdOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl text-left transition-all ${
                        active ? 'bg-q-green text-white shadow-sm' : 'text-text-h hover:bg-app-bg'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`p-1.5 rounded-lg ${active ? 'bg-white/20' : 'bg-app-bg text-text-m'}`}>
                          <Icon size={15} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-black truncate">{item.label}</p>
                          <p className={`text-[10px] font-bold ${active ? 'text-white/80' : 'text-text-m'}`}>
                            {item.group}
                          </p>
                        </div>
                      </div>
                      <ArrowRight size={14} className={active ? 'opacity-100' : 'opacity-20'} />
                    </button>
                  );
                })
              )}
            </div>

            <div className="px-5 py-2.5 bg-app-bg/60 border-t border-v-border flex items-center justify-between text-[10px] font-bold text-text-m">
              <span>↑↓ Navigate • Enter Open</span>
              <span>Ctrl + K anytime</span>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MOBILE SLIDE-OVER DRAWER
         ========================================================================= */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm lg:hidden"
        />
      )}
      <aside
        className={`fixed top-0 left-0 z-[60] h-screen w-[285px] bg-card-bg border-r border-v-border flex flex-col transition-transform duration-300 lg:hidden shadow-2xl ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-4 border-b border-v-border flex items-center justify-between bg-[#E7F7F0] dark:bg-[#091813]">
          <div className="flex items-center gap-2.5">
            <img src={logoImg} alt="Q-Stocks" className="w-9 h-9 rounded-xl object-cover bg-white shadow-sm" />
            <div>
              <p className="font-black text-base leading-none text-[#064E3B] dark:text-white">Q-Stocks</p>
              <p className="text-[9px] font-bold uppercase tracking-widest text-q-green mt-0.5">Enterprise POS</p>
            </div>
          </div>
          <button onClick={() => setMobileOpen(false)} className="p-2 rounded-xl bg-white/60 dark:bg-white/10 text-text-h">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-4 custom-scrollbar">
          <NavLink
            to="/home"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-black transition-all ${
                isActive ? 'bg-q-green text-white shadow-md' : 'text-text-h hover:bg-app-bg'
              }`
            }
          >
            <LayoutGrid size={17} /> Dashboard
          </NavLink>

          {Object.values(navSections).map((sec) => (
            <div key={sec.id} className="space-y-1">
              <p className="px-3 text-[10px] font-black uppercase tracking-[0.2em] text-text-m">
                {sec.title}
              </p>
              {sec.items.map((sub) => {
                const SubIcon = sub.icon;
                const active = isRouteActive(sub);
                return (
                  <NavLink
                    key={sub.to}
                    to={sub.to}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all ${
                      active ? 'bg-q-green/15 text-q-green font-black' : 'text-text-h hover:bg-app-bg'
                    }`}
                  >
                    <SubIcon size={16} />
                    <span>{sub.label}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </div>

        <div className="p-3 border-t border-v-border bg-app-bg/50 grid grid-cols-2 gap-2">
          <NavLink
            to="/settings"
            onClick={() => setMobileOpen(false)}
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-card-bg border border-v-border text-xs font-bold text-text-h"
          >
            <Settings size={15} /> Settings
          </NavLink>
          <button
            onClick={handleLogout}
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-rose-500/10 text-xs font-bold text-rose-600"
          >
            <LogOut size={15} /> Logout
          </button>
        </div>
      </aside>

      {/* =========================================================================
          COLUMN 1: DESKTOP PRIMARY ICON RAIL (76px) WITH MICRO-LABELS
         ========================================================================= */}
      <aside className="hidden lg:flex sticky top-0 left-0 z-50 h-screen w-[76px] bg-gradient-to-b from-[#E7F7F0] via-[#EEF9F4] to-[#DBF3E8] dark:from-[#091813] dark:via-[#07130F] dark:to-[#040C09] border-r border-[#C2E5D5] dark:border-[#163328] flex-col items-center py-4 justify-between shrink-0">
        <div className="flex flex-col items-center gap-5 w-full">
          {/* Logo */}
          <button
            type="button"
            onClick={() => handlePrimaryClick('dashboard')}
            className="p-1 rounded-2xl bg-gradient-to-br from-q-green to-emerald-400 shadow-md shadow-q-green/25 hover:scale-105 transition-transform"
            title="Q-Stocks Dashboard"
          >
            <img src={logoImg} alt="Q-Stocks" className="w-9 h-9 rounded-[12px] object-cover bg-white" />
          </button>

          {/* Rail Module Buttons */}
          <nav className="flex flex-col items-center gap-2 w-full px-1.5">
            <RailButton
              active={activePrimary === 'dashboard'}
              icon={LayoutGrid}
              label="Home"
              onClick={() => handlePrimaryClick('dashboard')}
            />
            {Object.values(navSections).map((sec) => (
              <RailButton
                key={sec.id}
                active={activePrimary === sec.id}
                icon={sec.icon}
                label={sec.shortLabel}
                onClick={() => handlePrimaryClick(sec.id)}
              />
            ))}
          </nav>
        </div>

        {/* Rail Bottom Controls */}
        <div className="flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            title={isDarkMode ? 'Light Mode' : 'Dark Mode'}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-[#1E3A31] dark:text-emerald-200 hover:bg-card-bg hover:text-q-green transition-all"
          >
            {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          <NavLink
            to="/settings"
            onClick={() => {
              if (!isPinned) setIsSubmenuOpen(false);
            }}
            title="Settings"
            className={({ isActive }) =>
              `w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
                isActive
                  ? 'bg-q-green text-white shadow-sm'
                  : 'text-[#1E3A31] dark:text-emerald-200 hover:bg-card-bg hover:text-q-green'
              }`
            }
          >
            <Settings size={18} />
          </NavLink>

          {/* User Avatar Popover */}
          <div ref={profileRef} className="relative">
            <button
              type="button"
              onClick={() => setProfileMenuOpen((p) => !p)}
              title={`${userName} (${userRole})`}
              className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-q-green to-emerald-400 text-white flex items-center justify-center font-black text-sm shadow-md ring-2 ring-white/80 dark:ring-[#091813] hover:scale-105 transition-transform"
            >
              {userName.charAt(0).toUpperCase()}
            </button>

            {profileMenuOpen && (
              <div className="absolute left-full bottom-0 ml-3 w-56 bg-card-bg border border-v-border rounded-2xl shadow-2xl p-2 z-[70] animate-in fade-in zoom-in-95 duration-150">
                <div className="px-3 py-2.5 border-b border-v-border mb-1.5">
                  <p className="text-xs font-black text-text-h truncate">{userName}</p>
                  <p className="text-[10px] font-bold text-q-green uppercase tracking-wider mt-0.5">
                    {userRole}
                  </p>
                </div>

                <button
                  onClick={() => {
                    setProfileMenuOpen(false);
                    navigate('/profile');
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-text-h hover:bg-app-bg"
                >
                  <User size={15} className="text-text-m" /> My Profile
                </button>
                <button
                  onClick={() => {
                    setProfileMenuOpen(false);
                    navigate('/settings');
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-text-h hover:bg-app-bg"
                >
                  <Settings size={15} className="text-text-m" /> Settings
                </button>
                <button
                  onClick={() => {
                    toggleTheme();
                    setProfileMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-text-h hover:bg-app-bg"
                >
                  {isDarkMode ? <Sun size={15} className="text-amber-500" /> : <Moon size={15} className="text-text-m" />}
                  {isDarkMode ? 'Light Mode' : 'Dark Mode'}
                </button>
                <div className="my-1 border-t border-v-border" />
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-500/10"
                >
                  <LogOut size={15} /> Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* =========================================================================
          COLUMN 2: DOCKED SUBMENU PANEL (280px) — AUTO-CLOSES UNLESS PINNED
         ========================================================================= */}
      {currentSection && (
        <aside
          className={`hidden lg:flex sticky top-0 z-40 h-screen bg-card-bg border-r border-v-border flex-col transition-all duration-300 ease-in-out shrink-0 overflow-hidden ${
            isSubmenuOpen ? 'w-[280px] opacity-100' : 'w-0 opacity-0 border-r-0 pointer-events-none'
          }`}
        >
          {/* Submenu Header */}
          <div className="p-4 border-b border-v-border flex items-start justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-black text-sm text-text-h uppercase tracking-tight truncate">
                  {currentSection.title}
                </span>
                {currentSection.badge && (
                  <span className="px-1.5 py-0.5 rounded-md bg-q-green/15 text-q-green text-[8px] font-black uppercase">
                    {currentSection.badge}
                  </span>
                )}
              </div>
              <p className="text-[10px] text-text-m font-bold truncate mt-0.5">
                {currentSection.subtitle}
              </p>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={togglePin}
                title={isPinned ? 'Unpin Panel' : 'Pin Panel Open'}
                className={`p-1.5 rounded-lg transition-colors ${
                  isPinned ? 'bg-q-green/15 text-q-green' : 'text-text-m hover:bg-app-bg'
                }`}
              >
                {isPinned ? <Pin size={14} /> : <PinOff size={14} />}
              </button>
              <button
                onClick={() => setIsSubmenuOpen(false)}
                title="Collapse Panel"
                className="p-1.5 rounded-lg text-text-m hover:bg-app-bg hover:text-text-h transition-colors"
              >
                <ChevronLeft size={16} />
              </button>
            </div>
          </div>

          {/* Inline Filter Search */}
          <div className="px-3 pt-3 pb-1 shrink-0">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-m" />
              <input
                type="text"
                value={panelSearch}
                onChange={(e) => setPanelSearch(e.target.value)}
                placeholder={`Filter ${currentSection.title.toLowerCase()}...`}
                className="w-full pl-8 pr-3 py-2 bg-app-bg border border-v-border rounded-xl text-xs font-bold text-text-h outline-none focus:border-q-green placeholder:text-text-m/60"
              />
            </div>
          </div>

          {/* Submenu Card Tiles */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar">
            {filteredSubItems.length === 0 ? (
              <p className="text-center text-xs font-bold text-text-m py-8">No items match</p>
            ) : (
              filteredSubItems.map((sub) => {
                const SubIcon = sub.icon;
                const active = isRouteActive(sub);

                return (
                  <NavLink
                    key={sub.to}
                    to={sub.to}
                    onClick={() => {
                      if (!isPinned) setIsSubmenuOpen(false);
                    }}
                    className={`flex items-center gap-3.5 p-3 rounded-2xl border transition-all duration-150 group ${
                      active
                        ? 'bg-gradient-to-r from-q-green to-[#00C280] text-white border-transparent shadow-md shadow-q-green/20'
                        : 'bg-app-bg/50 border-v-border/60 text-text-h hover:bg-card-bg hover:border-q-green/50 hover:shadow-xs'
                    }`}
                  >
                    <div
                      className={`p-2.5 rounded-xl shrink-0 transition-colors ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-card-bg text-text-m group-hover:text-q-green group-hover:bg-q-green/10'
                      }`}
                    >
                      <SubIcon size={17} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className={`text-xs font-black truncate leading-tight ${active ? 'text-white' : 'text-text-h'}`}>
                        {sub.label}
                      </p>
                      {sub.desc && (
                        <p className={`text-[10px] truncate mt-0.5 ${active ? 'text-white/85' : 'text-text-m'}`}>
                          {sub.desc}
                        </p>
                      )}
                    </div>

                    {active && <div className="w-1.5 h-1.5 rounded-full bg-white animate-pulse shrink-0" />}
                  </NavLink>
                );
              })
            )}
          </div>

          {/* Live GST Status Footer */}
          <div className="p-3 border-t border-v-border bg-app-bg/40 shrink-0 space-y-2">
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-card-bg border border-v-border">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 rounded-full bg-q-green animate-pulse shrink-0" />
                <span className="text-[10px] font-black uppercase tracking-wider text-text-h truncate">
                  {gstStatusText}
                </span>
              </div>
              <span className="text-[9px] font-bold text-text-m uppercase shrink-0">v2.0</span>
            </div>
          </div>
        </aside>
      )}

      {/* =========================================================================
          COLUMN 3: MAIN WORKSPACE + ENTERPRISE TOP COMMAND BAR
         ========================================================================= */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Top Utility Bar (Desktop + Mobile) */}
        <header className="sticky top-0 z-30 h-14 bg-card-bg/85 backdrop-blur-md border-b border-v-border px-4 md:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {/* Mobile Hamburger */}
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-app-bg text-text-h"
            >
              <Menu size={19} />
            </button>

            {/* Re-open Submenu Button (Desktop when collapsed) */}
            {currentSection && !isSubmenuOpen && (
              <button
                onClick={() => setIsSubmenuOpen(true)}
                title={`Show ${currentSection.title} menu`}
                className="hidden lg:flex p-2 rounded-xl bg-app-bg border border-v-border text-text-m hover:text-q-green hover:border-q-green transition-all"
              >
                <PanelLeftOpen size={16} />
              </button>
            )}

            {/* Dynamic Breadcrumb */}
            <div className="flex items-center gap-2 text-xs min-w-0">
              <span className="hidden sm:inline font-bold text-text-m uppercase tracking-wider text-[10px]">
                {breadcrumb.section}
              </span>
              <ChevronRight size={13} className="hidden sm:inline text-text-m/50 shrink-0" />
              <span className="font-black text-text-h truncate">
                {breadcrumb.page}
              </span>
            </div>
          </div>

          {/* Right Quick Actions */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => {
                setCmdOpen(true);
                setCmdQuery('');
                setCmdIndex(0);
              }}
              className="hidden md:flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-app-bg border border-v-border hover:border-q-green/60 text-text-m text-xs font-bold transition-all min-w-[190px] justify-between"
            >
              <span className="flex items-center gap-2">
                <Search size={14} /> Quick jump...
              </span>
              <kbd className="px-1.5 py-0.5 text-[9px] font-black bg-card-bg border border-v-border rounded-md">
                Ctrl K
              </kbd>
            </button>

            <button
              onClick={() => setCmdOpen(true)}
              className="md:hidden p-2 rounded-xl bg-app-bg border border-v-border text-text-m"
              title="Search"
            >
              <Search size={16} />
            </button>

            <button
              onClick={() => navigate('/sales/new')}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-q-green to-[#00C280] hover:brightness-105 text-white font-black text-xs uppercase tracking-wider shadow-md shadow-q-green/20 active:scale-95 transition-all"
            >
              <Plus size={15} strokeWidth={3} />
              <span className="hidden sm:inline">New Bill</span>
            </button>
          </div>
        </header>

        <main className="flex-1 min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

// Micro-labeled Rail Icon Button
const RailButton = ({ active, icon: Icon, label, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    title={label}
    className={`relative w-full py-2 px-1 rounded-2xl flex flex-col items-center justify-center gap-1 transition-all duration-150 ${
      active
        ? 'bg-gradient-to-b from-q-green to-[#00C280] text-white shadow-lg shadow-q-green/25'
        : 'text-[#1E3A31] hover:bg-[#00A36C]/12 hover:text-[#00875A] dark:text-emerald-100/75 dark:hover:bg-white/10 dark:hover:text-white'
    }`}
  >
    <Icon size={19} strokeWidth={active ? 2.5 : 2} />
    <span className={`text-[9px] font-black tracking-wide leading-none ${active ? 'text-white' : 'text-current opacity-85'}`}>
      {label}
    </span>
  </button>
);

export default MainLayout;