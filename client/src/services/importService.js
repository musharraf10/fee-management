import api from './api';

export async function downloadBlobFile(url, params = {}, fallbackFilename = 'export.xlsx') {
  const response = await api.get(url, {
    params,
    responseType: 'blob',
  });

  const contentDisposition = response.headers?.['content-disposition'] || '';
  const match = contentDisposition.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || fallbackFilename;

  const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = blobUrl;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}

export async function downloadTemplateRequest() {
  await downloadBlobFile('/import/template', {}, 'student-import-template.xlsx');
}

export async function previewImportRequest(file) {
  const formData = new FormData();
  formData.append('file', file);
  const { data } = await api.post('/import/preview', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export async function confirmImportRequest(payload) {
  const { data } = await api.post('/import/confirm', payload);
  return data;
}

export async function getImportHistoryRequest(params = {}) {
  const { data } = await api.get('/import/history', { params });
  return data;
}

export async function exportStudentsRequest(params = {}) {
  await downloadBlobFile('/export/students', params, 'students-export.xlsx');
}

export async function exportPaymentsRequest(params = {}) {
  await downloadBlobFile('/export/payments', params, 'payments-export.xlsx');
}

export async function exportDuesRequest(params = {}) {
  await downloadBlobFile('/export/dues', params, 'pending-dues-export.xlsx');
}

export async function exportMonthlyCollectionRequest(params = {}) {
  await downloadBlobFile('/export/monthly-collection', params, 'monthly-collection-export.xlsx');
}
