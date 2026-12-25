import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import AdminIcon from '../../components/admin/AdminIcon.jsx'
import ImageWithFallback from '../../components/ImageWithFallback.jsx'
import PageHeader from '../../components/PageHeader.jsx'
import { getSanctionedAccounts } from '../../api/accountSanctions.js'
import { getOrganizationDetail } from '../../api/orgApi.js'
import { SANCTION_STATUS, formatShortDate } from '../../utils/sanctionLabels.js'
import '../../styles/content-reports.css'
import '../../styles/sanctioned-accounts.css'

export default function SanctionedAccountsPage() {
  const [accounts, setAccounts] = useState([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    // Data daftar sanksi tidak memuat logo dan universitas, jadi diambil dari profil tiap organisasi.
    getSanctionedAccounts()
      .then((items) => Promise.all(items.map(async (item) => {
        const organization = await getOrganizationDetail(item.id_organisasi).catch(() => null)
        return {
          ...item,
          logo_url: item.logo_url || organization?.logo,
          nama_universitas: item.nama_universitas || organization?.university?.label || '',
        }
      })))
      .then(setAccounts)
      .catch(() => setError('Daftar akun gagal dimuat.'))
      .finally(() => setLoading(false))
  }, [])

  const keyword = query.trim().toLowerCase()
  const visibleAccounts = accounts.filter((item) => `${item.nama_organisasi} ${item.nama_universitas}`.toLowerCase().includes(keyword))

  return (
    <main className="admin-page content-reports-page sanctioned-accounts-page">
      <PageHeader title="Akun Dikenai Sanksi" subtitle="Daftar akun organisasi mahasiswa yang sedang menjalani pembatasan fitur, penangguhan, atau penonaktifan akun." breadcrumb={['Admin Panel', 'Akun Dikenai Sanksi']} icon="user-x" />
      <section className="admin-panel content-reports-panel">
        <div className="sanctioned-toolbar">
          <div className="admin-input-wrap">
            <AdminIcon name="search" />
            <input type="search" aria-label="Cari akun dikenai sanksi" placeholder="Cari nama organisasi atau universitas..." value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>
          <span>Menampilkan {visibleAccounts.length} organisasi</span>
        </div>
        {loading ? <div className="reports-empty"><p>Memuat akun...</p></div>
          : error ? <div className="reports-empty"><AdminIcon name="warning" size={52} /><h2>Gagal memuat akun</h2><p>{error}</p></div>
            : visibleAccounts.length === 0 ? <div className="reports-empty"><AdminIcon name="user-check" size={52} /><h2>{keyword ? 'Organisasi tidak ditemukan' : 'Tidak ada akun dikenai sanksi'}</h2></div>
              : <div className="reports-table-wrap">
                <table className="reports-table">
                  <thead><tr><th>ORGANISASI</th><th>STATUS AKUN</th><th>FITUR DIBATASI</th><th>SEJAK</th><th>AKSI</th></tr></thead>
                  <tbody>
                    {visibleAccounts.map((account) => {
  const status = ['ditangguhkan', 'dinonaktifkan'].includes(account.status_akun)
    ? account.status_akun
    : account.fitur_dibatasi?.length
      ? 'pembatasan_fitur'
      : account.wajib_pernyataan
        ? 'wajib_pernyataan'
        : 'aktif'

  const statusInfo = SANCTION_STATUS[status]

  return (
    <tr key={account.id_organisasi}>
      <td>
        <div className="sanctioned-org">
          <span className="sanctioned-logo">
            {account.logo_url
              ? <ImageWithFallback src={account.logo_url} alt="" fallback={<AdminIcon name="image" size={20} />} />
              : <AdminIcon name="image" size={20} />}
          </span>
          <div>
            <strong>{account.nama_organisasi}</strong>
            <span>{account.nama_universitas}</span>
          </div>
        </div>
      </td>
      <td>
        <span className={`report-status ${statusInfo?.className || ''}`}>
          {statusInfo?.label || status || '-'}
        </span>
      </td>
      <td>
        {account.fitur_dibatasi?.length
          ? account.fitur_dibatasi.map((item) => item.nama || item.fitur).join(', ')
          : 'Semua Fitur'}
      </td>
      <td>{formatShortDate(account.sejak)}</td>
      <td>
        <Link className="reports-detail-link" to={`/admin/akun-sanksi/${account.id_organisasi}`}>
          Detail
        </Link>
      </td>
    </tr>
  )
})}
                  </tbody>
                </table>
              </div>}
      </section>
    </main>
  )
}
