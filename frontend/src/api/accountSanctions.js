
import api, { responseData } from './api.js'

function normalizeRestriction(item) {
  return {
    ...item,
    kode: item.kode ?? item.fitur,
    nama: item.nama ?? item.label_fitur ?? item.fitur ?? 'Fitur dibatasi',
    keterangan: item.keterangan ?? (
      item.jangka_waktu != null
        ? `${item.jangka_waktu} hari`
        : ''
    ),
  }
}

function normalizeAccount(item) {
  const restrictions = Array.isArray(item.pembatasan_fitur)
    ? item.pembatasan_fitur.map(normalizeRestriction)
    : []

  return {
    ...item,
    fitur_dibatasi: restrictions,
    sejak: item.sejak
      ?? item.dibuat_pada
      ?? restrictions[0]?.dibuat_pada
      ?? null,
  }
}

function normalizeDetail(result) {
  const data = result?.data ?? result ?? {}

  const restrictions = Array.isArray(data.pembatasan_fitur)
    ? data.pembatasan_fitur
    : Array.isArray(data.fitur_dibatasi)
      ? data.fitur_dibatasi
      : []

  const history = Array.isArray(data.riwayat_pelanggaran)
    ? data.riwayat_pelanggaran
    : Array.isArray(data.riwayat)
      ? data.riwayat
      : []

  const activeSanction = Array.isArray(data.sanksi_aktif)
    ? data.sanksi_aktif[0]
    : null

  const mainRestriction = restrictions[0] ?? null
  const accountStatus = data.status_akun ?? data.akun_organisasi?.status_akun ?? 'aktif'

  const status = ['ditangguhkan', 'dinonaktifkan'].includes(accountStatus)
    ? accountStatus
    : restrictions.length > 0
      ? 'pembatasan_fitur'
      : 'aktif'

  // Penangguhan memakai tanggalnya sendiri; akun yang dinonaktifkan tidak punya tanggal akhir.
  const suspension = accountStatus === 'ditangguhkan'
    ? data.sanksi_aktif?.find((item) => item.bentuk_sanksi === 'penangguhan')
    : null
  const period = accountStatus === 'ditangguhkan'
    ? {
        sejak: suspension?.dibuat_pada,
        berakhir: suspension?.berlaku_sampai ?? data.berlaku_sampai,
        durasi: suspension?.jangka_waktu ?? data.jangka_waktu,
      }
    : status === 'pembatasan_fitur'
      ? { berakhir: mainRestriction?.berlaku_sampai, durasi: mainRestriction?.jangka_waktu }
      : {}

  return {
    ...data,
    status_akun: accountStatus,
    status_sanksi: status,
    wajib_pernyataan: Boolean(
      data.wajib_pernyataan ?? data.akun_organisasi?.wajib_pernyataan
    ),
    bisa_aktifkan_akun: Boolean(
      data.bisa_aktifkan_akun
      ?? ['ditangguhkan', 'dinonaktifkan'].includes(accountStatus)
    ),
    bisa_cabut_pembatasan: Boolean(
      data.bisa_cabut_pembatasan ?? restrictions.length > 0
    ),
    fitur_dibatasi: restrictions.map(normalizeRestriction),
    riwayat: history.map((item) => ({
      ...item,
      id: item.id ?? item.id_riwayat,
      waktu: item.waktu ?? item.dicatat_pada,
      judul: item.judul ?? item.jenis ?? 'Pelanggaran',
      deskripsi: item.deskripsi ?? item.keterangan ?? '-',
    })),
    sejak: data.sejak
      ?? period.sejak
      ?? mainRestriction?.dibuat_pada
      ?? activeSanction?.dibuat_pada
      ?? null,
    berakhir_pada: period.berakhir ?? null,
    durasi_hari: period.durasi ?? null,
    alasan: data.alasan ?? history[0]?.keterangan ?? activeSanction?.alasan ?? '-',
  }
}

export const getSanctionForm = (id) =>
  api.get(`/admin/laporan/${id}/form-sanksi`).then(responseData)

export const submitAccountSanction = (id, data) =>
  api.post(`/admin/laporan/${id}/beri-sanksi`, data).then(responseData)

export const getSanctionedAccounts = () =>
  api.get('/admin/akun-sanksi')
    .then(responseData)
    .then((result) => {
      const payload = result?.data ?? result
      const items = Array.isArray(payload?.items)
        ? payload.items
        : Array.isArray(payload)
          ? payload
          : []

      return items.map(normalizeAccount)
    })

export const getSanctionedAccount = (id) =>
  api.get(`/admin/akun-sanksi/${id}`)
    .then(responseData)
    .then(normalizeDetail)

export const getReactivateConfirmation = (id) =>
  api.get(`/admin/akun-sanksi/${id}/konfirmasi-aktifkan`, {
    params: { aksi: 'aktifkan_akun' },
  }).then(responseData)

export const getLiftRestrictionConfirmation = (id) =>
  api.get(`/admin/akun-sanksi/${id}/konfirmasi-aktifkan`, {
    params: { aksi: 'cabut_pembatasan' },
  }).then(responseData)

export const reactivateAccount = (id) =>
  api.post(`/admin/akun-sanksi/${id}/aktifkan`, {
    aksi: 'aktifkan_akun',
  }).then(responseData).then(normalizeDetail)

export const liftFeatureRestriction = (id) =>
  api.post(`/admin/akun-sanksi/${id}/aktifkan`, {
    aksi: 'cabut_pembatasan',
  }).then(responseData).then(normalizeDetail)
