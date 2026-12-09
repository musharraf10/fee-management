import api from './api';

export async function listPaymentsRequest(params = {}) {
  const { data } = await api.get('/payments', { params });
  return data;
}

export async function createPaymentRequest(payload) {
  const { data } = await api.post('/payments', payload, {
    headers: payload.idempotencyKey
      ? { 'Idempotency-Key': payload.idempotencyKey }
      : undefined,
  });
  return data;
}

export async function getPaymentByIdRequest(id) {
  const { data } = await api.get(`/payments/${id}`);
  return data;
}

export async function reversePaymentRequest(id, reason) {
  const { data } = await api.post(`/payments/${id}/reverse`, { reason });
  return data;
}

export async function getStudentFinancialStatementRequest(studentId) {
  const { data } = await api.get(`/payments/student/${studentId}`);
  return data;
}
