import api from './api';

export async function listStudentsRequest(params = {}) {
  const { data } = await api.get('/students', { params });
  return data;
}

export async function getStudentByIdRequest(id) {
  const { data } = await api.get(`/students/${id}`);
  return data;
}

export async function createStudentRequest(payload) {
  const { data } = await api.post('/students', payload);
  return data;
}

export async function updateStudentRequest(id, payload) {
  const { data } = await api.put(`/students/${id}`, payload);
  return data;
}

export async function deactivateStudentRequest(id, reason = '') {
  const { data } = await api.patch(`/students/${id}/deactivate`, { reason });
  return data;
}
