import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import AdminIcon from '../../components/admin/AdminIcon.jsx'
import PageHeader from '../../components/PageHeader.jsx'
import { getOrganizationIdentity } from '../../api/organizationManagement.js'
import { getMyEvents } from '../../api/eventManagement.js'
import { searchOrganizations } from '../../services/orgApi.js'
import { assetUrl } from '../../api/api.js'
import EventCarousel from '../../components/event/EventCarousel.jsx'
import { resolveEventStatus, parseLocalDateTime } from '../../utils/eventStatus.js'
import '../../styles/admin.css'
import '../../styles/event-management.css'
import '../../styles/bem-dashboard.css'

function toList(result) {
  const data = result?.data
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.event)) return data.event
  return []
}

function posterUrl(poster) {
  const raw = poster?.url || poster?.path_file || ''
  if (!raw) return ''
  if (/^(https?:|data:|blob:)/i.test(raw) || raw.startsWith('/storage/')) return assetUrl(raw)
  return assetUrl(`/storage/${String(raw).replace(/^\/+/, '')}`)
}

function formatTanggal(value) {
  const date = parseLocalDateTime(value)
  if (!date) return '—'
  return date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
}

function periodeTahun(mulai, berakhir) {
  const start = parseLocalDateTime(mulai)
  const end = parseLocalDateTime(berakhir)
  if (!start || !end) return null
  return `${start.getFullYear()}/${end.getFullYear()}`
}

function eventStatusLabel(status) {
  return status.key === 'dibuka' ? 'Pendaftaran Dibuka' : status.label
}

function DashboardBemPage() {
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const identity = (await getOrganizationIdentity())?.data ?? null
        if (cancelled) return
        const universityId = identity?.id_universitas
        const [hmj, ukm, eventsResult] = await Promise.all([
          searchOrganizations({ id_universitas: universityId, jenis_organisasi: 'hmj' }),
          searchOrganizations({ id_universitas: universityId, jenis_organisasi: 'ukm' }),
          getMyEvents(),
        ])
        if (cancelled) return
        const units = [...hmj, ...ukm]
        const events = toList(eventsResult)
        setSummary({
          identity,
          units,
          events,
          jumlahEventDibuat: events.filter((item) => item.peran_organisasi === 'pembuat').length,
        })
        setError(null)
      } catch {
        if (cancelled) return
        setError('Dashboard gagal dimuat dari server.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [])

  const identity = summary?.identity ?? null
  const units = Array.isArray(summary?.units) ? summary.units : []
  const allEvents = Array.isArray(summary?.events) ? summary.events : []
  const events = [...allEvents]
    .sort((a, b) => (parseLocalDateTime(b.tanggal_event)?.getTime() ?? 0) - (parseLocalDateTime(a.tanggal_event)?.getTime() ?? 0))
    .slice(0, 8)
  const periode = identity ? periodeTahun(identity.tanggal_mulai_sk, identity.tanggal_berakhir_sk) : null

  return (
    <main className="admin-page bem-dashboard-page">
      <PageHeader title="Dashboard BEM" subtitle="Ringkasan aktivitas organisasi, unit kerja, dan event kampus." icon="grid" />
      {loading ? (
        <div className="admin-empty"><strong>Memuat dashboard...</strong><span>Menarik ringkasan terbaru dari server.</span></div>
      ) : error || !identity ? (
        <div className="admin-empty"><strong>{error || 'Dashboard tidak tersedia'}</strong><span>Muat ulang halaman untuk mencoba kembali.</span></div>
      ) : (
        <>
          <div className="bem-dashboard-top">
            <article className="admin-panel bem-profile-card">
              <div className="bem-profile-card__logo">
                {identity.logo
                  ? <img src={assetUrl(identity.logo)} alt={`Logo ${identity.nama_organisasi ?? ''}`} />
                  : <AdminIcon name="building" size={26} />}
              </div>
              <div className="bem-profile-card__body">
                <div className="bem-profile-card__heading">
                  <h2>{identity.nama_organisasi}</h2>
                </div>
                <p className="bem-profile-card__meta">
                  <span><AdminIcon name="university" size={15} /> {identity.nama_universitas || '—'}</span>
                  {periode && (
                    <span><AdminIcon name="calendar" size={15} /> Periode Kepengurusan {periode}</span>
                  )}
                </p>
                <Link className="admin-info-link bem-profile-card__link" to="/verifikasi/profil-organisasi">Lihat Profil Lengkap →</Link>
              </div>
            </article>
            <article className="admin-stat-card">
              <span>Jumlah HMJ/UKM</span>
              <strong>{units.length.toLocaleString('id-ID')}</strong>
              <span className="bem-stat-icon bem-stat-icon--indigo"><AdminIcon name="users" size={20} /></span>
            </article>
            <article className="admin-stat-card">
              <span>Jumlah Event Dibuat</span>
              <strong>{(summary?.jumlahEventDibuat ?? 0).toLocaleString('id-ID')}</strong>
              <span className="bem-stat-icon bem-stat-icon--teal"><AdminIcon name="calendar" size={20} /></span>
            </article>
          </div>

          <section className="admin-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>HMJ/UKM di Bawah BEM</h2>
                <p>Unit kerja yang terdaftar di universitas Anda.</p>
              </div>
              <Link to={`/verifikasi/direktori/universitas/${identity.id_universitas}`}>Lihat Semua ({units.length})</Link>
            </div>
            {units.length ? (
              <div className="bem-org-grid">
                {units.slice(0, 4).map((unit) => (
                  <article className="bem-org-card" key={unit.id}>
                    <div className="bem-org-card__logo">
                      {unit.logo ? <img src={unit.logo} alt="" onError={(e) => { e.currentTarget.style.display = 'none' }} /> : <AdminIcon name="users" size={20} />}
                    </div>
                    <div className="bem-org-card__body">
                      <strong title={unit.name}>{unit.name}</strong>
                      <span className={`admin-badge admin-badge--hmj-ukm bem-unit-badge--${String(unit.type).toLowerCase()}`}>{String(unit.type).toLowerCase() === 'hmj' ? 'Himpunan Mahasiswa' : 'Unit Kegiatan Mahasiswa'}</span>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="admin-empty bem-dashboard-empty">
                <strong>Belum ada HMJ/UKM</strong>
                <span>Unit kerja baru akan muncul di sini setelah terdaftar.</span>
              </div>
            )}
          </section>

          <section className="admin-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>Event Terbaru</h2>
                <p>Event terbaru yang dikelola oleh BEM.</p>
              </div>
              <Link to="/verifikasi/kelola-event">Kelola Semua Event</Link>
            </div>
            {events.length ? (
              <EventCarousel>
                {events.map((item) => {
                  const status = resolveEventStatus(item)
                  const poster = posterUrl(item.poster_utama)
                  return (
                    <article className="bem-event-card" key={item.id}>
                      <div className="bem-event-card__poster">
                        {poster ? <img src={poster} alt={item.judul ?? ''} /> : <AdminIcon name="image" size={24} />}
                      </div>
                      <div className="bem-event-card__body">
                        <span className={`event-card__pill is-status ${status.className}`}>
                          <span className="event-card__pill-dot" aria-hidden="true" /> {eventStatusLabel(status)}
                        </span>
                        <h3 className="bem-event-card__title">{item.judul || 'Event tanpa judul'}</h3>
                        <p className="bem-event-card__date">
                          <AdminIcon name="calendar" size={14} /> {formatTanggal(item.tanggal_event)}
                        </p>
                      </div>
                    </article>
                  )
                })}
              </EventCarousel>
            ) : (
              <div className="admin-empty bem-dashboard-empty">
                <strong>Belum ada event</strong>
                <span>Event baru akan muncul di sini setelah dibuat.</span>
              </div>
            )}
          </section>
        </>
      )}
    </main>
  )
}

export default DashboardBemPage
