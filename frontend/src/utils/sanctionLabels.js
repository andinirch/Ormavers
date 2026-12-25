export const SANCTION_STATUS = {
  ditangguhkan: { label: 'Ditangguhkan', className: 'report-status--menunggu' },
  dinonaktifkan: { label: 'Dinonaktifkan', className: 'report-status--ditolak' },
  pembatasan_fitur: { label: 'Pembatasan Fitur', className: 'report-status--ditindak' },
  wajib_pernyataan: { label: 'Wajib Pernyataan', className: 'report-status--menunggu' },
  aktif: { label: 'Aktif', className: 'report-status--selesai' },
}

const toDate = (value, options) => (value ? new Date(value).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', ...options }) : '-')

export const formatShortDate = (value) => toDate(value, { day: '2-digit', month: 'short', year: 'numeric' })

export const formatDateTime = (value) => {
  if (!value) return '-'
  const time = new Date(value).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' })
  return `${toDate(value, { day: 'numeric', month: 'long', year: 'numeric' })} • ${time} WIB`
}
