import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import AdminIcon from '../admin/AdminIcon.jsx'
import { assetUrl } from '../../api/api.js'

const POPUP_DURATION_MS = 10000

function resolveOrgLogo(logo) {
  if (!logo) return ''
  const raw = String(logo).trim()
  if (!raw) return ''
  if (/^(https?:|data:|blob:)/i.test(raw) || raw.startsWith('/storage/')) {
    return assetUrl(raw)
  }
  return assetUrl(`/storage/${raw.replace(/^\/+/, '')}`)
}

function getOrgInitials(name) {
  if (!name) return 'OR'
  return String(name)
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

function PopupCard({ item, onDismiss, onItemClick }) {
  const timerRef = useRef(null)
  const logoSrc = resolveOrgLogo(item.orgLogo)
  const orgName = item.orgName || 'Ormavers'
  const eventTitle = item.eventTitle || item.title || 'Pembaruan Event'
  const isRejected = item.variant === 'rejected'

  const startTimer = () => {
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      onDismiss?.(item.popupId)
    }, POPUP_DURATION_MS)
  }

  useEffect(() => {
    startTimer()
    return () => clearTimeout(timerRef.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.popupId])

  return (
    <div
      className={`floating-notif-card${isRejected ? ' is-rejected' : ''}`}
      role="status"
      aria-live="polite"
      onMouseEnter={() => clearTimeout(timerRef.current)}
      onMouseLeave={startTimer}
    >
      <button
        type="button"
        className="floating-notif-card__main"
        onClick={() => onItemClick?.(item)}
      >
        <span className="floating-notif-card__logo" aria-hidden="true">
          {logoSrc ? (
            <img src={logoSrc} alt={orgName} />
          ) : (
            <span className="floating-notif-card__initials">{getOrgInitials(orgName)}</span>
          )}
        </span>

        <div className="floating-notif-card__body">
          <div className="floating-notif-card__meta">
            <strong className="floating-notif-card__org">{orgName}</strong>
            {item.orgType && (
              <span className="floating-notif-card__badge">{String(item.orgType).toUpperCase()}</span>
            )}
          </div>
          <p className="floating-notif-card__event">{eventTitle}</p>
          {item.subtext && <small className="floating-notif-card__sub">{item.subtext}</small>}
        </div>
      </button>

      <button
        type="button"
        className="floating-notif-card__close"
        aria-label="Tutup notifikasi pop-up"
        onClick={() => onDismiss?.(item.popupId)}
      >
        <AdminIcon name="close" size={14} />
      </button>

      <span className="floating-notif-card__progress" aria-hidden="true" />
    </div>
  )
}

export default function FloatingNotificationPopup({ items = [], onDismiss, onItemClick }) {
  if (!items.length) return null

  return createPortal(
    <div className="floating-notif-stack" aria-label="Notifikasi terbaru">
      {items.slice(0, 3).map((item) => (
        <PopupCard
          key={item.popupId}
          item={item}
          onDismiss={onDismiss}
          onItemClick={onItemClick}
        />
      ))}
    </div>,
    document.body
  )
}