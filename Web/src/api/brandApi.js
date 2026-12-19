import api from './axiosInstance';

// Brands
export const getBrands = async () => {
  const res = await api.get('/GetBrands');
  return res.data?.data || [];
};

export const saveBrand = async (formData) => {
  const res = await api.post('/SaveBrand', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data;
};

export const deleteBrand = async (id) => {
  const res = await api.post('/DeleteBrand', { id });
  return res.data;
};

// Models (optionally filter by brandId)
export const getModels = async (brandId = 0) => {
  const res = await api.get('/GetModels', {
    params: brandId ? { brand_id: brandId } : {},
  });
  return res.data?.data || [];
};

export const saveModel = async (payload) => {
  const res = await api.post('/SaveModel', payload);
  return res.data;
};

export const deleteModel = async (id) => {
  const res = await api.post('/DeleteModel', { id });
  return res.data;
};