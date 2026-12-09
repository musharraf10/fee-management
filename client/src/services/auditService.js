import api from './api';

export async function listAuditLogsRequest(params = {}) {
  const { data } = await api.get('/audit-logs', { params });
  return data;
}

export async function getAuditLogByIdRequest(id) {
  const { data } = await api.get(`/audit-logs/${id}`);
  return data;
}
