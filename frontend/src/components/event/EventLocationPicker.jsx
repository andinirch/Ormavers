import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import AdminIcon from '../admin/AdminIcon.jsx'

const DEFAULT_CENTER = [-7.9666, 112.6326] // Malang, Jawa Timur

function createPinIcon() {
  return L.divIcon({
    className: 'event-osm-pin',
    html: `<svg width="30" height="38" viewBox="0 0 30 38" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M15 0C6.716 0 0 6.716 0 15c0 10.688 13.5 22.125 14.076 22.605a1.45 1.45 0 0 0 1.848 0C16.5 37.125 30 25.688 30 15 30 6.716 23.284 0 15 0Z" fill="#dc2626"/>
      <circle cx="15" cy="14.5" r="5.5" fill="#ffffff"/>
    </svg>`,
    iconSize: [30, 38],
    iconAnchor: [15, 38],
    popupAnchor: [0, -36],
  })
}

export default function EventLocationPicker({
  latitude,
  longitude,
  locationName = '',
  onChange,
  readOnly = false,
}) {
  const mapContainerRef = useRef(null)
  const mapRef = useRef(null)
  const markerRef = useRef(null)
  const onChangeRef = useRef(onChange)

  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [results, setResults] = useState([])
  const [locating, setLocating] = useState(false)

  const hasCoords =
    latitude !== '' &&
    latitude != null &&
    longitude !== '' &&
    longitude != null &&
    !Number.isNaN(Number(latitude)) &&
    !Number.isNaN(Number(longitude))
  const latNum = hasCoords ? Number(latitude) : DEFAULT_CENTER[0]
  const lngNum = hasCoords ? Number(longitude) : DEFAULT_CENTER[1]
  const googleMapsUrl = hasCoords
    ? `https://www.google.com/maps/dir/?api=1&destination=${latNum},${lngNum}`
    : ''

  useEffect(() => {
    const container = mapContainerRef.current
    if (!container || mapRef.current) return undefined

    const map = L.map(container, {
      center: [latNum, lngNum],
      zoom: hasCoords ? 16 : 13,
      dragging: true,
      touchZoom: true,
      scrollWheelZoom: !readOnly,
      doubleClickZoom: true,
      boxZoom: true,
      keyboard: true,
      zoomControl: true,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map)

    const pinIcon = createPinIcon()

    if (hasCoords) {
      const marker = L.marker([latNum, lngNum], {
        icon: pinIcon,
        draggable: !readOnly,
      }).addTo(map)

      if (readOnly && locationName) {
        marker.bindPopup(locationName)
      }

      if (!readOnly) {
        marker.on('dragend', () => {
          const pos = marker.getLatLng()
          onChangeRef.current?.({
            latitude: pos.lat.toFixed(7),
            longitude: pos.lng.toFixed(7),
          })
        })
      }
      markerRef.current = marker
    }

    if (!readOnly) {
      map.on('click', (e) => {
        const nextLat = e.latlng.lat.toFixed(7)
        const nextLng = e.latlng.lng.toFixed(7)
        if (!markerRef.current) {
          const marker = L.marker([e.latlng.lat, e.latlng.lng], {
            icon: pinIcon,
            draggable: true,
          }).addTo(map)
          marker.on('dragend', () => {
            const pos = marker.getLatLng()
            onChangeRef.current?.({
              latitude: pos.lat.toFixed(7),
              longitude: pos.lng.toFixed(7),
            })
          })
          markerRef.current = marker
        } else {
          markerRef.current.setLatLng([e.latlng.lat, e.latlng.lng])
        }
        onChangeRef.current?.({ latitude: nextLat, longitude: nextLng })
      })
    }

    mapRef.current = map
    const initialResizeTimer = setTimeout(() => map.invalidateSize(), 150)

    let resizeObserver = null
    let resizeFrame = null
    if (readOnly && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        if (resizeFrame !== null) cancelAnimationFrame(resizeFrame)
        resizeFrame = requestAnimationFrame(() => {
          resizeFrame = null
          map.invalidateSize()
        })
      })
      resizeObserver.observe(container)
    }

    return () => {
      clearTimeout(initialResizeTimer)
      if (resizeFrame !== null) cancelAnimationFrame(resizeFrame)
      resizeObserver?.disconnect()
      map.remove()
      mapRef.current = null
      markerRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readOnly])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (hasCoords) {
      const target = [latNum, lngNum]
      if (!markerRef.current) {
        const marker = L.marker(target, {
          icon: createPinIcon(),
          draggable: !readOnly,
        }).addTo(map)
        if (readOnly && locationName) {
          marker.bindPopup(locationName)
        }
        if (!readOnly) {
          marker.on('dragend', () => {
            const pos = marker.getLatLng()
            onChangeRef.current?.({
              latitude: pos.lat.toFixed(7),
              longitude: pos.lng.toFixed(7),
            })
          })
        }
        markerRef.current = marker
      } else {
        markerRef.current.setLatLng(target)
        if (readOnly && locationName) {
          markerRef.current.bindPopup(locationName)
        }
      }
      map.setView(target, Math.max(map.getZoom(), 15))
    } else if (markerRef.current) {
      markerRef.current.remove()
      markerRef.current = null
    }
  }, [hasCoords, latNum, lngNum, locationName, readOnly])

  const recenterMap = () => {
    if (!mapRef.current || !hasCoords) return
    mapRef.current.invalidateSize()
    mapRef.current.setView([latNum, lngNum], 16, { animate: true })
  }

  const searchAddress = async () => {
    const trimmed = query.trim()
    if (!trimmed) return
    setSearching(true)
    setSearchError('')
    setResults([])
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(trimmed)}&limit=5`,
        { headers: { Accept: 'application/json' } }
      )
      if (!response.ok) throw new Error('Gagal mencari alamat')
      const data = await response.json()
      if (!Array.isArray(data) || data.length === 0) {
        setSearchError('Alamat tidak ditemukan. Coba kata kunci lain.')
      } else {
        setResults(data)
      }
    } catch {
      setSearchError('Pencarian alamat gagal. Periksa koneksi internet Anda.')
    } finally {
      setSearching(false)
    }
  }

  const selectResult = (item) => {
    const nextLat = Number(item.lat).toFixed(7)
    const nextLng = Number(item.lon).toFixed(7)
    setResults([])
    setQuery(item.display_name || '')
    onChangeRef.current?.({
      latitude: nextLat,
      longitude: nextLng,
      suggestedName: item.display_name?.split(',')[0]?.trim() || '',
    })
  }

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setSearchError('Browser Anda tidak mendukung Geolocation.')
      return
    }
    setLocating(true)
    setSearchError('')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        onChangeRef.current?.({
          latitude: pos.coords.latitude.toFixed(7),
          longitude: pos.coords.longitude.toFixed(7),
        })
      },
      () => {
        setLocating(false)
        setSearchError('Tidak dapat mengakses lokasi saat ini. Pastikan izin lokasi diaktifkan.')
      },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  if (readOnly) {
    if (!hasCoords) return null
    return (
      <div className="event-osm-preview">
        <div className="event-osm-preview__header">
          <span className="event-osm-preview__eyebrow">
            <AdminIcon name="compass" size={14} />
            Lokasi Event
          </span>
          {locationName && <span className="event-osm-preview__place">{locationName}</span>}
        </div>

        <div className="event-osm-preview__map-wrap">
          <div ref={mapContainerRef} className="event-osm-map event-osm-map--preview" />
        </div>

        <div className="event-osm-preview__actions">
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="event-osm-gmaps-btn"
          >
            <AdminIcon name="compass" size={15} /> Petunjuk Arah
          </a>
          <button
            type="button"
            className="event-osm-recenter-btn"
            onClick={recenterMap}
          >
            Pusatkan Pin
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="event-osm-picker">
      <div className="event-osm-search">
        <input
          type="text"
          className="form-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              searchAddress()
            }
          }}
          placeholder="Cari alamat atau nama gedung (OpenStreetMap)..."
        />
        <button
          type="button"
          className="event-secondary-button"
          onClick={searchAddress}
          disabled={searching}
        >
          {searching ? 'Mencari…' : 'Cari Alamat'}
        </button>
        <button
          type="button"
          className="event-secondary-button"
          onClick={useCurrentLocation}
          disabled={locating}
          title="Gunakan koordinat GPS perangkat saat ini"
        >
          {locating ? 'Mengambil…' : 'Gunakan Lokasi Saat Ini'}
        </button>
      </div>

      {searchError && <p className="event-osm-error">{searchError}</p>}

      {results.length > 0 && (
        <ul className="event-osm-results" role="listbox">
          {results.map((item) => (
            <li key={item.place_id}>
              <button type="button" onClick={() => selectResult(item)}>
                {item.display_name}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div ref={mapContainerRef} className="event-osm-map" />

      <div className="event-osm-coords">
        <span>
          {hasCoords
            ? `Koordinat terpilih: ${latNum.toFixed(6)}, ${lngNum.toFixed(6)} (geser pin atau klik peta untuk menyesuaikan)`
            : 'Klik pada peta atau cari alamat untuk menandai titik lokasi GPS event.'}
        </span>
        {hasCoords && (
          <button
            type="button"
            className="event-osm-clear"
            onClick={() => onChangeRef.current?.({ latitude: '', longitude: '' })}
          >
            Hapus titik
          </button>
        )}
      </div>
    </div>
  )
}