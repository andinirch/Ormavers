import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Swal from 'sweetalert2'
import AdminIcon from '../../components/admin/AdminIcon.jsx'
import ImageWithFallback from '../../components/ImageWithFallback.jsx'
import PageHeader from '../../components/PageHeader.jsx'
import { getSanctionForm, submitAccountSanction } from '../../api/accountSanctions.js'
import { getOrganizationDetail } from '../../api/orgApi.js'
import { showConfirm, showError } from '../../utils/alerts.js'
import '../../styles/account-sanction.css'



export default function AccountSanctionPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [form, setForm] = useState(null)
  const [organizationDetail, setOrganizationDetail] = useState(null)
  const [level, setLevel] = useState('')
  const [feature, setFeature] = useState('')
  const [duration, setDuration] = useState('')
  const [highAction, setHighAction] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getSanctionForm(id)
      .then((result) => {
        if (!active) return
        const data = result?.data || {}
        setForm(data)

        const organizationId = data.organisasi_terlapor?.id_organisasi
        if (organizationId) {
          getOrganizationDetail(organizationId)
            .then((detail) => {
              if (active) setOrganizationDetail(detail)
            })
            .catch(() => {})
        }

        setLevel(data.opsi_sanksi?.[0]?.tingkat || '')
        setFeature('')
      })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Form sanksi gagal dimuat.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id])

  if (loading) return <main className="admin-page account-sanction-page"><PageHeader title="Beri Sanksi Akun" breadcrumb={['Admin Panel', 'Laporan Konten', 'Beri Sanksi Akun']} icon="shield-check" backTo={`/admin/laporan-konten/${id}`} /><div className="account-sanction-card"><p>Memuat data sanksi...</p></div></main>
  if (!form) return <main className="admin-page account-sanction-page"><PageHeader title="Beri Sanksi Akun" breadcrumb={['Admin Panel', 'Laporan Konten', 'Beri Sanksi Akun']} icon="shield-check" backTo={`/admin/laporan-konten/${id}`} /><div className="account-sanction-card"><p className="account-sanction-error">{error || 'Data form sanksi tidak tersedia.'}</p></div></main>

  const organization = form.organisasi_terlapor || {}
  const options = Array.isArray(form.opsi_sanksi) ? form.opsi_sanksi : []
  const featureOptions = Array.isArray(form.opsi_fitur_dibatasi)
    ? form.opsi_fitur_dibatasi.map((item) => ({ value: item.kode, label: item.label }))
    : []
  const durationList = Array.isArray(form.opsi_jangka_waktu) ? form.opsi_jangka_waktu.map(Number) : []
  const durationMin = durationList.length ? Math.min(...durationList) : 1
  const durationMax = durationList.length ? Math.max(...durationList) : undefined
  const selectedOption = options.find((item) => item.tingkat === level)
  const mediumOption = options.find((item) => item.tingkat === 'sedang')
  const thresholdReached = Boolean(form.memenuhi_ambang_batas)
  const history = form.riwayat_pelanggaran || []

  // Pesan mengikuti validasi server (SanksiService) supaya isian yang kurang jelas disebut.
  const validationMessage = () => {
    if (!level) return 'Tingkat sanksi wajib dipilih (rendah, sedang, atau tinggi)'
    if (level === 'sedang' && !feature.trim()) return 'Fitur yang dibatasi wajib diisi untuk sanksi pembatasan fitur'
    if (level === 'sedang' && (!duration || Number(duration) < 1)) return `Jangka waktu pembatasan fitur harus berupa bilangan bulat antara ${durationMin} sampai ${durationMax ?? 7} hari`
    if (level === 'tinggi' && !highAction) return 'Bentuk sanksi untuk tingkat tinggi harus berupa penangguhan atau penonaktifan'
    return ''
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (submitting) return
    const bentuk = level === 'sedang' ? mediumOption?.bentuk?.[0] : level === 'tinggi' ? highAction : selectedOption?.bentuk?.[0]
    const invalid = validationMessage() || (bentuk ? '' : 'Lengkapi pilihan sanksi sesuai tingkat yang dipilih.')
    setError(invalid)
    if (invalid) return
    const confirmed = await showConfirm({ title: 'Beri sanksi akun?', text: 'Apakah Anda yakin ingin memberikan sanksi ini?', confirmText: 'Ya, beri sanksi' })
    if (!confirmed) return
    setSubmitting(true)
    try {
      const result = await submitAccountSanction(id, { tingkat: level, bentuk, fitur: level === 'sedang' ? feature.trim() : null, jangka_waktu: level === 'sedang' ? Number(duration) : null })
      await Swal.fire({ icon: 'success', title: 'Berhasil', text: result?.message || 'Sanksi berhasil diberikan.', confirmButtonColor: '#2563eb' })
      navigate(`/admin/laporan-konten/${id}`, { replace: true })
    } catch (requestError) {
      const response = requestError.response
      const message = response?.data?.message || 'Sanksi gagal diberikan.'
      // SKPL ORMV-1-41, alternatif flow: ambang batas belum tercapai -> tampilkan pesan, lalu kembali ke detail laporan.
      if (response?.status === 422 && response?.data?.data?.ambang_batas_pelapor != null) {
        await showError(message)
        navigate(`/admin/laporan-konten/${id}`, { replace: true })
        return
      }
      setError(message)
    } finally {
      setSubmitting(false)
    }
  }

  return <main className="admin-page account-sanction-page">
    <PageHeader title="Beri Sanksi Akun" breadcrumb={['Admin Panel', 'Laporan Konten', 'Beri Sanksi Akun']} icon="shield-check" backTo={`/admin/laporan-konten/${id}`} />
    <div className="account-sanction-grid">
      <div className="account-sanction-context">
        <section className="account-sanction-card"><h2>Organisasi Pemilik Konten</h2><div className="account-sanction-org"><span className="account-sanction-logo">
            {organizationDetail?.logo
              ? <ImageWithFallback
                  src={organizationDetail.logo}
                  alt={`Logo ${organization.nama_organisasi || 'organisasi'}`}
                  fallback={<AdminIcon name="image" size={24} />}
                />
              : <AdminIcon name="image" size={24} />}
          </span><div><strong>{organization.nama_organisasi || '-'}</strong><small>{organization.nama_universitas || organization.universitas?.nama_universitas || organizationDetail?.universitas?.nama_universitas || organizationDetail?.university?.nama_universitas || organizationDetail?.university?.name || '-'}</small></div></div></section>
        <section className="account-sanction-card"><div className="account-sanction-card-heading"><h2>Indikator Ambang Batas</h2><span className={`account-sanction-threshold${thresholdReached ? '' : ' account-sanction-threshold--unmet'}`}>{thresholdReached ? `${form.jumlah_pelapor}/${form.ambang_batas_pelapor} Terpenuhi` : 'Belum Terpenuhi'}</span></div><p>Jumlah pelapor: {form.jumlah_pelapor} dari ambang batas {form.ambang_batas_pelapor}</p><div className="account-sanction-progress"><span style={{ width: `${Math.min(100, (form.jumlah_pelapor / Math.max(1, form.ambang_batas_pelapor)) * 100)}%` }} /></div></section>
        <section className="account-sanction-card account-sanction-history"><h2>Riwayat Pelanggaran</h2><div className="account-sanction-timeline">{history.map((item, index) => <article key={item.id_riwayat || index}><span className={`account-sanction-timeline-dot${index === 0 ? ' is-current' : ''}`} /><div><div className="account-sanction-history-meta"><small>{(() => {
  const timestamp = item.dicatat_pada || item.waktu
  if (!timestamp) return '-'

  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return timestamp

  const tanggal = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(date)

  const jam = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'Asia/Jakarta',
  }).format(date)

  return `${tanggal}, ${jam} WIB`
})()}</small><span>{item.tingkat || '-'}</span></div><strong>{item.judul || item.jenis || '-'}</strong><p>{item.keterangan || item.deskripsi || '-'}</p></div></article>)}</div></section>
      </div>
      <form className="account-sanction-card account-sanction-form" onSubmit={handleSubmit}>{!thresholdReached && <div className="account-sanction-banner" role="alert"><strong>Jumlah pelapor belum mencapai ambang batas</strong><p>Diperlukan minimal {Math.max(0, Number(form.ambang_batas_pelapor) - Number(form.jumlah_pelapor))} pelapor lagi sebelum sanksi akun dapat dijatuhkan.</p></div>}<h2>Pilih Tingkat Sanksi</h2><p className="account-sanction-helper">Tentukan tingkat sanksi yang sesuai berdasarkan riwayat pelanggaran dan jumlah laporan.</p><div className="account-sanction-options">{options.map((option) => <label className={`account-sanction-option${level === option.tingkat ? ' is-selected' : ''}`} key={option.tingkat}><input type="radio" name="level" value={option.tingkat} checked={level === option.tingkat} onChange={() => setLevel(option.tingkat)} /><span className="account-sanction-radio" /><span className="account-sanction-option-content"><span className="account-sanction-option-title"><strong>{option.label}</strong><em aria-hidden={level !== option.tingkat}>Dipilih</em></span>{option.tingkat === 'rendah' && <small>Akun wajib mencentang pernyataan pada login berikutnya.</small>}{option.tingkat === 'sedang' && <><small>Pembatasan fitur diterapkan melalui hak akses selama jangka waktu yang ditentukan.</small><div className="account-sanction-fields"><div><label htmlFor="sanction-feature">Pilih fitur yang dibatasi</label><select
  id="sanction-feature"
  disabled={level !== 'sedang'}
  value={feature}
  onChange={(event) => setFeature(event.target.value)}
>
  <option value="">Pilih fitur yang dibatasi</option>
  {featureOptions.map((item) => (
    <option key={item.value} value={item.value}>{item.label}</option>
  ))}
</select></div><div><label htmlFor="sanction-duration">Jangka waktu (dalam hari)</label><input id="sanction-duration" disabled={level !== 'sedang'} type="number" min={durationMin} max={durationMax} value={duration} onChange={(event) => setDuration(event.target.value)} /></div></div></>}{option.tingkat === 'tinggi' && <><small>Akun ditangguhkan atau dinonaktifkan.</small><div className="account-sanction-high-options">{option.bentuk?.map((item) => <label key={item}><input type="radio" name="highAction" value={item} checked={highAction === item} disabled={level !== 'tinggi'} onChange={() => setHighAction(item)} />{item === 'penonaktifan' ? 'Penonaktifan Akun' : 'Penangguhan Sementara'}</label>)}</div></>}</span></label>)}</div>{error && <p className="account-sanction-error" role="alert">{error}</p>}<div className="account-sanction-actions"><Link to={`/admin/laporan-konten/${id}`} className="account-sanction-cancel">Batal</Link><button type="submit" disabled={submitting}>{submitting ? 'Memproses...' : 'Beri Sanksi'}</button></div></form>
    </div>
  </main>
}
