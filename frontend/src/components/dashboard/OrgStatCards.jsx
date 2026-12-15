import { useEffect, useState } from 'react'
import AdminIcon from '../admin/AdminIcon.jsx'
import { getDashboard } from '../../api/dashboard.js'

export function EventDonutCard({ stats }) {
  const total = Number(stats?.total) || 0
  const mendatang = Number(stats?.mendatang) || 0
  const selesai = Number(stats?.selesai) || 0
  const pembagi = total || mendatang + selesai
  const persenMendatang = pembagi ? (mendatang / pembagi) * 100 : 0
  const persenSelesai = pembagi ? (selesai / pembagi) * 100 : 0

  return (
    <article className="admin-panel org-chart-card org-event-chart-card">
      <div className="org-chart-card__head">
        <span className="org-chart-card__label">Jumlah Event</span>
        <span className="org-chart-card__icon org-chart-card__icon--blue">
          <AdminIcon name="calendar" size={18} />
        </span>
      </div>

      <div className="org-event-chart__total">
        <strong>{total.toLocaleString('id-ID')}</strong>
        <span>Total Event</span>
      </div>

      <div
        className="org-event-chart__bar"
        role="img"
        aria-label={`Total ${total} event: ${mendatang} mendatang dan ${selesai} selesai`}
      >
        {persenMendatang > 0 && (
          <span
            className="org-event-chart__segment org-event-chart__segment--upcoming"
            style={{ width: `${persenMendatang}%` }}
          />
        )}
        {persenSelesai > 0 && (
          <span
            className="org-event-chart__segment org-event-chart__segment--completed"
            style={{ width: `${persenSelesai}%` }}
          />
        )}
      </div>

      <div className="org-event-chart__legend">
        <div className="org-event-chart__legend-item">
          <span className="org-event-chart__dot org-event-chart__dot--upcoming" />
          <span>Mendatang</span>
          <strong>{mendatang.toLocaleString('id-ID')}</strong>
        </div>
        <div className="org-event-chart__legend-item">
          <span className="org-event-chart__dot org-event-chart__dot--completed" />
          <span>Selesai</span>
          <strong>{selesai.toLocaleString('id-ID')}</strong>
        </div>
      </div>
    </article>
  )
}

// Jumlah anggota yang sudah disetujui (field jumlah_anggota dari GET /dashboard).
export function AnggotaStat() {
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
    <div className="org-hero__count" role="group" aria-label="Jumlah anggota">
      <span>Jumlah Anggota</span>
      <strong>{gagal || jumlah === null ? '–' : jumlah.toLocaleString('id-ID')}</strong>
      {gagal && <small>Data anggota belum bisa dimuat.</small>}
    </div>
  )
}
