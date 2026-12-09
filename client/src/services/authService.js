import api from './api';

export async function loginRequest(credentials) {
  const { data } = await api.post('/auth/login', credentials);
  return data;
}

export async function logoutRequest() {
  const { data } = await api.post('/auth/logout');
  return data;
}

export async function getMeRequest() {
  const { data } = await api.get('/auth/me');
  return data;
}

export async function listUsersRequest() {
  const { data } = await api.get('/auth/users');
  return data;
}

export async function createUserRequest(payload) {
  const { data } = await api.post('/auth/users', payload);
  return data;
}

export async function updateUserStatusRequest(id, isActive) {
  const { data } = await api.patch(`/auth/users/${id}/status`, { isActive });
  return data;
}
