import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import AdminIcon from '../../components/admin/AdminIcon.jsx'
import { getDashboard } from '../../api/dashboard.js'
import { getOrganizationIdentity } from '../../api/organizationManagement.js'
import { getMyEvents } from '../../api/eventManagement.js'
import { getIncomingInvitations } from '../../api/eventInvitation.js'
import { assetUrl } from '../../api/api.js'
import { parseLocalDateTime, resolveEventStatus } from '../../utils/eventStatus.js'
import '../../styles/admin.css'
import '../../styles/event-management.css'
import '../../styles/organization-dashboard.css'
import { eventPoster, eventStatusLabel } from '../../utils/eventDisplay.js'
import { EventDonutCard, AnggotaStat } from '../../components/dashboard/OrgStatCards.jsx'

function formatDate(value) {
  const date = parseLocalDateTime(value)
  return date ? date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'
}



function DashboardOrganisasiPage() {
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const identity = (await getOrganizationIdentity())?.data ?? {}
        const [eventsResult, invitationsResult] = await Promise.all([
          getMyEvents(),
          getIncomingInvitations({ status: 'menunggu' }),
        ])
        if (!active) return
        const events = Array.isArray(eventsResult?.data) ? eventsResult.data : []
        const now = Date.now()
        const selesai = events.filter((event) => {
          const timestamp = parseLocalDateTime(event.tanggal_event)?.getTime()
          return timestamp != null && timestamp < now
        }).length
        const invitations = Array.isArray(invitationsResult?.data)
          ? invitationsResult.data
          : Array.isArray(invitationsResult?.data?.ajakan)
            ? invitationsResult.data.ajakan
            : []
        setDashboard({
          organisasi_saya: identity,
          event_terbaru: events,
          jumlah_event_dibuat: {
            total: events.length,
            selesai,
            mendatang: Math.max(0, events.length - selesai),
          },
          jumlah_ajakan_menunggu: invitations.length,
          ajakan_terbaru_menunggu: invitations.slice(0, 3),
        })
      } catch {
        if (active) setError('Data dashboard organisasi gagal dimuat.')
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [])

  const identity = dashboard?.organisasi_saya ?? {}
  const events = Array.isArray(dashboard?.event_terbaru) ? dashboard.event_terbaru.slice(0, 4) : []
  const invitations = Array.isArray(dashboard?.ajakan_terbaru_menunggu) ? dashboard.ajakan_terbaru_menunggu : []
  const stats = dashboard?.jumlah_event_dibuat ?? {}
  const periode = (() => { const s = parseLocalDateTime(identity.tanggal_mulai_sk); const e = parseLocalDateTime(identity.tanggal_berakhir_sk); return s && e ? `${s.getFullYear()}/${e.getFullYear()}` : null })()

  return (
    <main className="admin-page organization-dashboard-page">

      {loading ? <div className="admin-empty"><strong>Memuat dashboard...</strong><span>Menarik data organisasi dan event terbaru.</span></div> : error || !dashboard ? <div className="admin-empty"><strong>{error || 'Dashboard tidak tersedia'}</strong><span>Muat ulang halaman untuk mencoba kembali.</span></div> : (
        <>
          <article className="org-hero">
            <div className="org-hero__top">
              <div className="org-hero__top-text">
                <strong>Dashboard Organisasi</strong>
                <span>Ringkasan aktivitas, statistik event, dan status organisasi Anda.</span>
              </div>
              <span className="org-hero__verified">● Organisasi Terverifikasi</span>
            </div>
            <div className="org-hero__body">
              <div className="org-hero__main">
                <div className="org-hero__identity">
                  <div className="org-hero__logo">
                    {identity.logo ? <img src={assetUrl(identity.logo)} alt={`Logo ${identity.nama_organisasi ?? ''}`} /> : <AdminIcon name="building" size={28} />}
                  </div>
                  <div className="org-hero__text">
                    <h2>{identity.nama_organisasi || 'Organisasi'}</h2>
                    <p><AdminIcon name="university" size={15} /> {identity.universitas?.nama_universitas || identity.nama_universitas || '—'}</p>
                  </div>
                </div>
                <div className="org-hero__foot">
                  <span><AdminIcon name="calendar" size={14} /> Periode Kepengurusan {periode ?? '—'}</span>
                  <Link className="org-hero__link" to="/verifikasi/profil-organisasi">Lihat Profil Lengkap →</Link>
                </div>
              </div>
              <AnggotaStat />
            </div>
          </article>

          <div className="org-chart-row org-chart-row--single">
            <EventDonutCard stats={stats} />
          </div>

          <section className="admin-panel">
            <div className="admin-panel-heading"><div><h2>Ajakan dan Undangan Menunggu {dashboard.jumlah_ajakan_menunggu ? <span className="organization-count">{dashboard.jumlah_ajakan_menunggu}</span> : null}</h2><p>Permintaan kolaborasi dan undangan event yang perlu ditinjau.</p></div><Link to="/verifikasi/kelola-event">Lihat Semua</Link></div>
            {invitations.length ? <div className="organization-invitation-list">{invitations.map((item) => <div className="organization-invitation-row" key={item.id_ajakan}><span className="organization-row-icon"><AdminIcon name="building" size={17} /></span><div><strong>{item.nama_organisasi_pengirim || 'Organisasi'}</strong><small>{formatDate(item.dibuat_pada)}</small></div><span className="admin-badge admin-badge--hmj-ukm">{item.jenis === 'kolaborasi' ? 'Kolaborasi' : 'Undangan'}</span><Link className="admin-info-link" to={`/verifikasi/kelola-event/${item.id_event}`}>Lihat</Link></div>)}</div> : <div className="admin-empty organization-dashboard-empty"><strong>Tidak ada ajakan atau undangan menunggu</strong><span>Permintaan baru akan muncul di sini.</span></div>}
          </section>

          <section className="admin-panel">
            <div className="admin-panel-heading"><div><h2>Event Terbaru</h2><p>Event terbaru yang tersedia untuk organisasi Anda.</p></div><Link to="/verifikasi/kelola-event">Lihat Semua Event</Link></div>
            {events.length ? <div className="organization-event-grid">{events.map((event) => <article className="organization-event-card" key={event.id_event || event.id}><div className="organization-event-card__poster">{eventPoster(event) ? <img src={eventPoster(event)} alt="" onError={(e) => { e.currentTarget.style.display = 'none' }} /> : <AdminIcon name="image" size={24} />}</div><div className="organization-event-card__body"><span className={`event-card__pill is-status ${resolveEventStatus(event).className}`}><span className="event-card__pill-dot" aria-hidden="true" /> {eventStatusLabel(resolveEventStatus(event))}</span><h3>{event.judul || 'Event tanpa judul'}</h3><p><AdminIcon name="calendar" size={14} /> {formatDate(event.tanggal_event)}</p><p className="organization-event-card__location"><AdminIcon name="map-pin" size={14} /><span>{event.location_name || event.lokasi || 'Lokasi belum ditentukan'}</span></p><div><Link className="admin-button admin-button--muted" to={`/verifikasi/kelola-event/${event.id_event || event.id}`}>Detail</Link><Link className="admin-button" to={`/verifikasi/kelola-event/${event.id_event || event.id}/edit`}>Kelola</Link></div></div></article>)}</div> : <div className="admin-empty organization-dashboard-empty"><strong>Belum ada event</strong><span>Event terbaru akan muncul setelah organisasi membuatnya.</span></div>}
          </section>
        </>
      )}
    </main>
  )
}

export default DashboardOrganisasiPage
