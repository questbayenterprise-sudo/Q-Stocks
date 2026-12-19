import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Moon, Sun, LogOut, Trash2, ChevronRight, ChevronDown, Check,
  Loader2, Save, Receipt, Printer, Wrench, ShieldCheck, CheckCircle2, Lock
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useSettings } from '../../context/SettingsContext';
import { saveBillingSettings } from '../../api/billingApi';
import { updateSettings } from '../../api/profileApi';

const TABS = [
  { id: 'gst', label: 'GST & Tax', icon: Receipt },
  { id: 'print', label: 'Invoice & Print', icon: Printer },
  { id: 'showroom', label: 'Showroom & Services', icon: Wrench },
  { id: 'controls', label: 'POS & Security', icon: ShieldCheck },
];

const SettingsPage = () => {
  const navigate = useNavigate();
  const { isDarkMode, toggleTheme } = useTheme();
  const { settings, setSettingsLocal } = useSettings();

  const [activeTab, setActiveTab] = useState('gst');
  const [form, setForm] = useState({ ...settings });
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [themeSyncing, setThemeSyncing] = useState(false);

  const user = JSON.parse(localStorage.getItem('user') || '{}');

  useEffect(() => {
    setForm({ ...settings });
  }, [settings]);

  const updateField = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const handleSaveSettings = async () => {
    setSaving(true);
    try {
      const res = await saveBillingSettings(form);
      setSettingsLocal(form);
      setSavedToast(true);
      if (res?.prefix_locked) {
        // Refresh from server in case locked prefix was restored
        updateField('prefix_locked', true);
      }
      setTimeout(() => setSavedToast(false), 2500);
    } catch (err) {
      alert('Failed to save billing settings');
    } finally {
      setSaving(false);
    }
  };

  const handleThemeToggle = async () => {
    toggleTheme();
    if (user?.id) {
      setThemeSyncing(true);
      try {
        await updateSettings({
          user_id: user.id.toString(),
          themes: !isDarkMode ? 'dark' : 'light',
        });
      } finally {
        setThemeSyncing(false);
      }
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate('/', { replace: true });
  };

  return (
    <div className="min-h-screen bg-app-bg p-4 md:p-10 pb-28 transition-colors duration-300">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <h1 className="text-3xl font-black text-text-h tracking-tight">
            Settings
          </h1>

          <button
            onClick={handleSaveSettings}
            disabled={saving}
            className="bg-q-green hover:bg-q-green-dark text-white px-6 py-3.5 rounded-2xl font-black text-xs tracking-widest uppercase shadow-lg shadow-q-green/20 flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50"
          >
            {saving ? <Loader2 size={18} className="animate-spin" /> : savedToast ? <CheckCircle2 size={18} /> : <Save size={18} />}
            <span>{savedToast ? 'SAVED!' : 'SAVE CONFIGURATION'}</span>
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-8 bg-card-bg p-2 rounded-3xl border border-v-border">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center justify-center gap-2 py-3 px-4 rounded-2xl text-xs font-black uppercase tracking-wider transition-all ${
                  active
                    ? 'bg-q-green text-white shadow-md shadow-q-green/20'
                    : 'text-text-m hover:bg-app-bg'
                }`}
              >
                <Icon size={16} />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: GST & TAX */}
        {activeTab === 'gst' && (
          <div className="space-y-6">
            <Section label="GST Registration & Tax Rules">
              <ToggleTile
                label="Enable GST Billing"
                subLabel="Turn ON for GST tax calculation & GSTR-1/3B reporting"
                value={form.enable_gst}
                onToggle={() => updateField('enable_gst', !form.enable_gst)}
              />

              {form.enable_gst && (
                <>
                  <SelectTile
                    label="GST Registration Type"
                    subLabel="Composition bills print as 'Bill of Supply' without collecting tax"
                    value={form.gst_reg_type}
                    onChange={(v) => updateField('gst_reg_type', v)}
                    options={[
                      { value: 'REGULAR', label: 'Regular GST Dealer', tag: 'Tax Invoice' },
                      { value: 'COMPOSITION', label: 'Composition Scheme', tag: 'Bill of Supply' },
                      { value: 'UNREGISTERED', label: 'Unregistered Dealer', tag: 'Retail Bill' },
                    ]}
                  />
                  <ToggleTile
                    label="Annual Turnover Above ₹5 Crore"
                    subLabel="Enforces mandatory 6-digit HSN/SAC on all invoices & E-Invoicing"
                    value={form.turnover_above_5cr}
                    onToggle={() => updateField('turnover_above_5cr', !form.turnover_above_5cr)}
                  />
                  <ToggleTile
                    label="Tax-Inclusive Pricing (MRP Mode)"
                    subLabel="ON = Selling price includes GST | OFF = GST added extra"
                    value={form.default_tax_inclusive}
                    onToggle={() => updateField('default_tax_inclusive', !form.default_tax_inclusive)}
                  />
                  <ToggleTile
                    label="Enable E-Invoicing (IRN + Signed QR)"
                    subLabel="Generate IRN via IRP portal for B2B invoices"
                    value={form.enable_einvoicing}
                    onToggle={() => updateField('enable_einvoicing', !form.enable_einvoicing)}
                  />
                  <InputTile
                    label="E-Way Bill Threshold (₹)"
                    subLabel="Trigger E-Way alert when single invoice exceeds this value"
                    type="number"
                    value={form.eway_bill_threshold}
                    onChange={(v) => updateField('eway_bill_threshold', Number(v))}
                  />
                </>
              )}
            </Section>
          </div>
        )}

        {/* TAB 2: INVOICE & PRINT */}
        {activeTab === 'print' && (
          <div className="space-y-6">
            <Section label="Invoice Numbering & Print Layout">
              <InputTile
                label="Invoice Number Prefix"
                subLabel={
                  form.prefix_locked
                    ? 'Locked for current Financial Year because invoices already exist'
                    : 'Rule 46: Total invoice ref stays within 16 characters (e.g. QS/26-27/0001)'
                }
                value={form.invoice_prefix}
                maxLength={6}
                disabled={Boolean(form.prefix_locked)}
                locked={Boolean(form.prefix_locked)}
                onChange={(v) => updateField('invoice_prefix', v.toUpperCase())}
              />
              <ToggleTile
                label="Reset Counter Every Financial Year (April 1)"
                subLabel="Automatically resets sequence to 0001 on new FY"
                value={form.reset_fy_yearly}
                onToggle={() => updateField('reset_fy_yearly', !form.reset_fy_yearly)}
              />
              <SelectTile
                label="Default Print Format"
                subLabel="Choose layout for counter receipts or showroom A4 bills"
                value={form.print_format}
                onChange={(v) => updateField('print_format', v)}
                options={[
                  { value: 'THERMAL_80', label: '80mm Thermal POS Receipt', tag: 'POS' },
                  { value: 'THERMAL_58', label: '58mm Mini Thermal Receipt', tag: 'Mini' },
                  { value: 'A4', label: 'A4 Full GST Tax Invoice', tag: 'A4' },
                  { value: 'A5', label: 'A5 Half-Page Invoice', tag: 'A5' },
                ]}
              />
              <ToggleTile
                label="Show HSN / SAC Column on Bill"
                subLabel="Print Goods HSN and Service SAC codes per line item"
                value={form.show_hsn_on_bill}
                onToggle={() => updateField('show_hsn_on_bill', !form.show_hsn_on_bill)}
              />
              <ToggleTile
                label="Show CGST / SGST / IGST Breakup Table"
                subLabel="Display tax summary table at bottom of invoice"
                value={form.show_tax_breakup}
                onToggle={() => updateField('show_tax_breakup', !form.show_tax_breakup)}
              />
              <ToggleTile
                label="Show FSSAI / License No on Bill"
                subLabel="Print branch FSSAI or trade license number in bill header"
                value={form.show_fssai_on_bill}
                onToggle={() => updateField('show_fssai_on_bill', !form.show_fssai_on_bill)}
              />
              <ToggleTile
                label="Print Dynamic UPI Payment QR Code"
                subLabel="Embeds branch UPI QR with exact net payable amount"
                value={form.show_upi_qr_on_bill}
                onToggle={() => updateField('show_upi_qr_on_bill', !form.show_upi_qr_on_bill)}
              />
              <ToggleTile
                label="Auto Round-Off Grand Total"
                subLabel="Round invoice payable amount to nearest ₹1"
                value={form.enable_round_off}
                onToggle={() => updateField('enable_round_off', !form.enable_round_off)}
              />
              <div className="p-6">
                <label className="text-[10px] font-black text-text-m uppercase tracking-widest">
                  Invoice Terms &amp; Conditions
                </label>
                <textarea
                  rows={2}
                  value={form.invoice_terms}
                  onChange={(e) => updateField('invoice_terms', e.target.value)}
                  className="mt-2 w-full p-4 bg-app-bg border border-v-border rounded-2xl text-sm text-text-h outline-none focus:border-q-green"
                />
              </div>
            </Section>
          </div>
        )}

        {/* TAB 3: SHOWROOM & SERVICES */}
        {activeTab === 'showroom' && (
          <div className="space-y-6">
            <Section label="Showroom Sales & Service Center Modules">
              <ToggleTile
                label="Enable Service Job Cards & AMC Module"
                subLabel="Track repairs, technician assignments, SAC 9987 billing & AMC visits"
                value={form.enable_service_module}
                onToggle={() => updateField('enable_service_module', !form.enable_service_module)}
              />
              <ToggleTile
                label="Auto-Create Installation Job on Sale"
                subLabel="Automatically schedule installation ticket when appliance is billed"
                value={form.auto_create_install_job}
                onToggle={() => updateField('auto_create_install_job', !form.auto_create_install_job)}
              />
              <ToggleTile
                label="Enable Serial Number / IMEI / Warranty Tracking"
                subLabel="Require serial/IMEI scan at POS for serialized showroom products"
                value={form.enable_serial_tracking}
                onToggle={() => updateField('enable_serial_tracking', !form.enable_serial_tracking)}
              />
              <ToggleTile
                label="Enable Quotations & Advance Bookings"
                subLabel="Create estimates/proforma invoices & convert directly to Tax Invoice"
                value={form.enable_quotations}
                onToggle={() => updateField('enable_quotations', !form.enable_quotations)}
              />
              <ToggleTile
                label="Enable Exchange / Trade-In Offers"
                subLabel="Deduct old item buyback value directly on new showroom invoices"
                value={form.enable_exchange_module}
                onToggle={() => updateField('enable_exchange_module', !form.enable_exchange_module)}
              />
              <ToggleTile
                label="Enable EMI & Financer Tracking"
                subLabel="Capture Bajaj Finserv / HDFC / Card EMI loan details on checkout"
                value={form.enable_emi_tracking}
                onToggle={() => updateField('enable_emi_tracking', !form.enable_emi_tracking)}
              />
              <ToggleTile
                label="Track Salesperson / Executive per Invoice"
                subLabel="Attribute sales & compute staff incentives"
                value={form.enable_salesperson_track}
                onToggle={() => updateField('enable_salesperson_track', !form.enable_salesperson_track)}
              />
              <ToggleTile
                label="Enable Customer Loyalty Points"
                subLabel="Reward repeat showroom customers with redeemable points"
                value={form.enable_loyalty_points}
                onToggle={() => updateField('enable_loyalty_points', !form.enable_loyalty_points)}
              />
            </Section>
          </div>
        )}

        {/* TAB 4: POS, CONTROLS & ACCOUNT */}
        {activeTab === 'controls' && (
          <div className="space-y-8">
            <Section label="POS Rules & Maker-Checker Governance">
              <ToggleTile
                label="Allow Negative Stock Billing"
                subLabel="OFF = Block sale if branch stock is 0"
                value={form.allow_negative_stock}
                onToggle={() => updateField('allow_negative_stock', !form.allow_negative_stock)}
              />
              <ToggleTile
                label="Enable Cashier Shift & Day-End Z-Report"
                subLabel="Require opening cash & physical cash reconciliation on shift close"
                value={form.enable_shift_closing}
                onToggle={() => updateField('enable_shift_closing', !form.enable_shift_closing)}
              />
              <InputTile
                label="Max Cashier Discount Limit (%)"
                subLabel="Discounts above this percentage require Manager PIN approval"
                type="number"
                value={form.max_cashier_discount_pct}
                onChange={(v) => updateField('max_cashier_discount_pct', Number(v))}
              />
              <ToggleTile
                label="Require Manager PIN to Cancel Invoice"
                subLabel="Prevents unauthorized bill cancellations"
                value={form.require_mgr_pin_cancel}
                onToggle={() => updateField('require_mgr_pin_cancel', !form.require_mgr_pin_cancel)}
              />
              <ToggleTile
                label="Lock Item Selling Price at POS"
                subLabel="Cashiers cannot manually lower catalog base price without PIN"
                value={form.require_mgr_pin_price_chg}
                onToggle={() => updateField('require_mgr_pin_price_chg', !form.require_mgr_pin_price_chg)}
              />
            </Section>

            <Section label="Appearance & Account">
              <ToggleTile
                icon={isDarkMode ? <Moon size={20} /> : <Sun size={20} />}
                label={themeSyncing ? 'Dark Mode (Syncing...)' : 'Dark Mode'}
                subLabel="Adjust the interface for low-light environments"
                value={isDarkMode}
                onToggle={handleThemeToggle}
              />
              <NavTile
                icon={<Trash2 className="text-red-500" size={20} />}
                label="Deactivate Account"
                subLabel="Permanently revoke your access to this shop"
                isDestructive
                onClick={() => navigate('/settings/delete')}
              />
            </Section>

            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-3 p-5 bg-card-bg border border-v-border text-red-500 font-black rounded-3xl hover:bg-red-500/5 transition-all shadow-sm active:scale-[0.98]"
            >
              <LogOut size={20} /> LOGOUT FROM SYSTEM
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// --- Reusable Sub-Components ---
const Section = ({ label, children }) => (
  <div className="space-y-3">
    <p className="ml-4 text-[10px] font-black text-text-m uppercase tracking-[0.2em]">{label}</p>
    <div className="bg-card-bg rounded-[2.5rem] border border-v-border shadow-sm divide-y divide-v-border">
      {children}
    </div>
  </div>
);

const ToggleTile = ({ icon, label, subLabel, value, onToggle }) => (
  <div className="flex items-center justify-between p-6 hover:bg-app-bg/40 first:rounded-t-[2.5rem] last:rounded-b-[2.5rem] transition-colors gap-4">
    <div className="flex items-center gap-4">
      {icon && (
        <div className={`p-3 rounded-2xl ${value ? 'bg-q-green/20 text-q-green' : 'bg-app-bg text-text-m'}`}>
          {icon}
        </div>
      )}
      <div>
        <p className="font-bold text-text-h leading-tight">{label}</p>
        <p className="text-xs text-text-m mt-0.5">{subLabel}</p>
      </div>
    </div>
    <button
      type="button"
      onClick={onToggle}
      className={`w-14 h-7 shrink-0 rounded-full transition-all relative shadow-inner ${
        value ? 'bg-q-green' : 'bg-slate-300 dark:bg-slate-700'
      }`}
    >
      <div
        className={`absolute top-1 w-5 h-5 bg-white rounded-full shadow-md transition-all duration-300 ${
          value ? 'left-8' : 'left-1'
        }`}
      />
    </button>
  </div>
);

// --- REDESIGNED CUSTOM ENTERPRISE DROPDOWN ---
const SelectTile = ({ label, subLabel, value, onChange, options }) => {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef(null);

  const selectedOption = options.find((o) => o.value === value) || options[0];

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between p-6 gap-4 first:rounded-t-[2.5rem] last:rounded-b-[2.5rem]">
      <div>
        <p className="font-bold text-text-h leading-tight">{label}</p>
        <p className="text-xs text-text-m mt-0.5">{subLabel}</p>
      </div>

      <div ref={dropdownRef} className="relative w-full sm:w-72">
        {/* Trigger Button */}
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className={`w-full flex items-center justify-between gap-3 px-4 py-3.5 bg-app-bg rounded-2xl border-2 text-left transition-all ${
            open
              ? 'border-q-green ring-4 ring-q-green/10 shadow-sm'
              : 'border-v-border hover:border-q-green/50'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {selectedOption?.tag && (
              <span className="shrink-0 px-2 py-0.5 rounded-lg bg-q-green/15 text-q-green text-[10px] font-black uppercase tracking-wider">
                {selectedOption.tag}
              </span>
            )}
            <span className="text-xs font-black text-text-h truncate">
              {selectedOption?.label}
            </span>
          </div>

          <ChevronDown
            size={16}
            className={`shrink-0 text-text-m transition-transform duration-200 ${
              open ? 'rotate-180 text-q-green' : ''
            }`}
          />
        </button>

        {/* Custom Floating Menu */}
        {open && (
          <div className="absolute right-0 mt-2 w-full bg-card-bg border border-v-border rounded-2xl shadow-2xl shadow-slate-900/15 p-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-left transition-all ${
                    isSelected
                      ? 'bg-q-green/12 text-q-green'
                      : 'text-text-h hover:bg-app-bg'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {opt.tag && (
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider ${
                          isSelected
                            ? 'bg-q-green text-white'
                            : 'bg-app-bg text-text-m border border-v-border'
                        }`}
                      >
                        {opt.tag}
                      </span>
                    )}
                    <span className="text-xs font-bold truncate">{opt.label}</span>
                  </div>

                  {isSelected && <Check size={15} className="shrink-0 text-q-green" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

const InputTile = ({ label, subLabel, value, onChange, type = 'text', maxLength, disabled, locked }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between p-6 gap-4 first:rounded-t-[2.5rem] last:rounded-b-[2.5rem]">
    <div>
      <div className="flex items-center gap-2">
        <p className="font-bold text-text-h leading-tight">{label}</p>
        {locked && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-600 text-[9px] font-black uppercase">
            <Lock size={10} /> FY Locked
          </span>
        )}
      </div>
      <p className="text-xs text-text-m mt-0.5">{subLabel}</p>
    </div>
    <input
      type={type}
      maxLength={maxLength}
      disabled={disabled}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full sm:w-44 p-3 bg-app-bg border border-v-border rounded-2xl text-sm font-black text-text-h text-center outline-none focus:border-q-green disabled:opacity-60 disabled:cursor-not-allowed"
    />
  </div>
);

const NavTile = ({ icon, label, subLabel, onClick, isDestructive }) => (
  <button
    onClick={onClick}
    className="w-full flex items-center justify-between p-6 hover:bg-app-bg/50 first:rounded-t-[2.5rem] last:rounded-b-[2.5rem] transition-colors group"
  >
    <div className="flex items-center gap-4">
      <div className={`p-3 rounded-2xl ${isDestructive ? 'bg-red-500/10' : 'bg-app-bg text-text-m'}`}>
        {icon}
      </div>
      <div className="text-left">
        <p className={`font-bold leading-tight ${isDestructive ? 'text-red-500' : 'text-text-h'}`}>{label}</p>
        <p className="text-xs text-text-m mt-0.5">{subLabel}</p>
      </div>
    </div>
    <ChevronRight size={18} className="text-text-m group-hover:translate-x-1 transition-transform" />
  </button>
);

export default SettingsPage;