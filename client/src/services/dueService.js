import api from './api';

export async function listDuesRequest(params = {}) {
  const { data } = await api.get('/dues', { params });
  return data;
}

export async function listOverdueRequest(params = {}) {
  const { data } = await api.get('/dues/overdue', { params });
  return data;
}

export async function listUpcomingRequest(params = {}) {
  const { data } = await api.get('/dues/upcoming', { params });
  return data;
}
