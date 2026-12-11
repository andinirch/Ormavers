import { useState } from 'react'
import { Link } from 'react-router-dom'
import AdminIcon from '../../components/admin/AdminIcon.jsx'
import '../../styles/content-reports.css'

const STATUS_TABS = [
  { key: 'semua', label: 'Semua' },
  { key: 'menunggu', label: 'Menunggu' },
  { key: 'disuspend', label: 'Disuspend' },
  { key: 'ditindak', label: 'Ditindak' },
  { key: 'ditolak', label: 'Ditolak' },
]

const MOCK_REPORTS = [
  { id: 1, title: 'Seminar Nasional Kepemudaan', type: 'Event', organization: 'BEM Universitas Muhammadiyah Malang', reporters: 4, status: 'menunggu', date: '08 Des 2026' },
  { id: 2, title: 'Portofolio Dies Natalis 2025', type: 'Portofolio', organization: 'HMJ Teknik Informatika', reporters: 2, status: 'disuspend', date: '06 Des 2026' },
  { id: 3, title: 'Lomba Kreativitas Mahasiswa', type: 'Event', organization: 'UKM Seni dan Budaya', reporters: 6, status: 'ditindak', date: '02 Des 2026' },
  { id: 4, title: 'Workshop Kepemimpinan', type: 'Event', organization: 'BEM Universitas Muhammadiyah Jember', reporters: 1, status: 'ditolak', date: '29 Nov 2026' },
]

const STATUS_LABELS = { menunggu: 'Menunggu', disuspend: 'Disuspend', ditindak: 'Ditindak', ditolak: 'Ditolak' }
const PAGE_SIZE = 6

function countFor(status) {
  return status === 'semua' ? MOCK_REPORTS.length : MOCK_REPORTS.filter((item) => item.status === status).length
}

function ReportsSkeleton() {
  return <div className="reports-table-wrap" aria-label="Memuat laporan" aria-busy="true"><table className="reports-table"><tbody>{Array.from({ length: 5 }, (_, index) => <tr className="reports-skeleton-row" key={index}><td colSpan="6"><span /><span /><span /></td></tr>)}</tbody></table></div>
}

export default function ContentReportsPage() {
  const [activeStatus, setActiveStatus] = useState('semua')
  const [loading] = useState(false)
  const [page, setPage] = useState(1)
  // TODO: ganti dengan API asli setelah backend tersedia.
  const reports = activeStatus === 'semua' ? MOCK_REPORTS : MOCK_REPORTS.filter((item) => item.status === activeStatus)
  const totalPages = Math.max(1, Math.ceil(reports.length / PAGE_SIZE))
  const visibleReports = reports.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const firstItem = reports.length ? (page - 1) * PAGE_SIZE + 1 : 0
  const lastItem = Math.min(page * PAGE_SIZE, reports.length)

  const changeStatus = (status) => {
    setActiveStatus(status)
    setPage(1)
  }

  return <main className="admin-page content-reports-page">
    <header className="content-reports-heading"><h1>Laporan Konten</h1></header>
    <nav className="content-reports-tabs" aria-label="Filter status laporan">
      {STATUS_TABS.map((tab) => <button key={tab.key} type="button" className={activeStatus === tab.key ? 'is-active' : ''} onClick={() => changeStatus(tab.key)}>{tab.label} ({countFor(tab.key)})</button>)}
    </nav>
    <section className="admin-panel content-reports-panel">
      {loading ? <ReportsSkeleton /> : visibleReports.length === 0 ? <div className="reports-empty"><AdminIcon name="folder-special" size={52} /><h2>Belum ada laporan</h2><p>Laporan konten dari organisasi akan muncul di sini.</p></div> : <>
        <div className="reports-table-wrap"><table className="reports-table"><thead><tr><th>KONTEN</th><th>ORGANISASI PEMILIK</th><th>JUMLAH PELAPOR</th><th>STATUS</th><th>TANGGAL LAPORAN</th><th>AKSI</th></tr></thead><tbody>{visibleReports.map((report) => <tr key={report.id}><td><strong>{report.title}</strong><small>{report.type}</small></td><td>{report.organization}</td><td>{report.reporters}</td><td><span className={`report-status report-status--${report.status}`}>{STATUS_LABELS[report.status]}</span></td><td>{report.date}</td><td><Link className="reports-detail-link" to={`/admin/laporan-konten/${report.id}`}>Detail</Link></td></tr>)}</tbody></table></div>
        <div className="reports-pagination"><span>Menampilkan <b>{firstItem}-{lastItem}</b> dari <b>{reports.length}</b> laporan</span><div><button type="button" disabled={page === 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>Sebelumnya</button><span className="reports-page-number">{page}</span><button type="button" disabled={page === totalPages} onClick={() => setPage((current) => Math.min(totalPages, current + 1))}>Berikutnya</button></div></div>
      </>}
    </section>
  </main>
}
