import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import AdminIcon from '../../components/admin/AdminIcon.jsx'
import PageHeader from '../../components/PageHeader.jsx'
import { getContentReports } from '../../api/contentReports.js'
import { listBemRegistrations } from '../../api/verifikasi.js'
import { getSanctionedAccounts } from '../../api/accountSanctions.js'
import '../../styles/content-reports.css'

const STATUS_CARDS = [
  { key: 'menunggu', label: 'Menunggu' },
  { key: 'disuspend', label: 'Disuspend' },
  { key: 'ditindak', label: 'Ditindak' },
  { key: 'ditolak', label: 'Ditolak' },
]

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
}

function DashboardAdministratorPage() {
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([getContentReports(), listBemRegistrations(), getSanctionedAccounts()])
      .then(([reportsResult, bemResult, sanctioned]) => {
        if (cancelled) return
        const reports = Array.isArray(reportsResult?.data) ? reportsResult.data : []
        const registrations = Array.isArray(bemResult?.data?.pendaftaran) ? bemResult.data.pendaftaran : []
        const perStatus = { menunggu: 0, disuspend: 0, ditindak: 0, ditolak: 0 }
        reports.forEach((item) => {
          if (Object.hasOwn(perStatus, item.status_laporan)) perStatus[item.status_laporan] += 1
        })
        perStatus.total = reports.length
        setSummary({
          laporan_per_status: perStatus,
          akun_dikenai_sanksi: Array.isArray(sanctioned) ? sanctioned.length : 0,
          lima_laporan_menunggu: reports
            .filter((item) => item.status_laporan === 'menunggu')
            .sort((a, b) => new Date(b.dibuat_pada ?? 0) - new Date(a.dibuat_pada ?? 0))
            .slice(0, 5),
          lima_pendaftaran_bem_menunggu: [...registrations]
            .sort((a, b) => new Date(b.tanggal_pendaftaran ?? 0) - new Date(a.tanggal_pendaftaran ?? 0))
            .slice(0, 5),
          pendaftaran_bem_menunggu: registrations.length,
        })
        setError(null)
      })
      .catch(() => {
        if (cancelled) return
        setError('Dashboard gagal dimuat dari server.')
      })
      .finally(() => {
        if (cancelled) return
        setLoading(false)
      })
    return () => { cancelled = true }
  }, [])

  const pendingRegistrations = Number(summary?.pendaftaran_bem_menunggu) || 0
  const sanctionedAccounts = Number(summary?.akun_dikenai_sanksi) || 0
  const reportsPerStatus = summary?.laporan_per_status ?? {}
  const pendingReports = Array.isArray(summary?.lima_laporan_menunggu) ? summary.lima_laporan_menunggu : []
  const pendingBemRegistrations = Array.isArray(summary?.lima_pendaftaran_bem_menunggu) ? summary.lima_pendaftaran_bem_menunggu : []

  return (
    <main className="admin-page admin-dashboard-page">
      <PageHeader title="Dashboard Administrator" subtitle="Ringkasan aktivitas verifikasi organisasi, sanksi akun, dan status laporan konten ORMAVERS." icon="grid" />
      {loading ? (
        <div className="admin-empty"><strong>Memuat dashboard...</strong><span>Menarik ringkasan terbaru dari server.</span></div>
      ) : error || !summary ? (
        <div className="admin-empty"><strong>{error || 'Dashboard tidak tersedia'}</strong><span>Muat ulang halaman untuk mencoba kembali.</span></div>
      ) : (
        <>
          <div className="admin-summary-grid admin-summary-grid--two">
            <article className="admin-summary">
              <div>
                <span>Pendaftaran BEM Menunggu</span>
                <strong>{pendingRegistrations.toLocaleString('id-ID')}</strong>
              </div>
              <span className="admin-stat-icon" aria-hidden="true"><AdminIcon name="shield" size={20} /></span>
                <Link className="admin-info-link" to="/admin/verifikasi-bem">Tinjau →</Link>
            </article>
            <article className="admin-summary">
              <div>
                <span>Akun Dikenai Sanksi</span>
                <strong>{sanctionedAccounts.toLocaleString('id-ID')}</strong>
              </div>
              <span className="admin-stat-icon" aria-hidden="true"><AdminIcon name="user-x" size={20} /></span>
                <Link className="admin-info-link" to="/admin/akun-sanksi">Lihat Detail →</Link>
            </article>
          </div>
          <section className="admin-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>Laporan per Status</h2>
                <p>Distribusi laporan konten berdasarkan status moderasi.</p>
              </div>
              <Link className="admin-button" to="/admin/laporan-konten">Buka Laporan Konten</Link>
            </div>
            <div className="admin-summary-grid admin-summary-grid--four admin-dashboard-status">
              {STATUS_CARDS.map((card) => (
                <article className={`admin-stat-card admin-stat-card--${card.key}`} key={card.key}>
                  <div>
                    <span className={`report-status report-status--${card.key}`}>{card.label}</span>
                    <strong>{(Number(reportsPerStatus[card.key]) || 0).toLocaleString('id-ID')}</strong>
                    <Link className="admin-info-link" to={`/admin/laporan-konten?status=${card.key}`}>Lihat daftar</Link>
                  </div>
                </article>
              ))}
            </div>
          </section>
          <div className="admin-dashboard-grid">
            <section className="admin-panel">
              <div className="admin-panel-heading">
                <div>
                  <h2>Laporan Menunggu Terbaru</h2>
                  <p>Laporan konten berstatus menunggu tinjauan.</p>
                </div>
                <Link to="/admin/laporan-konten?status=menunggu">Lihat Semua</Link>
              </div>
              {pendingReports.length ? (
                <div className="admin-table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Konten</th>
                        <th>Organisasi Pemilik</th>
                        <th>Pelapor</th>
                        <th>Tanggal</th>
                        <th>Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pendingReports.map((item) => (
                        <tr key={item.id_laporan}>
                          <td>
                            <div className="admin-chip-list">
                              <strong>{item.judul_konten || 'Konten telah dihapus'}</strong>
                              <span className="admin-chip">{item.jenis_konten === 'portofolio' ? 'Portofolio' : 'Event'}</span>
                            </div>
                          </td>
                          <td>{item.organisasi_terlapor?.nama_organisasi || '—'}</td>
                          <td>{Number(item.jumlah_pelapor) || 0}</td>
                          <td>{formatDate(item.dibuat_pada)}</td>
                          <td><Link className="reports-detail-link" to={`/admin/laporan-konten/${item.id_laporan}`}>Detail</Link></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="admin-empty"><strong>Belum ada laporan menunggu</strong><span>Laporan baru akan muncul di sini setelah masuk.</span></div>
              )}
            </section>
            <section className="admin-panel">
              <div className="admin-panel-heading">
                <div>
                  <h2>Pendaftaran BEM Menunggu</h2>
                  <p>Pendaftaran BEM yang menunggu verifikasi.</p>
                </div>
                <Link to="/admin/verifikasi-bem">Lihat Semua</Link>
              </div>
              {pendingBemRegistrations.length ? (
                <div className="admin-table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Nama BEM</th>
                        <th>Universitas</th>
                        <th>Tanggal Daftar</th>
                        <th>Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pendingBemRegistrations.map((item) => (
                        <tr key={item.id_pendaftaran_organisasi}>
                          <td><strong>{item.nama_organisasi}</strong></td>
                          <td>{item.nama_universitas || '—'}</td>
                          <td>{formatDate(item.tanggal_pendaftaran)}</td>
                          <td><Link className="reports-detail-link" to="/admin/verifikasi-bem">Tinjau</Link></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="admin-empty"><strong>Belum ada pendaftaran BEM</strong><span>Pendaftaran baru akan muncul di sini setelah masuk.</span></div>
              )}
            </section>
          </div>
        </>
      )}
    </main>
  )
}
export default DashboardAdministratorPage
