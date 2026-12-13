import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import AdminIcon from '../../components/admin/AdminIcon.jsx'
import PageHeader from '../../components/PageHeader.jsx'
import { getProfile } from '../../api/profile.js'
import { getExploredEvents } from '../../api/eventExploration.js'
import { assetUrl } from '../../api/api.js'
import { getOrganizationDetail } from '../../services/orgApi.js'
import { parseLocalDateTime, resolveEventStatus } from '../../utils/eventStatus.js'
import '../../styles/admin.css'
import '../../styles/event-management.css'
import '../../styles/organization-dashboard.css'

function formatDateTime(value) {
  const date = parseLocalDateTime(value)
  if (!date) return '—'
  const tanggal = date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
  const jam = String(value).split(/[ T]/)[1]
  return jam ? `${tanggal} • ${jam.slice(0, 5)} WIB` : tanggal
}

function periodeTahun(mulai, berakhir) {
  const start = parseLocalDateTime(mulai)
  const end = parseLocalDateTime(berakhir)
  return start && end ? `${start.getFullYear()}/${end.getFullYear()}` : null
}

const JENIS_LABEL = { hmj: 'Himpunan Mahasiswa Jurusan', ukm: 'Unit Kegiatan Mahasiswa', bem: 'Badan Eksekutif Mahasiswa' }
function jenisLabel(value) {
  return JENIS_LABEL[String(value ?? '').toLowerCase()] || value || 'Organisasi'
}

function eventPoster(event) {
  const poster = event.poster || event.poster_utama
  const raw = typeof poster === 'string' ? poster : poster?.url || poster?.path_file || ''
  if (!raw) return ''
  if (/^https?:/i.test(raw)) return assetUrl(raw)
  return assetUrl(String(raw).startsWith('/storage/') ? raw : `/storage/${String(raw).replace(/^\/+/, '')}`)
}

function eventStatusLabel(status) {
  return status.key === 'dibuka' ? 'Pendaftaran Dibuka' : status.label
}

function DashboardAnggotaPage() {
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const [profileResult, eventsResult] = await Promise.all([
          getProfile(),
          getExploredEvents({ per_page: 4 }),
        ])
        if (!active) return
        const profile = profileResult?.data ?? profileResult ?? {}
        const rawOrganizations = Array.isArray(profile.organisasi_diikuti) ? profile.organisasi_diikuti : []
        const organizations = await Promise.all(rawOrganizations.map(async (item) => {
          try {
            const detail = await getOrganizationDetail(item.id_organisasi)
            return { ...item, logo: detail?.logo || '', nama_universitas: detail?.university?.label || '', id_universitas: detail?.university?.value ?? null, tanggal_mulai_sk: detail?.tanggal_mulai_sk, tanggal_berakhir_sk: detail?.tanggal_berakhir_sk }
          } catch {
            return item
          }
        }))
        const events = Array.isArray(eventsResult?.data) ? eventsResult.data : []
        setDashboard({ organisasi_saya: organizations, event_terbaru: events })
      } catch {
        if (active) setError('Data dashboard anggota gagal dimuat.')
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [])

  const organizations = Array.isArray(dashboard?.organisasi_saya) ? dashboard.organisasi_saya : []
  const events = Array.isArray(dashboard?.event_terbaru) ? dashboard.event_terbaru.slice(0, 4) : []
  const organization = organizations[0]
  const periode = organization ? periodeTahun(organization.tanggal_mulai_sk, organization.tanggal_berakhir_sk) : null

  return (
    <main className="admin-page member-dashboard-page">
      <PageHeader title="Dashboard Anggota" subtitle="Pantau keanggotaan organisasi dan temukan event terbaru di sekitar kampus Anda." icon="grid" />
      {loading ? <div className="admin-empty"><strong>Memuat dashboard...</strong><span>Menarik data keanggotaan dan event terbaru.</span></div> : error || !dashboard ? <div className="admin-empty"><strong>{error || 'Dashboard tidak tersedia'}</strong><span>Muat ulang halaman untuk mencoba kembali.</span></div> : (
        <>
          <section className="member-section member-organization-panel">
            <div className="member-section__heading"><h2>Organisasi Saya</h2></div>
            {organization ? (
              <article className="member-organization-card">
                <div className="member-organization-card__logo">{organization.logo ? <img src={assetUrl(organization.logo)} alt={`Logo ${organization.nama_organisasi}`} /> : <AdminIcon name="building" size={28} />}</div>
                <div className="member-organization-card__body">
                  <div className="member-organization-card__title"><h3>{organization.nama_organisasi}</h3></div>
                  <p>{organization.nama_universitas || '—'}</p>
                  <p>{jenisLabel(organization.jenis_organisasi)}{periode ? ` • Periode ${periode}` : ''}</p>
                </div>
                <Link className="member-organization-card__action" to={`/direktori/universitas/${organization.id_universitas}/organisasi/${organization.id_organisasi}`}>Lihat Detail Organisasi</Link>
              </article>
            ) : <div className="admin-empty member-dashboard-empty"><strong>Belum ada organisasi</strong><span>Organisasi yang disetujui akan muncul di sini.</span></div>}
          </section>
          <section className="member-section">
            <div className="member-section__heading member-section__heading--row"><h2>Event Terbaru</h2><Link to="/jelajah-event">Lihat Semua Event</Link></div>
            {events.length ? <div className="member-event-grid">{events.map((event) => (
              <article className="member-event-card" key={event.id_event || event.id}>
                <div className="member-event-card__poster">{eventPoster(event) ? <img src={eventPoster(event)} alt="" onError={(e) => { e.currentTarget.style.display = 'none' }} /> : <AdminIcon name="image" size={24} />}</div>
                <div className="member-event-card__body">
                  <div className="member-event-card__meta"><span className={`event-card__pill is-status ${resolveEventStatus(event).className}`}><span className="event-card__pill-dot" aria-hidden="true" /> {eventStatusLabel(resolveEventStatus(event))}</span><span className="member-event-card__scope">{event.jangkauan === 'multi_universitas' ? 'Umum' : 'Internal'}</span></div>
                  <h3>{event.judul || 'Event tanpa judul'}</h3>
                  <p className="member-event-card__date"><AdminIcon name="calendar" size={14} /> {formatDateTime(event.tanggal_event)}</p>
                  {event.organisasi?.nama_organisasi ? <p className="member-event-card__organizer">Diselenggarakan oleh {event.organisasi.nama_organisasi}</p> : null}
                  <div className="member-event-card__footer"><Link className="member-event-card__action" to={`/jelajah-event/${event.id_event || event.id}`}>Lihat Detail</Link></div>
                </div>
              </article>
            ))}</div> : <div className="admin-empty member-dashboard-empty"><strong>Belum ada event</strong><span>Event yang sesuai dengan organisasi dan kampus Anda akan muncul di sini.</span></div>}
          </section>
        </>
      )}
    </main>
  )
}

export default DashboardAnggotaPage
