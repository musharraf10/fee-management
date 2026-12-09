import api from './api';

export async function listFeesRequest(params = {}) {
  const { data } = await api.get('/fees', { params });
  return data;
}

export async function generateFeesRequest(payload) {
  const { data } = await api.post('/fees/generate', payload);
  return data;
}

export async function getFeeByIdRequest(id) {
  const { data } = await api.get(`/fees/${id}`);
  return data;
}

export async function getStudentFeesRequest(studentId) {
  const { data } = await api.get(`/fees/student/${studentId}`);
  return data;
}

export async function updateFeeRecordRequest(id, payload) {
  const { data } = await api.put(`/fees/${id}`, payload);
  return data;
}
