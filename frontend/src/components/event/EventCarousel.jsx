import { useCallback, useEffect, useRef, useState } from 'react'
import '../../styles/event-carousel.css'

function Chevron({ direction }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={direction === 'prev' ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'} />
    </svg>
  )
}

function EventCarousel({ children }) {
  const trackRef = useRef(null)
  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(false)

  const update = useCallback(() => {
    const el = trackRef.current
    if (!el) return
    setCanPrev(el.scrollLeft > 4)
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4)
  }, [])

  useEffect(() => {
    const el = trackRef.current
    if (!el) return undefined
    el.addEventListener('scroll', update, { passive: true })
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => {
      el.removeEventListener('scroll', update)
      observer.disconnect()
    }
  }, [update])

  const scrollByPage = (direction) => {
    const el = trackRef.current
    if (!el) return
    el.scrollBy({ left: direction * (el.clientWidth - 32), behavior: 'smooth' })
  }

  return (
    <div className="event-carousel">
      {canPrev ? (
        <button type="button" className="event-carousel__nav event-carousel__nav--prev" aria-label="Event sebelumnya" onClick={() => scrollByPage(-1)}>
          <Chevron direction="prev" />
        </button>
      ) : null}
      <div className="event-carousel__track" ref={trackRef}>{children}</div>
      {canNext ? (
        <button type="button" className="event-carousel__nav event-carousel__nav--next" aria-label="Event berikutnya" onClick={() => scrollByPage(1)}>
          <Chevron direction="next" />
        </button>
      ) : null}
    </div>
  )
}

export default EventCarousel
