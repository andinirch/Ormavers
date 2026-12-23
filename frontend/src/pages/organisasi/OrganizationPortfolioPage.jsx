import { useEffect, useMemo, useState } from 'react'
import Swal from 'sweetalert2'
import AdminIcon from '../../components/admin/AdminIcon.jsx'
import ImageWithFallback from '../../components/ImageWithFallback.jsx'
import ImageLightbox from '../../components/ImageLightbox.jsx'
import BidangSelect from '../../components/BidangSelect.jsx'
import PageHeader from '../../components/PageHeader.jsx'
import { useObjectUrl } from '../../hooks/useObjectUrl.js'
import { assetUrl } from '../../api/api.js'

function toDocumentationArray(value) {
  if (Array.isArray(value)) return value.filter(Boolean)
  if (typeof value === 'string' && value.trim()) return [value]
  return []
}

function normalizePortfolioItems(items) {
  return items.map((item) => ({
    ...item,
    dokumentasi: toDocumentationArray(item.dokumentasi)
      .map((value) => assetUrl(value))
      .filter(Boolean),
  }))
}
import { listOrganizationPortfolios, getOrganizationPortfolio, createOrganizationPortfolio, updateOrganizationPortfolio, deleteOrganizationPortfolio } from '../../api/organizationManagement.js'
import '../../styles/organization-portfolio.css'

const MAX_FILE_BYTES = 5 * 1024 * 1024
const EMPTY_FORM = { judul: '', tahun: '', deskripsi: '', youtube_url: '' }

function extractYouTubeId(url) {
  if (!url) return null
  const raw = String(url).trim()
  const match = raw.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i)
  return match?.[1] ?? null
}

function isValidYouTubeUrl(url) {
  if (!url || !String(url).trim()) return true
  return /^(https?:\/\/)?(www\.)?(youtube\.com\/(watch\?v=|shorts\/|embed\/)|youtu\.be\/)[A-Za-z0-9_-]{6,}/i.test(String(url).trim())
}

function YouTubePreview({ url, title }) {
  const [embedOpen, setEmbedOpen] = useState(false)
  if (!url) return null
  const videoId = extractYouTubeId(url)
  return (
    <div className="portfolio-youtube-preview">
      {videoId && !embedOpen && (
        <button
          type="button"
          className="portfolio-youtube-thumb"
          onClick={() => setEmbedOpen(true)}
          aria-label={`Putar video YouTube ${title || ''}`}
        >
          <img src={`https://img.youtube.com/vi/${videoId}/hqdefault.jpg`} alt={`Thumbnail YouTube ${title || ''}`} loading="lazy" />
          <span className="portfolio-youtube-play" aria-hidden="true">▶</span>
        </button>
      )}
      {videoId && embedOpen && (
        <div className="portfolio-youtube-embed">
          <iframe
            src={`https://www.youtube.com/embed/${videoId}?autoplay=1`}
            title={title || 'Video YouTube Portofolio'}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      )}
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="portfolio-youtube-link"
      >
        <AdminIcon name="link" size={13} /> Tonton di YouTube
      </a>
    </div>
  )
}

function toList(result) {
  const data = result?.data
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.portofolio)) return data.portofolio
  return []
}

function errorMessage(error, fallback) {
  const errors = error.response?.data?.errors
  const first = errors ? Object.values(errors).flat()[0] : null
  return first ?? error.response?.data?.message ?? fallback
}

function PortfolioDescription({ text }) {
  const [isExpanded, setIsExpanded] = useState(false)

  if (!text) return null

  return (
    <div className="organization-portfolio-card__desc">
      <p className={isExpanded ? '' : 'is-clamped'}>
        {text}
      </p>
      {text.length > 120 && (
        <button
          type="button"
          className="organization-portfolio-card__toggle"
          onClick={() => setIsExpanded((prev) => !prev)}
        >
          {isExpanded ? 'Sembunyikan' : 'Selengkapnya'}
          <AdminIcon name={isExpanded ? 'chevron-up' : 'chevron-down'} size={12} />
        </button>
      )}
    </div>
  )
}

function Thumbnail({ urls, title, onOpen }) {
  const list = toDocumentationArray(urls)
  const imageUrl = list[0]
  const isImage = Boolean(imageUrl)
  
  // Fallback component untuk gambar yang gagal load
  const fallbackComponent = (
    <div style={{ 
      display: 'flex', 
      alignItems: 'center', 
      justifyContent: 'center',
      width: '100%',
      height: '100%',
      backgroundColor: '#f3f4f6',
      color: '#9ca3af'
    }}>
      <AdminIcon name="image" size={24} />
    </div>
  )
  
  return <div className="organization-portfolio-thumb">
    {isImage
      ? (
        <>
          <button
            type="button"
            className="organization-portfolio-thumb__zoom image-zoom-trigger"
            aria-label={`Perbesar dokumentasi ${title || ''}`.trim()}
            onClick={(event) => {
              event.stopPropagation()
              onOpen?.(list, 0)
            }}
          >
            <ImageWithFallback 
               src={imageUrl}
               alt={title}
              fallback={fallbackComponent}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </button>
          <em><AdminIcon name="image" size={11} /> Foto{list.length > 1 ? ` (${list.length})` : ''}</em>
        </>
      )
      : <span><AdminIcon name="image" size={24} /></span>}
  </div>
}

function OrganizationPortfolioPage() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [year, setYear] = useState('')
  const [form, setForm] = useState(EMPTY_FORM)
  const [file, setFile] = useState(null)
  const [editing, setEditing] = useState(null)
  const [fieldError, setFieldError] = useState('')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [lightbox, setLightbox] = useState(null)
  const filePreviewUrl = useObjectUrl(file)

  const loadData = async () => {
    setLoading(true)
    setError('')
    try {
      setItems(normalizePortfolioItems(toList(await listOrganizationPortfolios())))
    } catch (requestError) {
      setError(errorMessage(requestError, 'Portofolio gagal dimuat.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    queueMicrotask(() => { loadData() })
  }, [])

  const years = useMemo(() => [...new Set(items.map((item) => item.tahun))].sort((a, b) => b - a), [items])
  const groups = useMemo(() => years
    .filter((value) => !year || String(value) === year)
    .map((value) => ({ year: value, items: items.filter((item) => item.tahun === value) })), [items, years, year])

  const yearOptions = useMemo(() => {
    const current = new Date().getFullYear() + 1
    return Array.from({ length: current - 2000 + 1 }, (_, index) => current - index)
  }, [])

  const resetForm = () => {
    setForm(EMPTY_FORM)
    setFile(null)
    setEditing(null)
    setFieldError('')
  }

  const updateField = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }))

  const chooseFile = (event) => {
    const chosen = event.target.files?.[0] ?? null
    event.target.value = ''
    if (!chosen) return
    if (!/^image\/(jpeg|png)$/.test(chosen.type)) { setFieldError('Dokumentasi harus berupa gambar JPG atau PNG.'); return }
    if (chosen.size > MAX_FILE_BYTES) { setFieldError('Ukuran dokumentasi maksimal 5 MB.'); return }
    setFieldError('')
    setFile(chosen)
  }

  const startEdit = async (item) => {
    setFile(null)
    setFieldError('')
    try {
      // Ambil detail terbaru dari backend; bila gagal, pakai data dari daftar.
      const result = await getOrganizationPortfolio(item.id_portofolio)
      const normalized = normalizePortfolioItems([result?.data ?? item])[0]
      setEditing(normalized)
      setForm({
        judul: normalized.judul ?? '',
        tahun: String(normalized.tahun ?? ''),
        deskripsi: normalized.deskripsi ?? '',
        youtube_url: normalized.youtube_url ?? '',
      })
    } catch {
      setEditing(item)
      setForm({
        judul: item.judul ?? '',
        tahun: String(item.tahun ?? ''),
        deskripsi: item.deskripsi ?? '',
        youtube_url: item.youtube_url ?? '',
      })
    }
  }

  const submit = async (event) => {
    event.preventDefault()
    if (!form.judul.trim() || !form.tahun || !form.deskripsi.trim()) { setFieldError('Nama kegiatan, tahun, dan deskripsi wajib diisi.'); return }
    if (form.youtube_url.trim() && !isValidYouTubeUrl(form.youtube_url)) { setFieldError('Link YouTube harus berupa URL youtube.com atau youtu.be yang valid.'); return }
    if (!editing && !file) { setFieldError('Dokumentasi wajib diunggah.'); return }
    setSaving(true)
    setFieldError('')
    try {
      const base = {
        judul: form.judul.trim(),
        tahun: form.tahun,
        deskripsi: form.deskripsi.trim(),
        youtube_url: form.youtube_url.trim() || '',
      }
      let payload
      if (file) {
        payload = new FormData()
        Object.entries(base).forEach(([key, value]) => {
          if (value !== '' || key !== 'youtube_url') payload.append(key, value)
        })
        if (base.youtube_url) payload.append('youtube_url', base.youtube_url)
        payload.append('dokumentasi', file)
      } else {
        payload = {
          ...base,
          youtube_url: base.youtube_url || null,
          dokumentasi: Array.isArray(editing.dokumentasi) ? editing.dokumentasi[0] : editing.dokumentasi,
        }
      }
      const result = editing
        ? await updateOrganizationPortfolio(editing.id_portofolio, payload)
        : await createOrganizationPortfolio(payload)
      const list = toList(result)
      if (list.length) setItems(normalizePortfolioItems(list)); else await loadData()
      resetForm()
      await Swal.fire({ icon: 'success', title: 'Berhasil', text: result?.message ?? 'Portofolio berhasil disimpan.', confirmButtonColor: '#2563eb' })
    } catch (requestError) {
      setFieldError(errorMessage(requestError, 'Portofolio gagal disimpan.'))
    } finally {
      setSaving(false)
    }
  }

  const remove = async (item) => {
    const confirmed = await Swal.fire({
      iconHtml: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16" /><path d="M10 11v6M14 11v6" /><path d="M6 7l1 14h10l1-14M9 7V4h6v3" /></svg>',
      title: 'Hapus portofolio?',
      text: 'Portofolio yang dihapus tidak dapat dipulihkan.',
      showCancelButton: true,
      confirmButtonText: 'Hapus',
      cancelButtonText: 'Batal',
      reverseButtons: true,
      buttonsStyling: false,
      width: 360,
      customClass: {
        popup: 'portfolio-delete-popup',
        icon: 'portfolio-delete-icon',
        title: 'portfolio-delete-title',
        htmlContainer: 'portfolio-delete-text',
        actions: 'portfolio-delete-actions',
        cancelButton: 'portfolio-delete-cancel',
        confirmButton: 'portfolio-delete-confirm',
      },
    })
    if (!confirmed.isConfirmed) return
    setDeletingId(item.id_portofolio)
    try {
      const result = await deleteOrganizationPortfolio(item.id_portofolio)
      setItems((current) => current.filter((entry) => entry.id_portofolio !== item.id_portofolio))
      if (editing?.id_portofolio === item.id_portofolio) resetForm()
      await Swal.fire({ icon: 'success', title: 'Berhasil', text: result?.message ?? 'Portofolio berhasil dihapus', confirmButtonColor: '#2563eb' })
    } catch (requestError) {
      await Swal.fire({ icon: 'error', title: 'Gagal menghapus', text: errorMessage(requestError, 'Portofolio gagal dihapus.'), confirmButtonColor: '#2563eb' })
    } finally {
      setDeletingId(null)
    }
  }

  return <main className="organization-portfolio-page">
    <PageHeader
      title="Portofolio Organisasi"
      subtitle="Riwayat kegiatan dan pencapaian yang tampil di profil organisasi, disusun per tahun."
      breadcrumb={['Organisasi', 'Portofolio']}
      icon="folder-special"
    />

    <div className="organization-portfolio-layout">
      <section className="organization-portfolio-main">
        <div className="organization-portfolio-filter">
          <span><AdminIcon name="filter" size={16} /> Filter Periode</span>
          <BidangSelect
            value={year}
            options={years.map((value) => ({ value: String(value), label: String(value) }))}
            valueKey="value"
            labelKey="label"
            onChange={setYear}
            placeholder="Semua tahun"
            searchable={false}
            disabled={!years.length}
          />
        </div>

        {loading && (
          <div className="organization-portfolio-state" role="status" aria-live="polite">
            <span className="organization-portfolio-state__icon"><AdminIcon name="folder-special" size={26} /></span>
            <strong>Memuat portofolio…</strong>
          </div>
        )}
        {!loading && error && (
          <div className="organization-portfolio-state organization-portfolio-state--error" role="alert">
            <span className="organization-portfolio-state__icon"><AdminIcon name="info" size={26} /></span>
            <strong>Terjadi Kesalahan</strong>
            <p>{error}</p>
          </div>
        )}
        {!loading && !error && !groups.length && (
          <div className="organization-portfolio-state">
            <span className="organization-portfolio-state__icon"><AdminIcon name="folder-special" size={26} /></span>
            <strong>Belum ada portofolio</strong>
            <p>Tambahkan portofolio atau riwayat kegiatan organisasi melalui formulir di samping.</p>
          </div>
        )}

        {!loading && !error && groups.map((group) => <div className="organization-portfolio-year" key={group.year}>
          <div className="organization-portfolio-year__head">
            <AdminIcon name="calendar" size={16} />
            <h2>{group.year}</h2>
            <span>{group.items.length} Kegiatan</span>
          </div>
          {group.items.map((item) => <article className="organization-portfolio-card" key={item.id_portofolio}>
            <Thumbnail
              urls={item.dokumentasi}
              title={item.judul}
              onOpen={(images, index) => setLightbox({ images, index })}
            />
            <div className="organization-portfolio-card__body">
              <span className="organization-portfolio-card__year">Tahun {item.tahun}</span>
              <h3>{item.judul}</h3>
              <PortfolioDescription text={item.deskripsi} />
              <YouTubePreview url={item.youtube_url} title={item.judul} />
              <div className="organization-portfolio-card__actions">
                <button type="button" onClick={() => startEdit(item)} disabled={saving}><AdminIcon name="edit" size={13} /> Ubah</button>
                <button type="button" className="is-danger" onClick={() => remove(item)} disabled={deletingId === item.id_portofolio}><AdminIcon name="trash" size={13} /> Hapus</button>
              </div>
            </div>
          </article>)}
        </div>)}
      </section>

      <aside className="organization-portfolio-side">
        <form className="portfolio-form" onSubmit={submit} noValidate>
          <header className="portfolio-form-header">
            <span className="portfolio-form-header__icon"><AdminIcon name="plus-circle" size={18} /></span>
            <div>
              <h2 className="portfolio-form-title">{editing ? 'Ubah portofolio' : 'Tambah portofolio'}</h2>
              <p className="portfolio-form-subtitle">{editing ? 'Perbarui data lalu simpan perubahan.' : 'Pilih Ubah pada daftar untuk mengedit.'}</p>
            </div>
          </header>

          <div className="portfolio-form-field">
            <label htmlFor="portfolio-judul">Nama kegiatan atau pencapaian</label>
            <input id="portfolio-judul" className="portfolio-form-input" name="judul" value={form.judul} onChange={updateField} maxLength={200} placeholder="Contoh: Seminar Nasional AI 2026" />
          </div>

          <div className="portfolio-form-field">
            <span className="portfolio-form-label">Tahun pelaksanaan</span>
            <BidangSelect
              value={form.tahun}
              options={yearOptions.map((value) => ({ value: String(value), label: String(value) }))}
              valueKey="value"
              labelKey="label"
              onChange={(tahun) => setForm((current) => ({ ...current, tahun }))}
              placeholder="Pilih tahun"
              searchable={false}
            />
          </div>

          <div className="portfolio-form-field">
            <label htmlFor="portfolio-deskripsi">Deskripsi kegiatan</label>
            <textarea id="portfolio-deskripsi" className="portfolio-form-textarea" name="deskripsi" rows={5} value={form.deskripsi} onChange={updateField} placeholder="Ceritakan ringkasan kegiatan, tujuan, dampak, dan partisipan..." />
          </div>

          <div className="portfolio-form-field">
            <label htmlFor="portfolio-youtube">Link YouTube (opsional)</label>
            <input
              id="portfolio-youtube"
              className="portfolio-form-input"
              type="url"
              name="youtube_url"
              value={form.youtube_url}
              onChange={updateField}
              maxLength={500}
              placeholder="https://youtube.com/watch?v=... atau https://youtu.be/..."
            />
          </div>

          <div className="portfolio-form-field">
            <span className="portfolio-form-label">Dokumentasi</span>
            <label className="portfolio-form-dropzone">
              <input type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" onChange={chooseFile} />
              {filePreviewUrl ? (
                <button
                  type="button"
                  className="upload-image-preview"
                  aria-label="Perbesar pratinjau dokumentasi"
                  onClick={() => setLightbox({ images: [filePreviewUrl], index: 0 })}
                >
                  <img src={filePreviewUrl} alt="Pratinjau dokumentasi" />
                </button>
              ) : (
                <span className="portfolio-form-dropzone__icon"><AdminIcon name="upload-cloud" size={20} /></span>
              )}
              <strong>{file ? file.name : editing ? 'Unggah gambar baru (opsional)' : 'Unggah gambar'}</strong>
              <small>Format JPG atau PNG maks. 5MB</small>
            </label>
          </div>

          {fieldError && <p className="portfolio-form-error" role="alert">{fieldError}</p>}

          <button type="submit" className="portfolio-form-submit" disabled={saving}>
            <AdminIcon name="save" size={16} /> {saving ? 'Menyimpan...' : editing ? 'Simpan perubahan' : 'Simpan portofolio'}
          </button>
          {editing && <button type="button" className="portfolio-form-cancel" onClick={resetForm} disabled={saving}>Batal</button>}
        </form>
      </aside>
    </div>

    {lightbox && (
      <ImageLightbox
        images={lightbox.images}
        initialIndex={lightbox.index}
        alt="Dokumentasi portofolio"
        onClose={() => setLightbox(null)}
      />
    )}
  </main>
}

export default OrganizationPortfolioPage
