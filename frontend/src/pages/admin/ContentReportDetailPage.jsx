import { Link, useParams } from 'react-router-dom'
import { useState } from 'react'
import AdminIcon from '../../components/admin/AdminIcon.jsx'
import '../../styles/content-reports.css'

const MOCK_DETAIL = {
  id: 1,
  title: 'Seminar Nasional Kepemudaan',
  type: 'Event',
  organization: 'BEM Universitas Muhammadiyah Malang',
  tanggalPublikasi: '08 Desember 2026',
  deskripsiLengkap: 'Seminar nasional yang membahas inovasi, kepemimpinan, dan masa depan kampus bersama mahasiswa dari berbagai perguruan tinggi.',
  statusKonten: 'Aktif',
  status: 'menunggu',
  deleted: false,
  reporters: [
    { organization: 'HMJ Teknik Informatika', reason: 'Informasi menyesatkan', description: 'Informasi tanggal dan lokasi pada publikasi tidak sesuai dengan informasi resmi yang diterima organisasi kami.', evidence: '' },
    { organization: 'UKM Seni dan Budaya', reason: 'Konten tidak sesuai', description: 'Konten dianggap tidak sesuai dengan ketentuan publikasi event pada platform.', evidence: '' },
  ],
}

const STATUS_LABELS = { menunggu: 'Menunggu', disuspend: 'Disuspend', ditindak: 'Ditindak', ditolak: 'Ditolak' }

function EvidenceModal({ evidence, onClose }) {
  if (!evidence) return null
  return <div className="report-evidence-backdrop" role="presentation" onClick={onClose}><div className="report-evidence-modal" role="dialog" aria-modal="true" aria-label="Bukti laporan" onClick={(event) => event.stopPropagation()}><button type="button" onClick={onClose} aria-label="Tutup bukti"><AdminIcon name="close" size={20} /></button><img src={evidence} alt="Bukti laporan" /></div></div>
}

export default function ContentReportDetailPage() {
  const { id } = useParams()
  const [evidence, setEvidence] = useState('')
  // TODO: ganti dengan API asli setelah backend tersedia.
  const report = { ...MOCK_DETAIL, id: Number(id) || MOCK_DETAIL.id }
  const isDeleted = report.deleted

  return <main className="admin-page content-report-detail-page">
    <Link className="reports-back-link" to="/admin/laporan-konten"><AdminIcon name="chevron-left" size={14} /> Kembali ke Laporan Konten</Link>
    <div className="content-report-detail-heading"><h1>Detail Laporan</h1>{isDeleted && <span className="report-deleted-badge"><AdminIcon name="trash" size={14} /> Konten Sudah Dihapus</span>}</div>
    <div className="report-detail-grid">
      <section className="admin-panel report-preview-panel"><div className="report-preview-heading"><span>PRATINJAU KONTEN DILAPORKAN</span><span className="report-content-status">{isDeleted ? 'Dihapus' : report.statusKonten}</span></div>{isDeleted ? <div className="report-deleted-preview"><span className="report-deleted-preview__icon"><AdminIcon name="trash" size={30} /></span><h3>{report.title}</h3><p>Konten telah dihapus</p><small>Postingan ini tidak lagi tersedia untuk pratinjau karena telah dihapus dari sistem.</small></div> : <div className="report-content-preview"><div className="report-preview-image"><AdminIcon name="image" size={38} /></div><h3>{report.title}</h3><div className="report-content-meta"><span><AdminIcon name="building" size={14} /> Organisasi Pemilik: <strong>{report.organization}</strong></span><span><AdminIcon name="calendar" size={14} /> Dipublikasikan: <strong>{report.tanggalPublikasi}</strong></span></div><div className="report-content-description"><h4>Ringkasan Deskripsi Konten</h4><p>{report.deskripsiLengkap}</p></div></div>}</section>
      <div className="report-detail-side"><section className="admin-panel report-summary-panel"><h2>Ringkasan Kasus</h2><div className="report-summary-boxes"><div className="report-summary-box"><span>Jumlah Pelapor</span><strong>{report.reporters.length} Organisasi</strong></div><div className="report-summary-box"><span>Status Laporan</span><span className={`report-status report-status--${report.status}`}>{STATUS_LABELS[report.status]}</span></div></div></section><section className="admin-panel report-reporters-panel"><div className="report-panel-title"><h2>Daftar Pelapor</h2><span>{report.reporters.length} Entri</span></div>{report.reporters.map((item, index) => <article className="reporter-item" key={`${item.organization}-${index}`}><div><h3>{item.organization}</h3><strong className="reporter-reason-badge">Alasan: {item.reason}</strong><p><b>Keterangan:</b> {item.description}</p></div><button type="button" disabled={!item.evidence} onClick={() => setEvidence(item.evidence)} aria-label={`Buka bukti dari ${item.organization}`}><AdminIcon name="image" size={16} /></button></article>)}</section></div>
    </div>
    <section className="report-actions-panel"><p>{isDeleted ? 'Tindakan moderasi konten dinonaktifkan karena konten sudah dihapus.' : 'Tindakan moderasi laporan'}</p><div><button type="button" disabled={isDeleted}>Suspend Konten</button><button type="button" disabled={isDeleted}>Konfirmasi Pelanggaran</button><button type="button" disabled={isDeleted || report.status === 'ditolak'}>Tolak Laporan</button><button type="button" disabled={isDeleted}>Hapus Konten</button><button type="button">Beri Sanksi Akun</button></div></section>
    <EvidenceModal evidence={evidence} onClose={() => setEvidence('')} />
  </main>
}
