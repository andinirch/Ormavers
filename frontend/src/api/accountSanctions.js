import api, { responseData } from './api.js'

function normalizeAccount(item) {
  return {
    ...item,
    fitur_dibatasi: item.fitur_dibatasi ?? item.pembatasan_fitur ?? [],
    sejak: item.sejak ?? item.dibuat_pada ?? null,
  }
}

function normalizeDetail(result) {
  const data = result?.data ?? result
  return {
    ...data,
    fitur_dibatasi: data?.fitur_dibatasi ?? data?.pembatasan_fitur ?? [],
    sejak: data?.sejak ?? data?.dibuat_pada ?? null,
  }
}

export const getSanctionForm = (id) => api.get(`/admin/laporan/${id}/form-sanksi`).then(responseData)
export const submitAccountSanction = (id, data) => api.post(`/admin/laporan/${id}/beri-sanksi`, data).then(responseData)

export const getSanctionedAccounts = () => api.get('/admin/akun-sanksi').then(responseData)
.then((result) => (Array.isArray(result?.data) ? result.data : []).map(normalizeAccount))

export const getSanctionedAccount = (id) => api.get(`/admin/akun-sanksi/${id}`).then(responseData).then((result) => normalizeDetail(result))

export const getReactivateConfirmation = (id) => api.get(`/admin/akun-sanksi/${id}/konfirmasi-aktifkan`, { params: { aksi: 'aktifkan_akun' } }).then(responseData)

export const getLiftRestrictionConfirmation = (id) => api.get(`/admin/akun-sanksi/${id}/konfirmasi-aktifkan`, { params: { aksi: 'cabut_pembatasan' } }).then(responseData)

export const reactivateAccount = (id) => api.post(`/admin/akun-sanksi/${id}/aktifkan`, { aksi: 'aktifkan_akun' }).then(responseData).then((result) => normalizeDetail(result))

export const liftFeatureRestriction = (id) => api.post(`/admin/akun-sanksi/${id}/aktifkan`, { aksi: 'cabut_pembatasan' }).then(responseData).then((result) => normalizeDetail(result))
