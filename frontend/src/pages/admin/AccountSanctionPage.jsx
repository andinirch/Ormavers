import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import AdminIcon from '../../components/admin/AdminIcon.jsx'
import PageHeader from '../../components/PageHeader.jsx'
import '../../styles/account-sanction.css'

const VIOLATION_HISTORY = [
  { date: '12 Januari 2025', level: 'Rendah', title: 'Peringatan Tertulis & Pembinaan', description: 'Konten promosi acara tidak mencantumkan identitas panitia resmi.' },
  { date: '04 November 2024', level: 'Sedang', title: 'Pembatasan Fitur Publikasi (7 Hari)', description: 'Penggunaan tautan eksternal yang tidak terverifikasi pada deskripsi kegiatan.' },
  { date: '19 Agustus 2024', level: 'Rendah', title: 'Pernyataan Tidak Mengulangi', description: 'Duplikasi unggahan pengumuman kolaborasi lintas kampus.' },
]

const FEATURE_OPTIONS = ['Publikasi Acara & Konten', 'Profil Organisasi', 'Portofolio']

export default function AccountSanctionPage() {
  const { id } = useParams()
  const [level, setLevel] = useState('sedang')
  const [feature, setFeature] = useState(FEATURE_OPTIONS[0])
  const [duration, setDuration] = useState('14')
  const [highAction, setHighAction] = useState('')
  const [notice, setNotice] = useState('')

  const handleSubmit = (event) => {
    event.preventDefault()
    setNotice('Sanksi siap diterapkan setelah endpoint backend tersedia.')
  }

  return (
    <main className="admin-page account-sanction-page">
      <PageHeader title="Beri Sanksi Akun" breadcrumb={['Admin Panel', 'Laporan Konten', 'Beri Sanksi Akun']} icon="shield-check" backTo={`/admin/laporan-konten/${id}`} />
      <div className="account-sanction-grid">
        <div className="account-sanction-context">
          <section className="account-sanction-card">
            <h2>Organisasi Pemilik Konten</h2>
            <div className="account-sanction-org"><span className="account-sanction-logo"><AdminIcon name="image" size={24} /></span><div><strong>BEM UMG</strong><span className="account-sanction-status">Dalam Peninjauan</span><small>Universitas Muhammadiyah Gresik</small></div></div>
          </section>
          <section className="account-sanction-card">
            <div className="account-sanction-card-heading"><h2>Indikator Ambang Batas</h2><span className="account-sanction-threshold">3/3 Terpenuhi</span></div>
            <p>Jumlah pelapor: 3 dari ambang batas 3</p><div className="account-sanction-progress"><span /></div>
          </section>
          <section className="account-sanction-card account-sanction-history"><h2>Riwayat Pelanggaran</h2><div className="account-sanction-timeline">{VIOLATION_HISTORY.map((item, index) => <article key={`${item.date}-${index}`}><span className={`account-sanction-timeline-dot${index === 0 ? ' is-current' : ''}`} /><div><div className="account-sanction-history-meta"><small>{item.date}</small><span>{item.level}</span></div><strong>{item.title}</strong><p>{item.description}</p></div></article>)}</div></section>
        </div>
        <form className="account-sanction-card account-sanction-form" onSubmit={handleSubmit}>
          <h2>Pilih Tingkat Sanksi</h2><p className="account-sanction-helper">Tentukan tingkat sanksi yang sesuai berdasarkan riwayat pelanggaran dan jumlah laporan.</p>
          <div className="account-sanction-options">
            <label className={`account-sanction-option${level === 'rendah' ? ' is-selected' : ''}`}><input type="radio" name="level" value="rendah" checked={level === 'rendah'} onChange={() => setLevel('rendah')} /><span className="account-sanction-radio" /><span className="account-sanction-option-content"><span className="account-sanction-option-title"><strong>Rendah</strong>{level === 'rendah' && <em>Dipilih</em>}</span><small>Akun ditandai wajib mencentang pernyataan pada login berikutnya.</small></span></label>
            <label className={`account-sanction-option${level === 'sedang' ? ' is-selected' : ''}`}><input type="radio" name="level" value="sedang" checked={level === 'sedang'} onChange={() => setLevel('sedang')} /><span className="account-sanction-radio" /><span className="account-sanction-option-content"><span className="account-sanction-option-title"><strong>Sedang</strong>{level === 'sedang' && <em>Dipilih</em>}</span><small>Pembatasan fitur diterapkan melalui hak akses selama jangka waktu yang ditentukan.</small><div className="account-sanction-fields"><div><label htmlFor="sanction-feature">Pilih fitur yang dibatasi</label><select id="sanction-feature" disabled={level !== 'sedang'} value={feature} onChange={(event) => setFeature(event.target.value)}>{FEATURE_OPTIONS.map((item) => <option key={item}>{item}</option>)}</select></div><div><label htmlFor="sanction-duration">Jangka waktu (dalam hari)</label><input id="sanction-duration" disabled={level !== 'sedang'} type="number" min="1" value={duration} onChange={(event) => setDuration(event.target.value)} /></div></div></span></label>
            <label className={`account-sanction-option${level === 'tinggi' ? ' is-selected' : ''}`}><input type="radio" name="level" value="tinggi" checked={level === 'tinggi'} onChange={() => setLevel('tinggi')} /><span className="account-sanction-radio" /><span className="account-sanction-option-content"><span className="account-sanction-option-title"><strong>Tinggi</strong>{level === 'tinggi' && <em>Dipilih</em>}</span><small>Akun ditangguhkan atau dinonaktifkan.</small><div className="account-sanction-high-options"><label htmlFor="sanction-suspend"><input id="sanction-suspend" type="radio" name="highAction" value="ditangguhkan" checked={highAction === 'ditangguhkan'} disabled={level !== 'tinggi'} onChange={() => setHighAction('ditangguhkan')} />Penangguhan Sementara</label><label htmlFor="sanction-deactivate"><input id="sanction-deactivate" type="radio" name="highAction" value="nonaktif" checked={highAction === 'nonaktif'} disabled={level !== 'tinggi'} onChange={() => setHighAction('nonaktif')} />Penonaktifan Permanen</label></div></span></label>
          </div>
          {notice && <p className="account-sanction-notice" role="status">{notice}</p>}
          <div className="account-sanction-actions"><Link to={`/admin/laporan-konten/${id}`} className="account-sanction-cancel">Batal</Link><button type="submit">Beri Sanksi</button></div>
        </form>
      </div>
    </main>
  )
}
