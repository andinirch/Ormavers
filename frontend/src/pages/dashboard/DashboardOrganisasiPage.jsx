import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import AdminIcon from '../../components/admin/AdminIcon.jsx'
import { getOrganizationIdentity } from '../../api/organizationManagement.js'
import { getMyEvents } from '../../api/eventManagement.js'
import { getIncomingInvitations } from '../../api/eventInvitation.js'
import { getExploredEvent, getExploredEvents } from '../../api/eventExploration.js'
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
        const [eventsResult, exploredResult, invitationsResult] = await Promise.all([
          getMyEvents(),
          getExploredEvents(),
          getIncomingInvitations({ status: 'menunggu' }),
        ])
        // Daftar Jelajah Event tidak memuat lokasi, jadi diambil dari detail tiap event yang ditampilkan.
        const latest = await Promise.all(
          (Array.isArray(exploredResult?.data) ? exploredResult.data : []).slice(0, 4).map((event) =>
            getExploredEvent(event.id)
              .then((detail) => ({ ...event, location_name: detail?.data?.location_name }))
              .catch(() => ({ ...event, location_name: '—' })),
          ),
        )
        if (!active) return
        const events = Array.isArray(eventsResult?.data) ? eventsResult.data : []
        const dibuat = events.filter((event) => event.peran_organisasi === 'pembuat')
        const selesai = dibuat.filter((event) => resolveEventStatus(event).key === 'selesai').length
        const invitations = Array.isArray(invitationsResult?.data)
          ? invitationsResult.data
          : Array.isArray(invitationsResult?.data?.ajakan)
            ? invitationsResult.data.ajakan
            : []
        setDashboard({
          organisasi_saya: identity,
          event_terbaru: latest,
          jumlah_event_dibuat: {
            total: dibuat.length,
            selesai,
            mendatang: dibuat.length - selesai,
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
  const events = Array.isArray(dashboard?.event_terbaru) ? dashboard.event_terbaru : []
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
            {invitations.length ? <div className="organization-invitation-list">{invitations.map((item) => <div className="organization-invitation-row" key={item.id}><span className="organization-row-icon"><AdminIcon name="building" size={17} /></span><div><strong>{item.organisasi_pengirim?.nama_organisasi || 'Organisasi'}</strong><small>{formatDate(item.dibuat_pada)}</small></div><span className="admin-badge admin-badge--hmj-ukm">{item.jenis === 'kolaborator' ? 'Kolaborasi' : 'Undangan'}</span><Link className="admin-info-link" to="/verifikasi/kelola-event">Lihat</Link></div>)}</div> : <div className="admin-empty organization-dashboard-empty"><strong>Tidak ada ajakan atau undangan menunggu</strong><span>Permintaan baru akan muncul di sini.</span></div>}
          </section>

          <section className="admin-panel">
            <div className="admin-panel-heading"><div><h2>Event Terbaru</h2><p>Event terbaru yang tersedia untuk organisasi Anda.</p></div><Link to="/jelajah-event">Lihat Semua Event</Link></div>
            {events.length ? <div className="organization-event-grid">{events.map((event) => <article className="organization-event-card" key={event.id_event || event.id}><div className="organization-event-card__poster">{eventPoster(event) ? <img src={eventPoster(event)} alt="" onError={(e) => { e.currentTarget.style.display = 'none' }} /> : <AdminIcon name="image" size={24} />}</div><div className="organization-event-card__body"><span className={`event-card__pill is-status ${resolveEventStatus(event).className}`}><span className="event-card__pill-dot" aria-hidden="true" /> {eventStatusLabel(resolveEventStatus(event))}</span><h3>{event.judul || 'Event tanpa judul'}</h3><p><AdminIcon name="calendar" size={14} /> {formatDate(event.tanggal_event)}</p><p className="organization-event-card__location"><AdminIcon name="map-pin" size={14} /><span>{event.location_name || event.lokasi || 'Lokasi belum ditentukan'}</span></p></div></article>)}</div> : <div className="admin-empty organization-dashboard-empty"><strong>Belum ada event</strong><span>Event yang dapat dilihat organisasi Anda akan muncul di sini.</span></div>}
          </section>
        </>
      )}
    </main>
  )
}

export default DashboardOrganisasiPage
