import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import AdminIcon from '../../components/admin/AdminIcon.jsx'
import { getOrganizationIdentity } from '../../api/organizationManagement.js'
import { getMyEvents } from '../../api/eventManagement.js'
import { getExploredEvents } from '../../api/eventExploration.js'
import { searchOrganizations } from '../../api/orgApi.js'
import { assetUrl } from '../../api/api.js'
import EventCarousel from '../../components/event/EventCarousel.jsx'
import { resolveEventStatus, parseLocalDateTime } from '../../utils/eventStatus.js'
import '../../styles/admin.css'
import '../../styles/event-management.css'
import '../../styles/bem-dashboard.css'
import { getDashboard } from '../../api/dashboard.js'

// Jumlah anggota BEM yang sudah disetujui (dihitung BE, field jumlah_anggota di GET /dashboard).
function AnggotaStat() {
  const [jumlah, setJumlah] = useState(null)
  const [gagal, setGagal] = useState(false)

  useEffect(() => {
    let active = true
    getDashboard()
      .then((result) => {
        if (!active) return
        const data = result?.data ?? result
        const nilai = Number(data?.jumlah_anggota)
        if (Number.isNaN(nilai)) setGagal(true)
        else setJumlah(nilai)
      })
      .catch(() => {
        if (active) setGagal(true)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <div className="bem-hero__count" role="group" aria-label="Jumlah anggota">
      <span>Jumlah Anggota</span>
      <strong>{gagal || jumlah === null ? '–' : jumlah.toLocaleString('id-ID')}</strong>
      {gagal && <small>Data anggota belum bisa dimuat.</small>}
    </div>
  )
}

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

const STATUS_EVENT = [
  { key: 'dibuka', label: 'Dibuka', warna: '#16a34a' },
  { key: 'belum', label: 'Belum Dibuka', warna: '#f59e0b' },
  { key: 'ditutup', label: 'Ditutup', warna: '#dc2626' },
  { key: 'selesai', label: 'Selesai', warna: '#94a3b8' },
]

function StatBar({ judul, total, segmen }) {
  const sum = segmen.reduce((acc, item) => acc + (item.nilai ?? 0), 0)
  let posisi = 0
  const gradient = sum > 0
    ? segmen.filter((item) => item.nilai > 0).map((item) => {
        const awal = posisi
        posisi += (item.nilai / sum) * 100
        return `${item.warna} ${awal}% ${posisi}%`
      }).join(', ')
    : '#e5e7eb'

  return (
    <article className="admin-panel bem-stat-card">
      <span className="bem-stat-card__label">{judul}</span>
      <div className="bem-stat-card__content">
        <div
          className="bem-stat-donut"
          role="img"
          aria-label={`${judul}: ${total}`}
          style={{ background: `conic-gradient(${gradient})` }}
        >
          <div className="bem-stat-donut__inner">
            <strong>{total.toLocaleString('id-ID')}</strong>
          </div>
        </div>
        <ul className="bem-stat-legend">
          {segmen.map((item) => (
            <li key={item.label} className={item.nilai ? '' : 'is-zero'}>
              <span className="bem-legend__dot" style={{ background: item.warna }} />
              <span>{item.label}</span>
              <b>{item.nilai ?? 0}</b>
            </li>
          ))}
        </ul>
      </div>
    </article>
  )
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
        const [hmj, ukm, eventsResult, exploredResult] = await Promise.all([
          searchOrganizations({ id_universitas: universityId, jenis_organisasi: 'hmj' }),
          searchOrganizations({ id_universitas: universityId, jenis_organisasi: 'ukm' }),
          getMyEvents(),
          getExploredEvents(),
        ])
        if (cancelled) return
        const units = [...hmj, ...ukm]
        const events = toList(eventsResult)
        setSummary({
          identity,
          units,
          events,
          eventTerbaru: toList(exploredResult),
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
  const events = Array.isArray(summary?.eventTerbaru) ? summary.eventTerbaru.slice(0, 8) : []
  const periode = identity ? periodeTahun(identity.tanggal_mulai_sk, identity.tanggal_berakhir_sk) : null
  const hmjCount = units.filter((unit) => String(unit.type).toLowerCase() === 'hmj').length
  const ukmCount = units.filter((unit) => String(unit.type).toLowerCase() === 'ukm').length
  const eventDibuat = allEvents.filter((item) => item.peran_organisasi === 'pembuat')
  const statusCount = {}
  eventDibuat.forEach((item) => {
    const key = resolveEventStatus(item).key
    statusCount[key] = (statusCount[key] ?? 0) + 1
  })

  return (
    <main className="admin-page bem-dashboard-page">
      {loading ? (
        <div className="admin-empty"><strong>Memuat dashboard...</strong><span>Menarik ringkasan terbaru dari server.</span></div>
      ) : error || !identity ? (
        <div className="admin-empty"><strong>{error || 'Dashboard tidak tersedia'}</strong><span>Muat ulang halaman untuk mencoba kembali.</span></div>
      ) : (
        <>
          <div className="bem-dashboard-top">
            <article className="bem-hero">
              <div className="bem-hero__top">
                <div className="bem-hero__top-text">
                  <strong>Dashboard BEM</strong>
                  <span>Ringkasan aktivitas organisasi, unit kerja, dan event kampus.</span>
                </div>
                <span className="bem-hero__verified">● Organisasi Terverifikasi</span>
              </div>
              <div className="bem-hero__body">
              <div className="bem-hero__main">
                <div className="bem-hero__identity">
                  <div className="bem-hero__logo">
                    {identity.logo
                      ? <img src={assetUrl(identity.logo)} alt={`Logo ${identity.nama_organisasi ?? ''}`} />
                      : <AdminIcon name="building" size={26} />}
                  </div>
                  <div className="bem-hero__text">
                    <h2>{identity.nama_organisasi}</h2>
                    <p>{identity.nama_universitas || '—'}</p>
                  </div>
                </div>
                <div className="bem-hero__foot">
                  {periode && (
                    <span><AdminIcon name="calendar" size={15} /> Periode Kepengurusan {periode}</span>
                  )}
                  <Link className="bem-hero__link" to="/verifikasi/profil-organisasi">Lihat Profil Lengkap →</Link>
                </div>
              </div>
              <AnggotaStat />
              </div>
            </article>
            <div className="bem-chart-row">
              <StatBar
                judul="Jumlah HMJ/UKM"
                total={units.length}
                segmen={[
                  { label: 'HMJ', nilai: hmjCount, warna: '#2563eb' },
                  { label: 'UKM', nilai: ukmCount, warna: '#93c5fd' },
                ]}
              />
              <StatBar
                judul="Jumlah Event Dibuat"
                total={eventDibuat.length}
                segmen={STATUS_EVENT.map((status) => ({ label: status.label, nilai: statusCount[status.key] ?? 0, warna: status.warna }))}
              />
            </div>
          </div>

          <section className="admin-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>HMJ/UKM di Bawah BEM</h2>
              </div>
              <Link to={`/verifikasi/direktori/universitas/${identity.id_universitas}`}>Lihat Semua ({units.length})</Link>
            </div>
            {units.length ? (
              <div className="bem-unit-list">
                {units.slice(0, 4).map((unit) => (
                  <article className={`bem-unit-pill bem-unit-pill--${String(unit.type).toLowerCase()}`} key={unit.id} title={unit.name}>
                    <span className="bem-unit-pill__logo">
                      <span className="bem-unit-pill__logo-inner">
                        {unit.logo
                          ? <img src={unit.logo} alt="" onError={(e) => { e.currentTarget.style.display = 'none' }} />
                          : <strong>{String(unit.name || '').trim().split(/\\s+/).slice(0, 2).map((word) => word.charAt(0)).join('').toUpperCase()}</strong>}
                      </span>
                    </span>
                    <strong className="bem-unit-pill__name">{unit.name}</strong>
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
                <p>Event terbaru yang tersedia untuk organisasi Anda.</p>
              </div>
              <Link to="/jelajah-event">Lihat Semua Event</Link>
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
                <span>Event yang dapat dilihat organisasi Anda akan muncul di sini.</span>
              </div>
            )}
          </section>
        </>
      )}
    </main>
  )
}

export default DashboardBemPage
