import api from './api';

export async function getSettingsRequest() {
  const { data } = await api.get('/settings');
  return data;
}

export async function updateSettingsRequest(payload) {
  const { data } = await api.put('/settings', payload);
  return data;
}
