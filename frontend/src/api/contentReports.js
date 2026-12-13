import api, { responseData } from './api.js'

export const getContentReports = () => api.get('/admin/laporan').then(responseData)
export const getContentReportDetail = (id) => api.get(`/admin/laporan/${id}`).then(responseData)
export const getSuspendConfirmation = (id) => api.get(`/admin/laporan/${id}/konfirmasi-suspend`).then(responseData)
export const suspendContent = (id) => api.post(`/admin/laporan/${id}/suspend`).then(responseData)
export const getViolationConfirmation = (id) => api.get(`/admin/laporan/${id}/konfirmasi-pelanggaran`).then(responseData)
export const confirmViolation = (id) => api.post(`/admin/laporan/${id}/sembunyikan`).then(responseData)
export const getRejectConfirmation = (id) => api.get(`/admin/laporan/${id}/konfirmasi-tolak`).then(responseData)
export const rejectReport = (id) => api.post(`/admin/laporan/${id}/tolak`).then(responseData)
export const getDeleteConfirmation = (id) => api.get(`/admin/laporan/${id}/konfirmasi-hapus`).then(responseData)
export const deleteReportedContent = (id) => api.delete(`/admin/laporan/${id}/hapus`).then(responseData)
