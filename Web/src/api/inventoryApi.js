import api from './axiosInstance';

export const getIncomeHistory = async () => {
  const res = await api.get('/GetIncomeHistory');
  return res.data.data || [];
};

export const saveIncome = async (data) => {
  const res = await api.post('/SaveIncome', data);
  return res.data;
};

export const getStocks = async () => {
  const res = await api.get('/GetStocks');
  return res.data.data || [];
};

export const updateStock = async (data) => {
  const res = await api.post('/UpdateStock', data);
  return res.data;
};
export const getPendingPayments = async () => {
  const res = await api.post('/GetPendingPayments');
  return res.data.data || [];
};
// Add deleteStock if not already there

// Add this to your api/inventoryApi.js
export const deleteStock = async (shopId, productId) => {
  const response = await api.post('/DeleteStock', { 
    shop_id: parseInt(shopId), 
    product_id: parseInt(productId) 
  });
  return response.data;
};