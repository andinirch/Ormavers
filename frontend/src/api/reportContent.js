import api, { responseData } from './api.js'

export const getReportForm = (jenisKonten, idKonten) =>
  api.get('/organisasi/laporan/form', { params: { jenis_konten: jenisKonten, id_konten: idKonten } }).then(responseData)

export const submitContentReport = (formData) => api.post('/organisasi/laporan', formData).then(responseData)
