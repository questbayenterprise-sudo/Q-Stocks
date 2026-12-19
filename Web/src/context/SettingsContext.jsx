import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { getBillingSettings } from '../api/billingApi';

const DEFAULT_SETTINGS = {
  enable_gst: true,
  gst_reg_type: 'REGULAR',        // 'REGULAR' | 'COMPOSITION' | 'UNREGISTERED'
  composition_rate: 1.0,
  turnover_above_5cr: false,
  default_tax_inclusive: true,
  enable_einvoicing: false,
  eway_bill_threshold: 50000,
  invoice_prefix: 'QS',
  reset_fy_yearly: true,
  print_format: 'A4',     // 'THERMAL_58' | 'THERMAL_80' | 'A4' | 'A5'
  show_hsn_on_bill: true,
  show_tax_breakup: true,
  show_fssai_on_bill: true,
  show_upi_qr_on_bill: true,
  show_bank_details: false,
  enable_round_off: true,
  invoice_terms: 'Goods once sold will not be taken back. Subject to local jurisdiction.',
  allow_negative_stock: false,
  allow_item_discount: true,
  allow_bill_discount: true,
  enable_weighing_scale: false,
  auto_whatsapp_share: false,
  enable_service_module: true,
  enable_serial_tracking: true,
  enable_quotations: true,
  enable_exchange_module: true,
  enable_emi_tracking: true,
  enable_loyalty_points: false,
  loyalty_earn_per_100: 1,
  loyalty_point_value: 1,
  enable_shift_closing: true,
  auto_create_install_job: true,
  max_cashier_discount_pct: 5,
  require_mgr_pin_cancel: true,
  require_mgr_pin_price_chg: false,
  enable_salesperson_track: true,
};

const SettingsContext = createContext({
  settings: DEFAULT_SETTINGS,
  loading: false,
  refreshSettings: () => {},
  setSettingsLocal: () => {},
});

export const SettingsProvider = ({ children }) => {
  const [settings, setSettings] = useState(() => {
    const cached = localStorage.getItem('billing_settings');
    return cached ? { ...DEFAULT_SETTINGS, ...JSON.parse(cached) } : DEFAULT_SETTINGS;
  });
  const [loading, setLoading] = useState(false);

  const refreshSettings = useCallback(async (shopId = null) => {
    const user = localStorage.getItem('user');
    if (!user) return;
    setLoading(true);
    try {
      const serverData = await getBillingSettings(shopId);
      if (serverData && Object.keys(serverData).length > 0) {
        const merged = { ...DEFAULT_SETTINGS, ...serverData };
        setSettings(merged);
        localStorage.setItem('billing_settings', JSON.stringify(merged));
      }
    } catch (err) {
      console.error('Billing Settings Sync Error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  const setSettingsLocal = (updated) => {
    const merged = { ...settings, ...updated };
    setSettings(merged);
    localStorage.setItem('billing_settings', JSON.stringify(merged));
  };

  return (
    <SettingsContext.Provider value={{ settings, loading, refreshSettings, setSettingsLocal }}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => useContext(SettingsContext);