import { getMyRegistrationStatus } from '../../api/registrationStatusApi.js'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Swal from 'sweetalert2'
import PageHeader from '../../components/PageHeader.jsx'
import EventForm from '../../components/event/EventForm.jsx'
import { createEvent, getEventCategories, getEventDetail, updateEvent } from '../../api/eventManagement.js'
import { sortCategories } from '../../utils/categoryConstants.js'
import { getModerationLock, hasEventStarted, parseLocalDateTime } from '../../utils/eventStatus.js'
import '../../styles/event-management.css'

function errorMessage(error, fallback) {
  const errors = error.response?.data?.errors
  const first = errors ? Object.values(errors).flat()[0] : null
  return first ?? error.response?.data?.message ?? fallback
}

const pad = (n) => String(n).padStart(2, '0')

function toDateTimeInput(value) {
  const date = parseLocalDateTime(value)
  if (!date) return ''
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function toDateInput(value) {
  const date = parseLocalDateTime(value)
  if (!date) return ''
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function EventFormPage() {
  const [universitasPembuat, setUniversitasPembuat] = useState(null)
  const [organisasiPembuat, setOrganisasiPembuat] = useState(null)
  useEffect(() => {
    getMyRegistrationStatus()
      .then((r) => { setUniversitasPembuat(r?.data?.organisasiDetail?.id_universitas ?? null); setOrganisasiPembuat(r?.data?.organisasiDetail?.id ?? r?.data?.organisasiDetail?.id_organisasi ?? null) })
      .catch(() => setUniversitasPembuat(null))
  }, [])

  const navigate = useNavigate()
  const { eventId } = useParams()
  const isEdit = Boolean(eventId)

  const [categories, setCategories] = useState([])
  const [initialValues, setInitialValues] = useState(null)
  const [existingPosters, setExistingPosters] = useState([])
  const [canEdit, setCanEdit] = useState(true)
  const [started, setStarted] = useState(false)
  const [moderationLock, setModerationLock] = useState(null)
  const [loading, setLoading] = useState(isEdit)
  const [loadError, setLoadError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const run = async () => {
      setLoadError('')
      try {
        const categoriesResult = await getEventCategories()
        const rawList = Array.isArray(categoriesResult?.data) ? categoriesResult.data : []
        const list = sortCategories(rawList)
        if (!active) return
        setCategories(list)

        if (isEdit) {
          setLoading(true)
          const detailResult = await getEventDetail(eventId)
          if (!active) return
          const detail = detailResult?.data ?? {}
          const lainnya = list.find((item) => String(item.nama_kategori).toLowerCase() === 'lainnya')
          setCanEdit((detail.peran_organisasi ?? 'pembuat') === 'pembuat')
          setStarted(hasEventStarted(detail))
          setModerationLock(getModerationLock(detail))
          setInitialValues({
            judul: detail.judul ?? '',
            deskripsi: detail.deskripsi ?? '',
            tanggal_event: toDateInput(detail.tanggal_event || detail.waktu_event),
            start_time: detail.start_time ? String(detail.start_time).slice(0, 5) : '',
            end_time: detail.end_time ? String(detail.end_time).slice(0, 5) : '',
            location_name: detail.location_name ?? '',
            latitude: detail.latitude != null ? String(detail.latitude) : '',
            longitude: detail.longitude != null ? String(detail.longitude) : '',
            id_kategori: detail.id_kategori != null
              ? String(detail.id_kategori)
              : (detail.tag && lainnya ? String(lainnya.id) : ''),
            tag: detail.tag ?? '',
            tautan_pendaftaran: detail.tautan_pendaftaran ?? '',
            periode_mulai: toDateTimeInput(detail.periode_mulai),
            periode_selesai: toDateTimeInput(detail.periode_selesai),
            jangkauan_publikasi: detail.jangkauan_publikasi ?? 'internal',
          })
          setExistingPosters(Array.isArray(detail.posters) ? detail.posters : [])
        }
      } catch (requestError) {
        if (active) setLoadError(errorMessage(requestError, 'Data event gagal dimuat.'))
      } finally {
        if (active) setLoading(false)
      }
    }
    queueMicrotask(run)
    return () => { active = false }
  }, [eventId, isEdit])

  const handleSubmit = async (formData) => {
    // Event bisa saja mulai saat form masih terbuka.
    if (isEdit && hasEventStarted(initialValues)) {
      setStarted(true)
      return
    }
    setSubmitting(true)
    setError('')
    try {
      const result = isEdit ? await updateEvent(eventId, formData) : await createEvent(formData)
      await Swal.fire({
        icon: 'success',
        title: 'Berhasil',
        text: result?.message ?? (isEdit ? 'Event berhasil diperbarui.' : 'Event berhasil dibuat.'),
        confirmButtonColor: '#2563eb',
      })
      navigate('/verifikasi/kelola-event', { replace: true })
    } catch (requestError) {
      setError(errorMessage(requestError, isEdit ? 'Event gagal diperbarui.' : 'Event gagal disimpan.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="event-management-page">
      <PageHeader
        title={isEdit ? 'Edit Event' : 'Buat Event'}
        subtitle={isEdit ? 'Perbarui data event, poster, dan jangkauan publikasi.' : 'Lengkapi data event, poster, dan jangkauan publikasi.'}
        breadcrumb={[
          { label: 'Kelola Event', to: '/verifikasi/kelola-event' },
          isEdit ? 'Edit Event' : 'Buat Event',
        ]}
        icon="calendar"
      />

      {isEdit && loading && <div className="event-state">Memuat data event…</div>}
      {isEdit && !loading && loadError && <div className="event-state event-state--error" role="alert">{loadError}</div>}
      {isEdit && !loading && !loadError && !canEdit && (
        <div className="event-state event-state--error" role="alert">Hanya pembuat event yang dapat mengedit event ini.</div>
      )}

      {isEdit && !loading && !loadError && canEdit && (moderationLock || started) && (
        <div className="event-state event-state--error" role="alert">{moderationLock?.editMessage ?? 'Event sudah dimulai atau selesai, sehingga tidak dapat diubah.'}</div>
      )}

      {(!isEdit || (!loading && !loadError && canEdit && !moderationLock && !started)) && (
        <EventForm
          universitasPembuat={universitasPembuat}
          organisasiPembuat={organisasiPembuat}
          mode={isEdit ? 'edit' : 'create'}
          eventId={eventId}
          categories={categories}
          initialValues={initialValues ?? undefined}
          existingPosters={existingPosters}
          submitting={submitting}
          error={error}
          onSubmit={handleSubmit}
          onCancel={() => navigate('/verifikasi/kelola-event')}
        />
      )}
    </main>
  )
}

export default EventFormPage
