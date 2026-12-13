import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import PageHeader from '../../components/PageHeader.jsx'
import { getDashboard } from '../../api/dashboard.js'

export function PageIntro({ eyebrow, title, description, actions, status }) { return <header className="admin-page-intro"><div><span className="admin-eyebrow">● {eyebrow}</span><h1>{title}</h1><p>{description}</p></div>{status || actions ? <div className="admin-page-intro-side">{status}{actions}</div> : null}</header> }

function relativeTime(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000))
  if (seconds < 60) return `${seconds || 1} detik lalu`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} menit lalu`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} jam lalu`
  return `${Math.floor(hours / 24)} hari lalu`
}

function initials(name) {
  return name?.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase() || '—'
}

function DashboardSuperAdminPage() {
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false
    getDashboard()
      .then((result) => {
        if (cancelled) return
        setSummary(result?.data ?? null)
        setError(null)
      })
      .catch(() => {
        if (cancelled) return
        setError('Dashboard gagal dimuat dari server.')
      })
      .finally(() => {
        if (cancelled) return
        setLoading(false)
      })
    return () => { cancelled = true }
  }, [])

  const adminStats = summary?.akun_administrator ?? {}
  const orgStats = summary?.jumlah_organisasi_per_jenis ?? {}
  const activities = Array.isArray(summary?.aktivitas_terbaru) ? summary.aktivitas_terbaru : []
  const activeAdmin = Number(adminStats.aktif) || 0
  const inactiveAdmin = (Number(adminStats.ditangguhkan) || 0) + (Number(adminStats.dinonaktifkan) || 0)
  const totalOrganisasi = Number(orgStats.total) || 0
  const bars = [
    { label: 'BEM', value: Number(orgStats.BEM) || 0 },
    { label: 'HMJ', value: Number(orgStats.HMJ) || 0 },
    { label: 'UKM', value: Number(orgStats.UKM) || 0 },
  ]
  const maxBar = Math.max(1, ...bars.map((bar) => bar.value))

  return (
    <main className="admin-page admin-dashboard-page">
      <PageHeader title="Dashboard Super Admin" subtitle="Ringkasan status administrator, distribusi organisasi mahasiswa, dan aktivitas sistem terkini." icon="grid" />
      {loading ? (
        <div className="admin-empty"><strong>Memuat dashboard...</strong><span>Menarik ringkasan terbaru dari server.</span></div>
      ) : error || !summary ? (
        <div className="admin-empty"><strong>{error || 'Dashboard tidak tersedia'}</strong><span>Muat ulang halaman untuk mencoba kembali.</span></div>
      ) : (
        <>
          <div className="admin-summary-grid admin-summary-grid--two">
            <article className="admin-summary admin-summary--blue">
              <div>
                <span>Administrator Aktif</span>
                <strong>{activeAdmin.toLocaleString('id-ID')}</strong>
                <small>Akun siap bertugas</small>
              </div>
            </article>
            <article className="admin-summary">
              <div>
                <span>Administrator Nonaktif</span>
                <strong>{inactiveAdmin.toLocaleString('id-ID')}</strong>
                <small>Akun ditangguhkan sementara</small>
              </div>
            </article>
          </div>
          <section className="admin-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>Organisasi per Jenis</h2>
                <p>Total organisasi: {totalOrganisasi.toLocaleString('id-ID')}</p>
              </div>
            </div>
            <div className="admin-dash-bars">
              {bars.map((bar) => (
                <div className="admin-dash-bar" key={bar.label}>
                  <strong className="admin-dash-bar-value">{bar.value.toLocaleString('id-ID')}</strong>
                  <span className="admin-dash-bar-track">
                    <span className="admin-dash-bar-fill" style={{ height: `${Math.max(8, Math.round((bar.value / maxBar) * 100))}%` }} />
                  </span>
                  <span className="admin-dash-bar-label">{bar.label}</span>
                </div>
              ))}
            </div>
          </section>
          <section className="admin-panel admin-dashboard-activity">
            <div className="admin-panel-heading">
              <div>
                <h2>Aktivitas Terbaru</h2>
                <p>Lima catatan terakhir dari log aktivitas</p>
              </div>
              <Link to="/admin-panel/activities">Lihat semua →</Link>
            </div>
            {activities.length ? (
              <div className="admin-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Pengguna</th>
                      <th>Aktivitas</th>
                      <th>Waktu</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activities.map((activity) => (
                      <tr key={activity.id_log ?? `${activity.nama_pengguna}-${activity.waktu_aktivitas}`}>
                        <td>
                          <div className="admin-user-cell">
                            <span className="admin-avatar admin-avatar--soft">{initials(activity.nama_pengguna)}</span>
                            <strong>{activity.nama_pengguna ?? '—'}</strong>
                          </div>
                        </td>
                        <td>{activity.keterangan}</td>
                        <td><code className="admin-dash-time">{relativeTime(activity.waktu_aktivitas)}</code></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="admin-empty"><strong>Log aktivitas belum tersedia</strong><span>Gunakan menu Log Aktivitas untuk melihat jejak audit sistem.</span></div>
            )}
          </section>
        </>
      )}
    </main>
  )
}
export default DashboardSuperAdminPage
