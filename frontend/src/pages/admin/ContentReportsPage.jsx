/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import AdminIcon from '../../components/admin/AdminIcon.jsx'
import PageHeader from '../../components/PageHeader.jsx'
import { getContentReports } from '../../api/contentReports.js'
import '../../styles/content-reports.css'

const STATUS_TABS = [
  { key: 'semua', label: 'Semua' },
  { key: 'menunggu', label: 'Menunggu' },
  { key: 'disuspend', label: 'Disuspend' },
  { key: 'ditindak', label: 'Ditindak' },
  { key: 'ditolak', label: 'Ditolak' },
]

const STATUS_LABELS = { menunggu: 'Menunggu', disuspend: 'Disuspend', ditindak: 'Ditindak', ditolak: 'Ditolak' }
const PAGE_SIZE = 6

function normalizeReport(item) {
  const organization = item.organisasi_terlapor?.nama_organisasi || item.organisasi_terlapor?.nama || item.organisasi_terlapor || '-'
  return {
    id: item.id_laporan,
    title: item.judul_konten || 'Konten telah dihapus',
    type: item.jenis_konten === 'portofolio' ? 'Portofolio' : 'Event',
    organization,
    reporters: Number(item.jumlah_pelapor) || 0,
    status: item.status_laporan,
    statusLabel: item.status_label,
    date: item.dibuat_pada ? new Date(item.dibuat_pada).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-'
  }
}

function countFor(reports, status) {
  return status === 'semua' ? reports.length : reports.filter((item) => item.status === status).length
}

function ReportsSkeleton() {
  return <div className="reports-table-wrap" aria-label="Memuat laporan" aria-busy="true"><table className="reports-table"><tbody>{Array.from({ length: 5 }, (_, index) => <tr className="reports-skeleton-row" key={index}><td colSpan="6"><span /><span /><span /></td></tr>)}</tbody></table></div>
}

export default function ContentReportsPage() {
  const [searchParams] = useSearchParams()
  const [activeStatus, setActiveStatus] = useState(() => {
    const initial = searchParams.get('status')
    return STATUS_TABS.some((tab) => tab.key === initial) ? initial : 'semua'
  })
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)

  const loadReports = async () => {
    setLoading(true)
    setError('')
    try {
      const result = await getContentReports()
      const items = Array.isArray(result?.data) ? result.data : []
      setReports(items.map(normalizeReport))
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Daftar laporan gagal dimuat.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadReports() }, [])

  const filteredReports = activeStatus === 'semua' ? reports : reports.filter((item) => item.status === activeStatus)
  const totalPages = Math.max(1, Math.ceil(filteredReports.length / PAGE_SIZE))
  const visibleReports = filteredReports.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const firstItem = filteredReports.length ? (page - 1) * PAGE_SIZE + 1 : 0
  const lastItem = Math.min(page * PAGE_SIZE, filteredReports.length)

  const changeStatus = (status) => {
    setActiveStatus(status)
    setPage(1)
  }

  return <main className="admin-page content-reports-page">
    <PageHeader title="Laporan Konten" breadcrumb={['Admin Panel', 'Laporan Konten']} icon="flag" />
    <nav className="content-reports-tabs" aria-label="Filter status laporan">
      {STATUS_TABS.map((tab) => <button key={tab.key} type="button" className={activeStatus === tab.key ? 'is-active' : ''} onClick={() => changeStatus(tab.key)}>{tab.label} ({countFor(reports, tab.key)})</button>)}
    </nav>
    <section key={activeStatus} className="admin-panel content-reports-panel">
      {loading ? <ReportsSkeleton /> : error ? <div className="reports-empty"><AdminIcon name="warning" size={52} /><h2>Gagal memuat laporan</h2><p>{error}</p><button type="button" onClick={loadReports}>Coba lagi</button></div> : visibleReports.length === 0 ? <div className="reports-empty"><AdminIcon name="folder-special" size={52} /><h2>Belum ada laporan</h2><p>Laporan konten dari organisasi akan muncul di sini.</p></div> : <>
        <div className="reports-table-wrap"><table className="reports-table"><thead><tr><th>KONTEN</th><th>ORGANISASI PEMILIK</th><th>JUMLAH PELAPOR</th><th>STATUS</th><th>TANGGAL LAPORAN</th><th>AKSI</th></tr></thead><tbody>{visibleReports.map((report) => <tr key={report.id}><td><strong>{report.title}</strong><small>{report.type}</small></td><td>{report.organization}</td><td>{report.reporters}</td><td><span className={`report-status report-status--${report.status}`}>{report.statusLabel || STATUS_LABELS[report.status] || report.status}</span></td><td>{report.date}</td><td><Link className="reports-detail-link" to={`/admin/laporan-konten/${report.id}`}>Detail</Link></td></tr>)}</tbody></table></div>
        <div className="reports-pagination"><span>Menampilkan <b>{firstItem}-{lastItem}</b> dari <b>{filteredReports.length}</b> laporan</span><div><button type="button" disabled={page === 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>Sebelumnya</button><span className="reports-page-number">{page}</span><button type="button" disabled={page === totalPages} onClick={() => setPage((current) => Math.min(totalPages, current + 1))}>Berikutnya</button></div></div>
      </>}
    </section>
  </main>
}
