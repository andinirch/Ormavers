import { useEffect, useRef, useState } from 'react'
import { PageIntro } from '../dashboard/DashboardSuperAdminPage.jsx'
import { getActivities, getActivityFilterOptions } from '../../api/adminPanel.js'
import AdminIcon from '../../components/admin/AdminIcon.jsx'
import '../../styles/activity-log.css'

const PAGE_SIZE = 8
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

const ACTIVITY_BADGES = {
  login: 'login',
  kelola_akun: 'akun',
  role: 'role',
  verifikasi: 'verifikasi',
  pendaftaran: 'pendaftaran',
}

function avatarTone(name) {
  const score = [...(name || '')].reduce((total, character) => total + character.charCodeAt(0), 0)
  return (score % 5) + 1
}

function initials(name) {
  return name?.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase() || 'P'
}

function formatDate(value) {
  return value ? value.split('-').reverse().join('/') : 'Pilih tanggal'
}

// Waktu dari API berakhiran "Z" (UTC). Geser ke WIB (UTC+7) sebelum ditampilkan.
// String tanpa zona waktu dianggap sudah WIB.
function toWib(value) {
  if (!value) return null
  const text = String(value).trim().replace(' ', 'T')
  const punyaZona = /(Z|[+-]\d{2}:?\d{2})$/i.test(text)
  const instant = new Date(punyaZona ? text : `${text}+07:00`)
  if (Number.isNaN(instant.getTime())) return null
  const s = new Date(instant.getTime() + 7 * 60 * 60 * 1000)
  const pad = (n) => String(n).padStart(2, '0')
  const year = s.getUTCFullYear()
  const month = s.getUTCMonth() + 1
  const day = s.getUTCDate()
  return {
    year,
    month,
    day,
    ymd: `${year}-${pad(month)}-${pad(day)}`,
    time: `${pad(s.getUTCHours())}:${pad(s.getUTCMinutes())}`,
  }
}

function formatActivityTime(value) {
  if (!value) return { date: '—', time: '' }
  const wib = toWib(value)
  if (!wib) return { date: value, time: '' }
  return {
    date: `${wib.day} ${MONTHS[wib.month - 1] || wib.month} ${wib.year}`,
    time: `${wib.time} WIB`,
  }
}

function ActivityLogPage() {
  const [items, setItems] = useState([])
  const [meta, setMeta] = useState({ total: 0, last_page: 1 })
  const [filterOptions, setFilterOptions] = useState({ pengguna: [], jenis: [] })
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [type, setType] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [applied, setApplied] = useState({})
  const [page, setPage] = useState(1)
  const [error, setError] = useState('')
  const fromDateRef = useRef(null)
  const toDateRef = useRef(null)

  useEffect(() => {
    getActivityFilterOptions()
      .then((result) => setFilterOptions(result.data ?? { pengguna: [], jenis: [] }))
      .catch((requestError) => setError(requestError.response?.data?.message ?? 'Log aktivitas tidak dapat dimuat.'))
  }, [])

  // Filter dan halaman diproses server, supaya log lama ikut ditemukan.
  useEffect(() => {
    const controller = new AbortController()

    const loadActivities = async () => {
      try {
        const result = await getActivities(controller.signal, {
          page,
          per_page: PAGE_SIZE,
          id_pengguna: applied.query || undefined,
          jenis: applied.type || undefined,
          dari: applied.fromDate || undefined,
          sampai: applied.toDate || undefined,
        })
        setItems(result.data?.activities ?? [])
        setMeta(result.data?.meta ?? { total: 0, last_page: 1 })
      } catch (requestError) {
        if (requestError.code !== 'ERR_CANCELED' && requestError.name !== 'CanceledError') {
          setError(requestError.response?.data?.message ?? 'Log aktivitas tidak dapat dimuat.')
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadActivities()
    return () => controller.abort()
  }, [applied, page])

  const users = filterOptions.pengguna ?? []
  const types = filterOptions.jenis ?? []
  const filtered = Object.values(applied).some(Boolean)
  const totalPages = Math.max(1, meta.last_page)
  const firstPageNumber = Math.min(Math.max(page - 1, 1), Math.max(totalPages - 2, 1))
  const pageNumbers = Array.from({ length: Math.min(3, totalPages) }, (_, index) => firstPageNumber + index)
  const lastPageNumber = pageNumbers[pageNumbers.length - 1]
  const firstItem = meta.total ? (page - 1) * PAGE_SIZE + 1 : 0
  const lastItem = Math.min(page * PAGE_SIZE, meta.total)

  const openDatePicker = (ref) => {
    if (ref.current?.showPicker) ref.current.showPicker()
    else ref.current?.click()
  }
  const startLoading = () => { setLoading(true); setError('') }
  const apply = () => { startLoading(); setApplied({ query, type, fromDate, toDate }); setPage(1) }
  const reset = () => { startLoading(); setQuery(''); setType(''); setFromDate(''); setToDate(''); setApplied({}); setPage(1) }
  const goToPage = (nextPage) => {
    const target = Math.min(Math.max(nextPage, 1), totalPages)
    if (target === page) return
    startLoading()
    setPage(target)
  }

  return <main className="admin-page activity-log-page">
    <PageIntro eyebrow="AUDIT TRAIL & KEAMANAN • SUPER ADMIN" title="Log Aktivitas" description="Riwayat aktivitas yang dirangkum dari pendaftaran, verifikasi, akun, dan sesi login." />
    {error && <p className="admin-form-error">{error}</p>}
    <section className="admin-filter-card admin-activity-filter">
      <label className="admin-activity-field"><span>Pengguna</span><span className="admin-activity-control"><AdminIcon name="users" /><select value={query} onChange={(event) => setQuery(event.target.value)}><option value="">Semua pengguna</option>{users.map((user) => <option key={user.id_pengguna} value={user.id_pengguna}>{user.nama}</option>)}</select><AdminIcon name="chevron-down" size={14} /></span></label>
      <label className="admin-activity-field"><span>Jenis aktivitas</span><span className="admin-activity-control"><AdminIcon name="filter-funnel" /><select value={type} onChange={(event) => setType(event.target.value)}><option value="">Semua jenis</option>{types.map((item) => <option key={item} value={item}>{item}</option>)}</select><AdminIcon name="chevron-down" size={14} /></span></label>
      <label className="admin-activity-field activity-date-field"><span>Dari tanggal</span><span className="admin-activity-control activity-date-control"><AdminIcon name="calendar" /><button type="button" className={`activity-date-button${fromDate ? ' has-value' : ''}`} onClick={() => openDatePicker(fromDateRef)}>{formatDate(fromDate)}</button><input className="activity-date-input" type="date" ref={fromDateRef} value={fromDate} aria-label="Dari tanggal" onChange={(event) => setFromDate(event.target.value)} /></span></label>
      <label className="admin-activity-field activity-date-field"><span>Sampai tanggal</span><span className="admin-activity-control activity-date-control"><AdminIcon name="calendar" /><button type="button" className={`activity-date-button${toDate ? ' has-value' : ''}`} onClick={() => openDatePicker(toDateRef)}>{formatDate(toDate)}</button><input className="activity-date-input" type="date" ref={toDateRef} value={toDate} aria-label="Sampai tanggal" onChange={(event) => setToDate(event.target.value)} /></span></label>
      <div className="admin-filter-actions"><button className="admin-button admin-users-apply" onClick={apply}><AdminIcon name="check" size={16} />Terapkan</button><button className="admin-button admin-button--muted" onClick={reset}>Reset</button></div>
    </section>
    <section className="admin-panel activity-log-panel">
      <div className="admin-panel-heading"><div><h2>Catatan Log Sistem</h2><p>Real-time trail audit aktivitas ekosistem Ormavers</p></div></div>
      {loading ? <><div className="admin-table-wrap activity-table-wrap"><table className="admin-activity-table"><colgroup><col className="activity-col-time" /><col className="activity-col-user" /><col className="activity-col-type" /><col className="activity-col-text" /></colgroup><thead><tr><th>WAKTU</th><th>PENGGUNA</th><th>JENIS</th><th>AKTIVITAS</th></tr></thead><tbody>{Array.from({ length: PAGE_SIZE }, (_, index) => <tr className="activity-loading-row" key={index}><td colSpan="4"><span>Memuat log aktivitas...</span></td></tr>)}</tbody></table></div><div className="activity-pagination activity-pagination--loading"><span>Memuat aktivitas...</span><div className="activity-pagination-controls"><button disabled aria-label="Memuat halaman sebelumnya"><AdminIcon name="chevron-left" size={14} /></button><button className="is-current" disabled>1</button><button disabled aria-label="Memuat halaman berikutnya"><AdminIcon name="chevron-right" size={14} /></button></div></div><div className="activity-security-note"><AdminIcon name="lock" size={16} /><span>Log aktivitas disimpan secara terenkripsi dan tidak dapat diubah oleh pengguna.</span></div></> : error ? null : items.length === 0 && filtered ? <div className="admin-empty"><strong>Tidak ada aktivitas yang cocok dengan filter</strong><span>Coba ubah filter atau reset pencarian.</span></div> : items.length === 0 ? <div className="admin-empty"><strong>Belum ada aktivitas tercatat</strong><span>Aktivitas akan muncul setelah ada pendaftaran, verifikasi, akun, atau login.</span></div> : <>
        <div className="admin-table-wrap activity-table-wrap"><table className="admin-activity-table"><colgroup><col className="activity-col-time" /><col className="activity-col-user" /><col className="activity-col-type" /><col className="activity-col-text" /></colgroup><thead><tr><th>WAKTU</th><th>PENGGUNA</th><th>JENIS</th><th>AKTIVITAS</th></tr></thead><tbody>{items.map((item) => { const waktu = formatActivityTime(item.waktu_aktivitas ?? item.waktu); const userName = item.pengguna?.nama ?? item.pengguna; const typeName = item.jenis_aktivitas ?? item.tipe; const badge = ACTIVITY_BADGES[typeName] || 'default'; return <tr key={item.id_log ?? item.id}><td className="activity-time-cell"><strong>{waktu.date}</strong><code>{waktu.time}</code></td><td><div className="activity-user-cell"><span className={`admin-avatar activity-avatar--tone-${avatarTone(userName)}`}>{initials(userName)}</span><span className="activity-user-name">{userName}</span></div></td><td><span className={`activity-badge activity-badge--${badge}`}><span className="activity-badge-dot" />{typeName}</span></td><td className="activity-text-cell">{item.keterangan ?? item.teks}</td></tr> })}</tbody></table></div>
        <div className="activity-pagination"><span>Menampilkan <b>{firstItem}-{lastItem}</b> dari <b>{meta.total}</b> aktivitas</span><div className="activity-pagination-controls"><button aria-label="Halaman sebelumnya" disabled={page === 1} onClick={() => goToPage(page - 1)}><AdminIcon name="chevron-left" size={14} /></button>{pageNumbers.map((item) => <button key={item} className={page === item ? 'is-current' : ''} onClick={() => goToPage(item)}>{item}</button>)}{lastPageNumber < totalPages - 1 && <span>…</span>}{lastPageNumber < totalPages && <button onClick={() => goToPage(totalPages)}>{totalPages}</button>}<button aria-label="Halaman berikutnya" disabled={page === totalPages} onClick={() => goToPage(page + 1)}><AdminIcon name="chevron-right" size={14} /></button></div></div>
        <div className="activity-security-note"><AdminIcon name="lock" size={16} /><span>Log aktivitas disimpan secara terenkripsi dan tidak dapat diubah oleh pengguna.</span></div>
      </>}
    </section>
  </main>
}

export default ActivityLogPage
