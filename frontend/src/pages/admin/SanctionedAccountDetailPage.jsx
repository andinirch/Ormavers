import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Swal from 'sweetalert2'
import AdminIcon from '../../components/admin/AdminIcon.jsx'
import ImageWithFallback from '../../components/ImageWithFallback.jsx'
import PageHeader from '../../components/PageHeader.jsx'
import { getLiftRestrictionConfirmation, getReactivateConfirmation, getSanctionedAccount, liftFeatureRestriction, reactivateAccount } from '../../api/accountSanctions.js'
import { getOrganizationDetail } from '../../api/orgApi.js'
import { SANCTION_STATUS, formatDateTime, formatShortDate } from '../../utils/sanctionLabels.js'
import '../../styles/content-reports.css'
import '../../styles/sanctioned-accounts.css'

const LEVELS = {
  tinggi: { label: 'Tinggi', className: 'sanctioned-level--tinggi' },
  sedang: { label: 'Sedang', className: 'report-status--ditindak' },
  rendah: { label: 'Rendah', className: 'report-status--menunggu' },
}

const FEATURE_ICONS = { ajak_kolaborasi: 'user-group', kolaborasi_undangan: 'user-group' }

const REACTIVATE_ACTION = {
  button: 'Aktifkan Kembali Akun',
  title: 'Aktifkan kembali akun?',
  text: 'Akun wajib mencentang pernyataan saat login berikutnya',
  success: 'Akun berhasil diaktifkan kembali.',
  run: reactivateAccount,
}

const LIFT_ACTION = {
  button: 'Cabut pembatasan fitur',
  title: 'Cabut pembatasan fitur?',
  text: 'Pembatasan fitur pada akun ini akan dicabut.',
  success: 'Pembatasan fitur berhasil dicabut.',
  run: liftFeatureRestriction,
}

export default function SanctionedAccountDetailPage() {
  const { id } = useParams()
  const [account, setAccount] = useState(null)
  const [organization, setOrganization] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')

  useEffect(() => {
    // Data sanksi tidak memuat universitas dan logo, jadi diambil dari profil organisasi.
    Promise.all([getSanctionedAccount(id), getOrganizationDetail(id).catch(() => null)])
      .then(([accountData, organizationData]) => {
        setAccount(accountData)
        setOrganization(organizationData)
      })
      .catch(() => setError('Akun tidak ditemukan.'))
      .finally(() => setLoading(false))
  }, [id])

  if (loading) return <main className="admin-page content-report-detail-page sanctioned-loading"><div className="reports-empty"><p>Memuat detail akun...</p></div></main>
  if (error || !account) return <main className="admin-page content-report-detail-page"><div className="reports-empty"><h2>Detail akun gagal dimuat</h2><p>{error}</p><Link className="reports-detail-link" to="/admin/akun-sanksi">Kembali ke Akun Dikenai Sanksi</Link></div></main>

  const status = SANCTION_STATUS[account.status_sanksi] ?? SANCTION_STATUS.aktif
  const isActive = account.status_sanksi === 'aktif'
  const isRestricted = account.status_sanksi === 'pembatasan_fitur'
  const restrictedFeatures = Array.isArray(account.fitur_dibatasi) ? account.fitur_dibatasi : []
  const violationHistory = Array.isArray(account.riwayat) ? account.riwayat : []
  const action = isRestricted ? LIFT_ACTION : REACTIVATE_ACTION
  const logo = account.logo_url || organization?.logo
  const university = account.nama_universitas || organization?.university?.label

  const closeConfirm = () => {
    if (submitting) return
    setConfirmOpen(false)
    setSubmitError('')
  }

  const handleOpenConfirm = async () => {
    setSubmitError('')
    setSubmitting(true)
    try {
      const confirmation = isRestricted
        ? await getLiftRestrictionConfirmation(account.id_organisasi)
        : await getReactivateConfirmation(account.id_organisasi)
      const message = confirmation?.data?.pesan_konfirmasi
      if (!message) throw new Error('Pesan konfirmasi tidak tersedia dari backend.')
      setConfirmOpen(true)
      setSubmitError('')
      setAccount((current) => ({ ...current, confirmationMessage: message }))
    } catch (requestError) {
      setSubmitError(requestError.response?.data?.message || requestError.message || 'Konfirmasi tindakan gagal.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleConfirm = async () => {
    setSubmitting(true)
    setSubmitError('')
    try {
      const updated = await action.run(account.id_organisasi)
      setAccount(updated)
      setConfirmOpen(false)
      await Swal.fire({ icon: 'success', title: 'Berhasil', text: action.success, confirmButtonColor: '#2563eb' })
    } catch (requestError) {
      setSubmitError(requestError.response?.data?.message || 'Tindakan gagal. Silakan coba lagi.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="admin-page content-report-detail-page sanctioned-detail-page">
      <PageHeader
        title="Detail Akun Sanksi"
        breadcrumb={['Admin Panel', 'Akun Dikenai Sanksi', 'Detail']}
        icon="user-x"
        action={<Link className="page-header-back-btn" to="/admin/akun-sanksi">&larr; Kembali ke Akun Dikenai Sanksi</Link>}
      />

      <div className="sanctioned-grid">
        <div className="sanctioned-column">
          <section className="admin-card sanctioned-card">
            <div className="sanctioned-org sanctioned-org--large">
              <span className="sanctioned-logo">{logo ? <ImageWithFallback src={logo} alt="" fallback={<AdminIcon name="image" size={24} />} /> : <AdminIcon name="image" size={24} />}</span>
              <div><h2>{account.nama_organisasi}</h2><span>{university || 'Universitas tidak tersedia'}</span></div>
              <span className={`report-status ${status?.className}`}>{status?.label}</span>
            </div>
            {!isActive && <>
              <div className="sanctioned-info">
                <h3>MASA BERLAKU SANKSI</h3>
                <p>{account.berakhir_pada ? `${formatShortDate(account.sejak)} – ${formatShortDate(account.berakhir_pada)} (${account.durasi_hari} Hari)` : `Sejak ${formatShortDate(account.sejak)}`}</p>
                <h3>ALASAN</h3>
                <p>{account.alasan}</p>
              </div>
              <button type="button" className="sanctioned-primary" onClick={handleOpenConfirm} disabled={submitting}><AdminIcon name="check-circle" size={16} />{action.button}</button>
            </>}
          </section>

          {isRestricted && (
            <section className="admin-card sanctioned-card">
              <div className="sanctioned-card-heading"><h2>Daftar Fitur yang Dibatasi</h2><span>{restrictedFeatures.length} Fitur</span></div>
              <ul className="sanctioned-features">
                {restrictedFeatures.map((feature, index) => (
                  <li key={feature.id_pembatasan ?? feature.kode ?? index}>
                    <AdminIcon name={FEATURE_ICONS[feature.kode] || 'lock'} size={18} />
                    <div><strong>{feature.nama}</strong><small>{feature.keterangan}</small></div>
                    <span className="report-status report-status--menunggu">Nonaktif</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <section className="admin-card sanctioned-card">
          <div className="sanctioned-card-heading">
            <div><h2>Linimasa Riwayat Pelanggaran</h2><p>Catatan pelanggaran dan tindakan moderasi terhadap akun {account.nama_organisasi}</p></div>
          </div>
          <ol className="sanctioned-timeline">
            {violationHistory.map((item, index) => (
              <li key={item.id ?? index}>
                <article>
                  <div className="sanctioned-entry-meta"><small>{formatDateTime(item.waktu)}</small><span className={`report-status ${LEVELS[item.tingkat]?.className}`}>{LEVELS[item.tingkat]?.label}</span></div>
                  <h3>{item.judul}</h3>
                  <p>{item.deskripsi}</p>
                </article>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {confirmOpen && (
        <div className="report-action-modal-backdrop" role="presentation" onClick={closeConfirm}>
          <div className="report-action-modal" role="dialog" aria-modal="true" aria-labelledby="sanction-confirm-title" onClick={(event) => event.stopPropagation()}>
            <h2 id="sanction-confirm-title">{action.title}</h2>
            {submitError && <p className="report-action-modal__error" role="alert">{submitError}</p>}
            <p>{account.confirmationMessage || action.text}</p>
            <div className="report-action-modal__actions">
              <button type="button" disabled={submitting} onClick={closeConfirm}>Batal</button>
              <button type="button" disabled={submitting} onClick={handleConfirm}>{submitting ? 'Memproses...' : 'Konfirmasi'}</button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
