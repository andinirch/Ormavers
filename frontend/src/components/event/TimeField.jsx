import { useEffect, useRef, useState } from 'react'
import '../../styles/date-time-field.css'
import '../../styles/time-field.css'

const pad = (n) => String(n).padStart(2, '0')
const HOURS = Array.from({ length: 24 }, (_, index) => pad(index))
const MINUTES = Array.from({ length: 60 }, (_, index) => pad(index))

function parseTime(value) {
  const match = /^(\d{1,2}):(\d{2})/.exec(String(value ?? '').trim())
  if (!match) return null
  const hour = Number(match[1])
  const minute = Number(match[2])
  if (Number.isNaN(hour) || Number.isNaN(minute)) return null
  return {
    hour: Math.min(23, Math.max(0, hour)),
    minute: Math.min(59, Math.max(0, minute)),
  }
}

function nowWibTime() {
  const shifted = new Date(Date.now() + 7 * 60 * 60 * 1000)
  return { hour: shifted.getUTCHours(), minute: shifted.getUTCMinutes() }
}

export default function TimeField({
  id,
  name,
  value,
  onChange,
  placeholder = '--:-- WIB',
  hasError = false,
  disabled = false,
  ariaLabel = 'Pilih jam',
}) {
  const wrapRef = useRef(null)
  const [open, setOpen] = useState(false)
  const parsed = parseTime(value)
  const [draft, setDraft] = useState(() => parsed ?? { hour: 0, minute: 0 })

  useEffect(() => {
    if (!open) return undefined

    const handlePointer = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) setOpen(false)
    }
    const handleKey = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', handlePointer)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handlePointer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open])

  const emit = (next) => {
    setDraft(next)
    onChange?.({ target: { name, value: `${pad(next.hour)}:${pad(next.minute)}` } })
  }

  const togglePanel = () => {
    if (disabled) return
    if (!open) {
      setDraft(parseTime(value) ?? { hour: 0, minute: 0 })
    }
    setOpen((current) => !current)
  }

  const handleHour = (event) => emit({ ...draft, hour: Number(event.target.value) })
  const handleMinute = (event) => emit({ ...draft, minute: Number(event.target.value) })

  const clearValue = () => {
    setDraft({ hour: 0, minute: 0 })
    onChange?.({ target: { name, value: '' } })
  }

  return (
    <div className={`dtf tf${hasError ? ' has-error' : ''}`} ref={wrapRef}>
      <button
        type="button"
        id={id}
        name={name}
        className="dtf__btn tf__btn"
        onClick={togglePanel}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={ariaLabel}
        aria-invalid={hasError || undefined}
        aria-describedby={hasError && id ? `${id}-error` : undefined}
      >
        <span className={parsed ? '' : 'dtf__placeholder'}>
          {parsed ? `${pad(parsed.hour)}:${pad(parsed.minute)} WIB` : placeholder}
        </span>
        <span className="tf__icon" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
          </svg>
        </span>
      </button>

      {open && !disabled && (
        <div className="tf__panel" role="dialog" aria-label={ariaLabel}>
          <div className="tf__time">
            <label className="tf__field">
              <span className="tf__label">Jam</span>
              <select
                className="tf__select"
                value={pad(draft.hour)}
                onChange={handleHour}
                aria-label="Jam"
              >
                {HOURS.map((hour) => <option key={hour} value={hour}>{hour}</option>)}
              </select>
            </label>

            <span className="tf__colon" aria-hidden="true">:</span>

            <label className="tf__field">
              <span className="tf__label">Menit</span>
              <select
                className="tf__select"
                value={pad(draft.minute)}
                onChange={handleMinute}
                aria-label="Menit"
              >
                {MINUTES.map((minute) => <option key={minute} value={minute}>{minute}</option>)}
              </select>
            </label>

            <span className="tf__wib" aria-hidden="true">WIB</span>
          </div>

          <div className="tf__foot">
            <button type="button" className="tf__ghost" onClick={clearValue}>Hapus</button>
            <button type="button" className="tf__ghost" onClick={() => emit(nowWibTime())}>Sekarang</button>
            <button type="button" className="tf__primary" onClick={() => setOpen(false)}>Selesai</button>
          </div>
        </div>
      )}
    </div>
  )
}
