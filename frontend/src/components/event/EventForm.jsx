import { useEffect, useMemo, useRef, useState } from 'react'
import TextInput from '../form/TextInput.jsx'
import EventCategoryDropdown from './EventCategoryDropdown.jsx'
import FormField from '../form/FormField.jsx'
import SubmitButton from '../form/SubmitButton.jsx'
import FormMessage from '../form/FormMessage.jsx'
import AdminIcon from '../admin/AdminIcon.jsx'
import EventOrganizationPicker from './EventOrganizationPicker.jsx'
import DateTimeField from './DateTimeField.jsx'
import TimeField from './TimeField.jsx'
import EventSentInvitations from './EventSentInvitations.jsx'
import EventLocationPicker from './EventLocationPicker.jsx'
import ImageLightbox from '../ImageLightbox.jsx'
import { useObjectUrls } from '../../hooks/useObjectUrl.js'
import { assetUrl } from '../../api/api.js'
import { hasEventStarted, nowWib, parseLocalDateTime } from '../../utils/eventStatus.js'

const MAX_POSTERS = 3
const MAX_POSTER_BYTES = 2 * 1024 * 1024
const MAX_DESKRIPSI = 2000

const JANGKAUAN_OPTIONS = [
  { value: 'internal', label: 'Internal Organisasi' },
  { value: 'satu_universitas', label: 'Satu universitas' },
  { value: 'multi_universitas', label: 'Multi-universitas' },
]

const EMPTY_VALUES = {
  judul: '',
  deskripsi: '',
  tanggal_event: '',
  start_time: '',
  end_time: '',
  location_name: '',
  latitude: '',
  longitude: '',
  id_kategori: '',
  tag: '',
  tautan_pendaftaran: '',
  periode_mulai: '',
  periode_selesai: '',
  jangkauan_publikasi: 'internal',
}

function sliceTime(value) {
  if (!value) return ''
  return String(value).trim().slice(0, 5)
}

function sliceDate(value) {
  if (!value) return ''
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(String(value).trim())
  return match ? match[1] : ''
}

function normalizeDateTime(value) {
  if (!value) return ''
  const cleaned = value.replace('T', ' ')
  return cleaned.length === 16 ? `${cleaned}:00` : cleaned
}

// Batas akhir pelaksanaan event: tanggal + jam selesai (fallback jam mulai,
// lalu akhir hari). Dipakai untuk validasi periode pendaftaran.
function eventEndDateTimeValue(dateValue, startTime, endTime) {
  const date = sliceDate(dateValue)
  if (!date) return ''
  const time = sliceTime(endTime) || sliceTime(startTime) || '23:59'
  return `${date} ${time}:00`
}

function todayInputValue() {
  const today = nowWib()
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
}

function normalizeFormValues(raw) {
  return {
    ...raw,
    tanggal_event: sliceDate(raw.tanggal_event),
    start_time: sliceTime(raw.start_time),
    end_time: sliceTime(raw.end_time),
  }
}

function posterSrc(poster) {
  const raw = poster?.url || poster?.path_file || ''
  if (!raw) return ''
  if (/^(https?:|data:|blob:)/i.test(raw) || raw.startsWith('/storage/')) return assetUrl(raw)
  return assetUrl(`/storage/${String(raw).replace(/^\/+/, '')}`)
}




function EventForm({ organisasiPembuat = null,
  mode = 'create',
  eventId,
  categories,
  initialValues,
  existingPosters = [],
  submitting,
  error,
  onSubmit,
  onCancel,
}) {
  const isEdit = mode === 'edit'
  const [values, setValues] = useState(() => {
    if (isEdit) {
      return normalizeFormValues({ ...EMPTY_VALUES, ...(initialValues ?? {}) })
    }
    try {
      const saved = sessionStorage.getItem("ormavers:draft-event-baru")
      return normalizeFormValues({ ...EMPTY_VALUES, ...(saved ? JSON.parse(saved) : {}) })
    } catch { return { ...EMPTY_VALUES } }
  })
  useEffect(() => {
    if (isEdit) return
    try { sessionStorage.setItem("ormavers:draft-event-baru", JSON.stringify(values)) } catch { void 0 }
  }, [values, isEdit])
  const [newPosters, setNewPosters] = useState([])
  const newPosterUrls = useObjectUrls(newPosters)
  const [posterPreview, setPosterPreview] = useState(null)
  const [removedIds, setRemovedIds] = useState([])
  const [primaryNewIndex, setPrimaryNewIndex] = useState(0)
  const [primaryExistingId, setPrimaryExistingId] = useState(() => {
    const utama = existingPosters.find((item) => item.is_utama)
    return utama?.id ?? existingPosters[0]?.id ?? null
  })
  const [errors, setErrors] = useState({})
  const initialTanggal = useRef(values.tanggal_event)
  const initialPeriodeMulai = useRef(values.periode_mulai)
  const initialPeriodeSelesai = useRef(values.periode_selesai)
  // Hanya Ubah Event yang boleh melewati nilai tak berubah; di Buat Event, nilai awal bisa berasal dari draf.
  const isChanged = (value, initial) => !isEdit || value !== initial
  const [participants, setParticipants] = useState([])
  const [terundang, setTerundang] = useState([])
  const [terundangNama, setTerundangNama] = useState([])
  useEffect(() => {
    if (!eventId) return
    import('../../api/eventInvitation.js').then(({ getEventInvitations }) =>
      getEventInvitations(eventId).then((res) => {
        const list = Array.isArray(res?.data) ? res.data : []
        const ids = []
        const namas = []
        list.forEach((it) => {
          const t = it.tujuan || it.organisasi_tujuan || {}
          ;[t.id, t.id_organisasi].forEach((v) => { if (v != null) ids.push(String(v)) })
          if (t.nama_organisasi) namas.push(String(t.nama_organisasi).trim().toLowerCase())
        })
        setTerundang(ids)
        setTerundangNama(namas)
      }).catch(() => setTerundang([]))
    )
  }, [eventId])




  const lainnyaId = useMemo(() => {
    const other = (categories ?? []).find((item) => String(item.nama_kategori).toLowerCase() === 'lainnya')
    return other ? String(other.id) : null
  }, [categories])

  const isCustomCategory = Boolean(lainnyaId) && String(values.id_kategori) === lainnyaId

  const keptExisting = existingPosters.filter((item) => !removedIds.includes(item.id))
  const existingPosterUrls = keptExisting.map((item) => posterSrc(item)).filter(Boolean)
  const allPosterUrls = [...existingPosterUrls, ...newPosterUrls.filter(Boolean)]
  const totalPosters = keptExisting.length + newPosters.length
  const emptySlots = Math.max(0, MAX_POSTERS - totalPosters)

  const update = (event) => {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: undefined }))
  }

  const addPosterFile = (file) => {
    if (!file) return
    if (keptExisting.length + newPosters.length >= MAX_POSTERS) {
      setErrors((c) => ({ ...c, poster: `Maksimal ${MAX_POSTERS} poster.` }))
      return
    }
    if (!/^image\/(jpeg|jpg)$/.test(file.type)) {
      setErrors((c) => ({ ...c, poster: 'Poster harus berformat JPG atau JPEG.' }))
      return
    }
    if (file.size > MAX_POSTER_BYTES) {
      setErrors((c) => ({ ...c, poster: 'Ukuran poster maksimal 2 MB per file.' }))
      return
    }
    setNewPosters((current) => [...current, file])
    setErrors((c) => ({ ...c, poster: undefined }))
  }

  const removeNewPoster = (index) => {
    setNewPosters((current) => current.filter((_, i) => i !== index))
    setPrimaryNewIndex((current) => (current >= index && current > 0 ? current - 1 : current))
  }

  const removeExisting = (id) => {
    setRemovedIds((current) => [...current, id])
  }

  const validate = () => {
    const next = {}
    const eventEndPayload = eventEndDateTimeValue(values.tanggal_event, values.start_time, values.end_time)
    if (!values.judul.trim()) next.judul = 'Judul event wajib diisi.'
    if (!values.deskripsi.trim()) next.deskripsi = 'Deskripsi event wajib diisi.'
    if (!values.tanggal_event) next.tanggal_event = 'Tanggal event wajib diisi.'
    else if (values.tanggal_event < todayInputValue()) next.tanggal_event = 'Tanggal event tidak boleh sebelum hari ini.'
    // Jam opsional; bila diisi, tidak boleh sudah lewat.
    if (!next.tanggal_event) {
      if (values.start_time) {
        if (hasEventStarted(values)) next.start_time = 'Jam mulai event tidak boleh sebelum waktu saat ini.'
      } else if (values.end_time && parseLocalDateTime(eventEndPayload) < nowWib()) {
        next.end_time = 'Jam selesai event tidak boleh sebelum waktu saat ini.'
      }
    }
    if (!values.id_kategori) next.id_kategori = 'Kategori event wajib dipilih.'
    else if (isCustomCategory && !values.tag.trim()) next.tag = 'Tag wajib diisi untuk kategori Lainnya.'
    if (!values.tautan_pendaftaran.trim()) next.tautan_pendaftaran = 'Tautan pendaftaran wajib diisi.'
    else if (!/^https?:\/\/.+/i.test(values.tautan_pendaftaran.trim())) next.tautan_pendaftaran = 'Tautan pendaftaran harus berupa URL yang valid.'
    // Aturan dan kalimat pesan periode disamakan dengan BE.
    if (!values.periode_mulai) next.periode_mulai = 'Periode mulai pendaftaran wajib diisi'
    if (!values.periode_selesai) next.periode_selesai = 'Periode selesai pendaftaran wajib diisi'
    if (values.periode_mulai && values.periode_selesai && values.periode_selesai < values.periode_mulai) {
      next.periode_selesai = 'Periode selesai pendaftaran harus sama dengan atau setelah periode mulai'
    }
    if (values.periode_selesai && eventEndPayload) {
      const periodeSelesai = normalizeDateTime(values.periode_selesai)
      if (periodeSelesai > eventEndPayload) {
        next.periode_selesai = 'Periode selesai pendaftaran harus sebelum atau sama dengan waktu pelaksanaan event'
      }
    }
    if (values.start_time && values.end_time && sliceTime(values.end_time) < sliceTime(values.start_time)) {
      next.end_time = 'Jam selesai event harus sama dengan atau setelah jam mulai.'
    }
    if (totalPosters === 0) next.poster = 'Minimal unggah 1 poster.'
    return next
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    const nextErrors = validate()
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const formData = new FormData()
    formData.append('judul', values.judul.trim())
    formData.append('deskripsi', values.deskripsi.trim())
    if (isChanged(values.tanggal_event, initialTanggal.current)) {
      formData.append('tanggal_event', sliceDate(values.tanggal_event))
    }
    formData.append('start_time', sliceTime(values.start_time))
    formData.append('end_time', sliceTime(values.end_time))
    formData.append('location_name', (values.location_name ?? '').trim())
    formData.append('latitude', values.latitude !== '' && values.latitude != null ? String(values.latitude) : '')
    formData.append('longitude', values.longitude !== '' && values.longitude != null ? String(values.longitude) : '')
    formData.append('tautan_pendaftaran', values.tautan_pendaftaran.trim())
    if (values.periode_mulai && isChanged(values.periode_mulai, initialPeriodeMulai.current)) formData.append('periode_mulai', normalizeDateTime(values.periode_mulai))
    if (values.periode_selesai && isChanged(values.periode_selesai, initialPeriodeSelesai.current)) formData.append('periode_selesai', normalizeDateTime(values.periode_selesai))
    formData.append('jangkauan_publikasi', values.jangkauan_publikasi)
    if (isCustomCategory) {
      formData.append('tag', values.tag.trim())
    } else {
      formData.append('id_kategori', values.id_kategori)
    }

    newPosters.forEach((file) => formData.append('poster[]', file))

    if (isEdit) {
      removedIds.forEach((id) => formData.append('hapus_poster_id[]', String(id)))
      if (primaryExistingId != null && !removedIds.includes(primaryExistingId)) {
        formData.append('poster_utama_id', String(primaryExistingId))
      }
    }
    formData.append('poster_utama_index', String(primaryNewIndex))

    participants.forEach((item, index) => {
      formData.append(`organisasi_terlibat[${index}][id_organisasi]`, String(item.id_organisasi))
      formData.append(`organisasi_terlibat[${index}][jenis]`, item.jenis)
    })

    if (!isEdit) { try { sessionStorage.removeItem("ormavers:draft-event-baru") } catch { void 0 } }
    onSubmit(formData)
  }

  return (
    <form className="event-form" onSubmit={handleSubmit} noValidate>
      <section className="event-form__card card">
        <div className="event-form__group">
          <h2>Informasi Event</h2>

          <div className="event-form__row">
            <TextInput id="ev-judul" name="judul" label="Judul event" value={values.judul} onChange={update} placeholder="Contoh: Seminar Nasional AI 2026" required error={errors.judul} />
            <EventCategoryDropdown id="ev-kategori" name="id_kategori" label="Kategori" value={values.id_kategori} onChange={update} categories={categories} placeholder="Pilih kategori" required error={errors.id_kategori} />
          </div>

          {isCustomCategory && (
            <TextInput id="ev-tag" name="tag" label="Tag kategori" value={values.tag} onChange={update} placeholder="Tulis tag kategori" required error={errors.tag} />
          )}

          <FormField id="ev-deskripsi" label="Deskripsi" required error={errors.deskripsi}>
            <textarea id="ev-deskripsi" name="deskripsi" className="form-input event-form__textarea" rows={5} maxLength={MAX_DESKRIPSI} value={values.deskripsi} onChange={update} placeholder="Jelaskan ringkasan, tujuan, dan peserta event..." />
            <span className="event-form__counter">{values.deskripsi.length}/{MAX_DESKRIPSI} karakter</span>
          </FormField>

          <div className="event-form__row3">
            <FormField id="ev-tanggal" label="Tanggal event" required error={errors.tanggal_event}>
              <input
                id="ev-tanggal"
                name="tanggal_event"
                type="date"
                className="form-input"
                value={values.tanggal_event}
                onChange={update}
                min={todayInputValue()}
              />
            </FormField>

            <FormField id="ev-periode" label="Periode pendaftaran" required error={errors.periode_mulai || errors.periode_selesai}>
              <div className="dtf__range">
                <DateTimeField id="ev-periode" name="periode_mulai" value={values.periode_mulai} onChange={update} placeholder="Mulai" />
                <DateTimeField id="ev-periode-selesai" name="periode_selesai" value={values.periode_selesai} onChange={update} placeholder="Selesai" />
              </div>
            </FormField>

            <TextInput id="ev-tautan" name="tautan_pendaftaran" type="url" label="Tautan pendaftaran" value={values.tautan_pendaftaran} onChange={update} placeholder="https://forms.gle/contoh-link" required error={errors.tautan_pendaftaran} />
          </div>

          <div className="event-form__row">
            <FormField id="ev-start-time" label="Jam mulai event" error={errors.start_time}>
              <TimeField
                id="ev-start-time"
                name="start_time"
                value={values.start_time}
                onChange={update}
                hasError={Boolean(errors.start_time)}
                ariaLabel="Jam mulai event WIB"
              />
            </FormField>

            <FormField id="ev-end-time" label="Jam selesai event" error={errors.end_time}>
              <TimeField
                id="ev-end-time"
                name="end_time"
                value={values.end_time}
                onChange={update}
                hasError={Boolean(errors.end_time)}
                ariaLabel="Jam selesai event WIB"
              />
            </FormField>
          </div>

          <div className="event-form__group" style={{ marginTop: 8 }}>
            <h2>Lokasi &amp; Titik GPS Event</h2>
            <TextInput
              id="ev-location-name"
              name="location_name"
              label="Nama tempat / gedung"
              value={values.location_name}
              onChange={update}
              placeholder="Contoh: Auditorium Kampus 3 UMM, Malang"
              error={errors.location_name}
            />
            <EventLocationPicker
              latitude={values.latitude}
              longitude={values.longitude}
              locationName={values.location_name}
              onChange={({ latitude, longitude, suggestedName }) => {
                setValues((current) => ({
                  ...current,
                  latitude,
                  longitude,
                  location_name: current.location_name || suggestedName || '',
                }))
              }}
            />
          </div>
        </div>

        <div className="event-form__group">
          <h2>Poster</h2>
          <p className="event-form__section-desc">JPG/JPEG, maksimal 2 MB per file, maksimal 3 poster. Tandai satu sebagai poster utama.</p>

          <div className="event-form__poster-grid">
            {keptExisting.map((poster, index) => (
              <div className="event-form__poster-slot is-filled" key={`existing-${poster.id}`}>
                {posterSrc(poster)
                  ? (
                    <button
                      type="button"
                      className="event-form__poster-zoom image-zoom-trigger"
                      aria-label={`Perbesar poster ${poster.nama_file_asli ?? ''}`.trim()}
                      onClick={(event) => {
                        event.stopPropagation()
                        const validBefore = keptExisting
                          .slice(0, index)
                          .filter((item) => posterSrc(item))
                          .length
                        setPosterPreview(validBefore)
                      }}
                    >
                      <img src={posterSrc(poster)} alt={poster.nama_file_asli ?? 'Poster'} />
                    </button>
                  )
                  : <span className="event-form__poster-empty"><AdminIcon name="image" size={22} /></span>}
                <label className="event-form__poster-utama">
                  <input
                    type="radio"
                    name="poster_utama_existing"
                    checked={primaryExistingId === poster.id}
                    onChange={() => setPrimaryExistingId(poster.id)}
                  />
                  <span>Utama</span>
                </label>
                <button type="button" className="event-form__poster-remove" onClick={() => removeExisting(poster.id)} aria-label="Hapus poster">
                  <AdminIcon name="trash" size={13} />
                </button>
              </div>
            ))}

            {newPosters.map((file, index) => (
              <div className="event-form__poster-slot is-filled" key={`new-${file.name}-${index}`}>
                {newPosterUrls[index]
                  ? (
                    <button
                      type="button"
                      className="event-form__poster-zoom image-zoom-trigger"
                      aria-label={`Perbesar poster ${file.name}`}
                      onClick={(event) => {
                        event.stopPropagation()
                        setPosterPreview(existingPosterUrls.length + index)
                      }}
                    >
                      <img src={newPosterUrls[index]} alt={file.name} />
                    </button>
                  )
                  : null}
                <label className="event-form__poster-utama">
                  <input type="radio" name="poster_utama" checked={primaryNewIndex === index} onChange={() => setPrimaryNewIndex(index)} />
                  <span>Utama</span>
                </label>
                <button type="button" className="event-form__poster-remove" onClick={() => removeNewPoster(index)} aria-label="Hapus poster">
                  <AdminIcon name="trash" size={13} />
                </button>
              </div>
            ))}

            {Array.from({ length: emptySlots }).map((_, index) => (
              <label
                className="event-form__poster-slot"
                key={`empty-${index}`}
                onDragOver={(event) => { event.preventDefault(); event.currentTarget.classList.add('is-dragover') }}
                onDragLeave={(event) => event.currentTarget.classList.remove('is-dragover')}
                onDrop={(event) => {
                  event.preventDefault()
                  event.currentTarget.classList.remove('is-dragover')
                  addPosterFile(event.dataTransfer.files?.[0])
                }}
              >
                <input
                  type="file"
                  accept=".jpg,.jpeg,image/jpeg"
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    event.target.value = ''
                    addPosterFile(file)
                  }}
                />
                <AdminIcon name="upload-cloud" size={20} />
                <strong>+ Poster</strong>
                <small>JPG/JPEG · maks 2 MB</small>
              </label>
            ))}
          </div>

          {errors.poster && <p className="event-form__error" role="alert">{errors.poster}</p>}
        </div>

        <div className="event-form__group">
          <h2>Jangkauan Publikasi</h2>
          <div className="event-form__jangkauan" role="radiogroup" aria-label="Jangkauan publikasi">
            {JANGKAUAN_OPTIONS.map((option) => {
              const active = values.jangkauan_publikasi === option.value
              return (
                <button
                  type="button"
                  key={option.value}
                  role="radio"
                  aria-checked={active}
                  className={`event-form__jangkauan-option${active ? ' is-active' : ''}`}
                  onClick={() => setValues((current) => ({ ...current, jangkauan_publikasi: option.value }))}
                >
                  {active && <AdminIcon name="check-circle" size={16} />}
                  <span>{option.label}</span>
                </button>
              )
            })}
          </div>
        </div>

        <EventOrganizationPicker selected={participants} onChange={setParticipants} organisasiPembuat={organisasiPembuat} terundang={terundang} terundangNama={terundangNama} />

        {eventId && <EventSentInvitations eventId={eventId} eventTitle={values.judul} />}

        {error && <FormMessage variant="error">{error}</FormMessage>}

        <div className="event-form__actions">
          <button type="button" className="event-secondary-button event-form__cancel" onClick={onCancel} disabled={submitting}>Batal</button>
          <SubmitButton loading={submitting} loadingText="Menyimpan…">{isEdit ? 'Simpan perubahan' : 'Simpan Event'}</SubmitButton>
        </div>
      </section>

      {posterPreview !== null && allPosterUrls.length > 0 && (
        <ImageLightbox
          images={allPosterUrls}
          initialIndex={posterPreview}
          alt="Pratinjau poster event"
          onClose={() => setPosterPreview(null)}
        />
      )}
    </form>
  )
}

export default EventForm
