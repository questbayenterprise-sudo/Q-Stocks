import api from './axiosInstance';

// Fetch global + shop-specific billing settings
export const getBillingSettings = async (shopId = null) => {
  const res = await api.get('/GetBillingSettings', {
    params: shopId ? { shop_id: shopId } : {}
  });
  return res.data?.data || {};
};

// Save billing settings (global or per-shop)
export const saveBillingSettings = async (payload) => {
  const res = await api.post('/SaveBillingSettings', payload);
  return res.data;
};

// Fetch available IN_STOCK Serial/IMEI numbers for a product in a branch
export const getAvailableSerials = async (shopId, productId) => {
  const res = await api.get('/GetAvailableSerials', {
    params: { shop_id: shopId, product_id: productId }
  });
  return res.data?.data || [];
};

// Verify Manager PIN for high discount / invoice cancellation / price override
export const verifyManagerPin = async (pin, shopId) => {
  const res = await api.post('/VerifyManagerPin', { pin, shop_id: shopId });
  return res.data;
};

// Validate promo coupon
export const validateCoupon = async (code, billAmount) => {
  const res = await api.post('/ValidateCoupon', { code, bill_amount: billAmount });
  return res.data;
};

// Get active open cashier shift for current user
export const getActiveShift = async (shopId, userId) => {
  const res = await api.get('/GetActiveShift', {
    params: { shop_id: shopId, user_id: userId }
  });
  return res.data?.data || null;
};

// Create enterprise GST invoice (Goods + Services + Serials + Exchange + EMI + Split Payments)
export const createEnterpriseSale = async (payload) => {
  const res = await api.post('/CreateEnterpriseSale', payload);
  return res.data;
};
// Add one or more Serial / Chassis / IMEI numbers to branch stock
export const addProductSerials = async (shopId, productId, serials) => {
  const res = await api.post('/AddProductSerials', {
    shop_id: Number(shopId),
    product_id: Number(productId),
    serials, // array of strings
  });
  return res.data;
};