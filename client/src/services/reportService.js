import api from './api';

export async function getDashboardStatsRequest() {
  const { data } = await api.get('/reports/dashboard');
  return data;
}

export async function getDailyReportRequest(params = {}) {
  const { data } = await api.get('/reports/daily', { params });
  return data;
}

export async function getMonthlyReportRequest(params = {}) {
  const { data } = await api.get('/reports/monthly', { params });
  return data;
}

export async function getOutstandingReportRequest(params = {}) {
  const { data } = await api.get('/reports/outstanding', { params });
  return data;
}

export async function getOverdueReportRequest(params = {}) {
  const { data } = await api.get('/reports/overdue', { params });
  return data;
}

export async function getPaymentMethodReportRequest(params = {}) {
  const { data } = await api.get('/reports/payment-methods', { params });
  return data;
}

export async function getReversedPaymentsReportRequest(params = {}) {
  const { data } = await api.get('/reports/reversed', { params });
  return data;
}

export async function getStudentReportRequest(studentId) {
  const { data } = await api.get(`/reports/student/${studentId}`);
  return data;
}
