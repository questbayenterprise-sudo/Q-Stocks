import api from './axiosInstance';

export const getJobCards = async (shopId = 0, status = '') => {
  const res = await api.get('/GetJobCards', {
    params: { shop_id: shopId, status }
  });
  return res.data?.data || [];
};

export const saveJobCard = async (payload) => {
  const res = await api.post('/SaveJobCard', payload);
  return res.data;
};

export const updateJobCardStatus = async (payload) => {
  const res = await api.post('/UpdateJobCardStatus', payload);
  return res.data;
};

export const getAmcContracts = async () => {
  const res = await api.get('/GetAmcContracts');
  return res.data?.data || [];
};