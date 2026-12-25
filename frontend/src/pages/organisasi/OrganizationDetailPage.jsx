import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import Swal from 'sweetalert2'
import AdminIcon from '../../components/admin/AdminIcon.jsx'
import ImageWithFallback from '../../components/ImageWithFallback.jsx'
import ImageLightbox from '../../components/ImageLightbox.jsx'
import PageHeader from '../../components/PageHeader.jsx'
import ReportContentModal from '../../components/ReportContentModal.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { getOrganizationDetail } from '../../api/orgApi.js'
import { getMyRegistrationStatus } from '../../api/registrationStatusApi.js'
import { startConversation } from '../../api/chat.js'
import '../../styles/organization-directory.css'

function toDocumentationArray(value) {
  if (Array.isArray(value)) return value.filter(Boolean)
  if (typeof value === 'string' && value.trim()) return [value]
  return []
}

const CONTACT_LINKS = [
  { key: 'wa', label: 'WhatsApp', icon: 'message' },
  { key: 'instagram', label: 'Instagram', icon: 'camera' },
  { key: 'email', label: 'Email', icon: 'mail' },
  { key: 'tiktok', label: 'TikTok', icon: 'music-tiktok' },
]

const ORGANIZATION_PREFIXES = ['HMJ', 'UKM', 'BEM']

function extractYouTubeId(url) {
  if (!url) return null
  const match = String(url).trim().match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i)
  return match?.[1] ?? null
}

function DetailPortfolioYouTube({ url, title }) {
  const [embedOpen, setEmbedOpen] = useState(false)
  if (!url) return null
  const videoId = extractYouTubeId(url)
  return (
    <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start' }}>
      {videoId && !embedOpen && (
        <button
          type="button"
          onClick={() => setEmbedOpen(true)}
          aria-label={`Putar video YouTube ${title || ''}`}
          style={{ position: 'relative', display: 'block', width: '100%', maxWidth: 260, aspectRatio: '16/9', border: 0, padding: 0, borderRadius: 10, overflow: 'hidden', background: '#0f172a', cursor: 'pointer' }}
        >
          <img src={`https://img.youtube.com/vi/${videoId}/hqdefault.jpg`} alt={`Thumbnail YouTube ${title || ''}`} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', opacity: 0.92 }} />
          <span aria-hidden="true" style={{ position: 'absolute', inset: 0, margin: 'auto', width: 44, height: 44, borderRadius: '50%', background: 'rgba(220,38,38,0.92)', color: '#fff', display: 'grid', placeItems: 'center', fontSize: 16 }}>▶</span>
        </button>
      )}
      {videoId && embedOpen && (
        <div style={{ width: '100%', maxWidth: 360, aspectRatio: '16/9', borderRadius: 10, overflow: 'hidden', background: '#0f172a' }}>
          <iframe
            src={`https://www.youtube.com/embed/${videoId}?autoplay=1`}
            title={title || 'Video YouTube Portofolio'}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            style={{ width: '100%', height: '100%', border: 0, display: 'block' }}
          />
        </div>
      )}
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 8, background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', fontSize: '0.78rem', fontWeight: 700, textDecoration: 'none' }}
      >
        <AdminIcon name="link" size={13} /> Tonton di YouTube
      </a>
    </div>
  )
}

function getInitials(name = '') {
  const words = name.split(/\s+/).filter(Boolean)
  const meaningful = words.length > 1 && ORGANIZATION_PREFIXES.includes(words[0].toUpperCase()) ? words.slice(1) : words
  return meaningful.slice(0, 2).map((word) => word[0].toUpperCase()).join('')
}

function normalizeContactUrl(url, jenis) {
  if (!url) return ''
  if (/^(https?:|mailto:|tel:)/i.test(url)) return url
  if (jenis === 'email' && url.includes('@')) return `mailto:${url.trim()}`
  // wa.me memakai kode negara, jadi awalan 0 diganti 62.
  if (/^\+?\d[\d\s-]+$/.test(url)) return `https://wa.me/${url.replace(/\D/g, '').replace(/^0/, '62')}`
  return `https://${url}`
}

function groupPortfolioByYear(items = []) {
  return items.reduce((groups, item) => {
    const year = item.tahun ?? 'Lainnya'
    const group = groups.find((entry) => String(entry.year) === String(year))
    if (group) group.items.push(item)
    else groups.push({ year, items: [item] })
    return groups
  }, []).sort((a, b) => Number(b.year) - Number(a.year))
}

function DetailPortfolioDescription({ text }) {
  const [isExpanded, setIsExpanded] = useState(false)

  if (!text) return null

  return (
    <div className="organization-detail-portfolio-desc">
      <p className={isExpanded ? '' : 'is-clamped'}>
        {text}
      </p>
      {text.length > 120 && (
        <button
          type="button"
          className="organization-detail-portfolio-toggle"
          onClick={() => setIsExpanded((prev) => !prev)}
        >
          {isExpanded ? 'Sembunyikan' : 'Selengkapnya'}
          <AdminIcon name={isExpanded ? 'chevron-up' : 'chevron-down'} size={12} />
        </button>
      )}
    </div>
  )
}

function OrganizationDetailPage() {
  const { user, roles } = useAuth()
  const roleNames = roles.map((role) => typeof role === 'string' ? role : role?.name).filter(Boolean)
  const openContact = (contact) => {
    const url = normalizeContactUrl(contact?.tautan, contact?.jenis)
    if (url) window.open(url, '_blank', 'noopener,noreferrer')
    else Swal.fire({ icon: 'info', title: 'Kontak belum tersedia', text: 'Tautan kontak ini belum diisi oleh organisasi.', confirmButtonColor: '#2563eb' })
  }
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [chatStarting, setChatStarting] = useState(false)

  const handleStartChat = async () => {
    if (!organizationId || chatStarting) return

    setChatStarting(true)
    try {
      const result = await startConversation({
        id_organisasi_tujuan: organizationId,
      })
      const data = result?.data ?? result
      const conversation = data?.percakapan ?? data
      const conversationId = conversation?.id_percakapan ?? conversation?.id

      if (!conversationId) {
        throw new Error('ID percakapan tidak ditemukan.')
      }

      navigate(
        pathname.startsWith('/admin/') ? '/admin/chat' : '/verifikasi/chat',
        { state: { conversationId } }
      )
    } catch (error) {
      Swal.fire({
        icon: 'error',
        title: 'Chat gagal dibuka',
        text: error.response?.data?.message || error.message || 'Silakan coba lagi.',
        confirmButtonColor: '#2563eb',
      })
    } finally {
      setChatStarting(false)
    }
  }
  const { universityId, organizationId } = useParams()
  const [university, setUniversity] = useState(null)
  const [organization, setOrganization] = useState(null)
  const [myOrganizationId, setMyOrganizationId] = useState(null)
  const [myOrganizationLoaded, setMyOrganizationLoaded] = useState(false)

  const isOwnOrganization =
    myOrganizationId != null &&
    organization?.id != null &&
    String(myOrganizationId) === String(organization.id)

  const canReport = myOrganizationLoaded
    && !isOwnOrganization
    && user?.peran === 'akun_organisasi'
    && (roleNames.includes('akun_bem') || roleNames.includes('akun_hmj_ukm'))
  // Chat hanya dimulai oleh Akun Organisasi ke organisasi lain (SKPL 1-44, sama dengan aturan BE).
  const canStartChat = canReport
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lightbox, setLightbox] = useState(null)
  const [reportTarget, setReportTarget] = useState(null)
  const portfolioGroups = groupPortfolioByYear(organization?.portfolio)
  const directoryRoot = pathname.startsWith('/superadmin/')
    ? '/superadmin/direktori'
    : pathname.startsWith('/admin/')
      ? '/admin/direktori'
      : pathname.startsWith('/verifikasi/')
        ? '/verifikasi/direktori'
        : '/direktori'
  const directoryPath = `${directoryRoot}/universitas/${universityId}`

  useEffect(() => {
    let active = true

    getMyRegistrationStatus()
      .then((result) => {
        if (!active) return

        const data = result?.data?.data ?? result?.data ?? result
        const ownOrganization = data?.organisasi ?? data?.organisasiDetail

        setMyOrganizationId(
          ownOrganization?.id_organisasi ?? ownOrganization?.id ?? null
        )
      })
      .catch((error) => {
        console.error('Gagal mengambil organisasi akun login:', error)
      })
      .finally(() => {
        if (active) setMyOrganizationLoaded(true)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    getOrganizationDetail(organizationId)
      .then((result) => {
        if (!active) return
        setUniversity(result?.university ?? null)
        setOrganization(result ?? null)
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message ?? 'Profil organisasi gagal dimuat.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [organizationId, universityId])

  const initials = getInitials(organization?.name) || 'OR'

  const logoNode = (
    <div className="organization-detail-logo-box">
      {organization?.logo ? (
        <button
          type="button"
          className="organization-detail-logo-zoom image-zoom-trigger"
          aria-label="Perbesar logo organisasi"
          onClick={() => setLightbox({ images: [organization.logo], index: 0 })}
        >
          <ImageWithFallback
            src={organization.logo}
            alt={organization?.name ?? 'Logo'}
            fallback={<span className="organization-detail-logo-initials">{initials}</span>}
          />
        </button>
      ) : (
        <span className="organization-detail-logo-initials">{initials}</span>
      )}
    </div>
  )

  const subtitleNode = (
    <div className="organization-detail-pills">
      <span className="organization-detail-pill organization-detail-pill--univ">
        <AdminIcon name="building" size={13} />
        {university?.label ?? 'Kampus belum tersedia'}
      </span>
      {organization?.type && (
        <span className="organization-detail-pill organization-detail-pill--type">
          {organization.type}
        </span>
      )}
      {organization?.bidang?.nama_bidang && (
        <span className="organization-detail-pill organization-detail-pill--type">
          {organization.bidang.nama_bidang}
        </span>
      )}
    </div>
  )

  return (
    <main className="organization-detail-main">
      <PageHeader
        title={organization?.name ?? (loading ? 'Memuat...' : 'Profil Organisasi')}
        subtitle={subtitleNode}
        breadcrumb={[
          { label: 'Direktori Organisasi', to: directoryRoot },
          { label: university?.label ?? 'Kampus', to: directoryPath },
          organization?.name ?? 'Organisasi'
        ]}
        icon={logoNode}
        backTo={directoryPath}
        badge="Organisasi Terverifikasi"
      />

      {loading && <div className="organization-directory-state">Memuat profil organisasi...</div>}
      {!loading && error && <div className="organization-directory-state organization-directory-state--error" role="alert">{error}</div>}
      {!loading && !error && !organization && <div className="organization-directory-state">Profil organisasi tidak ditemukan.</div>}
      {!loading && !error && organization && (
        <div className="organization-detail-layout">
          <div className="organization-detail-main-col">
            <section className="organization-detail-card">
              <header className="organization-detail-card__head">
                <AdminIcon name="info" size={18} />
                <h2>Deskripsi</h2>
              </header>
              {organization.deskripsi ? (
                <p>{organization.deskripsi}</p>
              ) : (
                <p className="organization-detail-empty">Deskripsi organisasi belum tersedia.</p>
              )}
            </section>
            <section className="organization-detail-card">
              <header className="organization-detail-card__head">
                <AdminIcon name="folder-special" size={18} />
                <h2>Portofolio</h2>
              </header>
              {portfolioGroups.length ? (
                <div className="organization-detail-portfolio-list">
                  {portfolioGroups.map((group) => (
                    <div className="organization-detail-portfolio-year" key={group.year}>
                      <h3><AdminIcon name="calendar" size={16} /> {group.year}</h3>
                      {group.items.map((item) => {
                        const documentation = toDocumentationArray(item.dokumentasi)
                        return (
                          <article className="organization-detail-portfolio-item" key={item.id_portofolio}>
                            <div className="organization-detail-portfolio-thumb">
                              {documentation.length ? (
                                <button
                                  type="button"
                                  className="organization-detail-portfolio-thumb__zoom image-zoom-trigger"
                                  aria-label={`Perbesar dokumentasi ${item.judul || ''}`.trim()}
                                  onClick={(event) => {
                                    event.stopPropagation()
                                    setLightbox({ images: documentation, index: 0 })
                                  }}
                                >
                                  <ImageWithFallback
                                    src={documentation[0]}
                                    alt={item.judul}
                                    fallback={<AdminIcon name="image" size={22} />}
                                  />
                                </button>
                              ) : (
                                <span className="organization-detail-portfolio-thumb__empty">
                                  <AdminIcon name="image" size={22} />
                                </span>
                              )}
                              {documentation.length > 1 && (
                                <span className="organization-detail-portfolio-thumb__count">{documentation.length} foto</span>
                              )}
                            </div>
                            <div className="organization-detail-portfolio-copy">
                              <span className="organization-detail-portfolio-year-badge">
                                {item.tahun}
                              </span>
                              <h4>{item.judul}</h4>
                              <DetailPortfolioDescription text={item.deskripsi} />
                              <DetailPortfolioYouTube url={item.youtube_url} title={item.judul} />
                              {canReport && item.id_portofolio && (
                                <button
                                  type="button"
                                  className="organization-detail-portfolio-report"
                                  onClick={() => setReportTarget(item.id_portofolio)}
                                >
                                  <AdminIcon name="flag" size={14} /> Laporkan
                                </button>
                              )}
                            </div>
                          </article>
                        )
                      })}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="organization-detail-empty">Belum ada portofolio yang tersedia.</p>
              )}
            </section>
          </div>
          <aside className="organization-detail-side-col">
            <section className="organization-detail-card organization-detail-contact">
              <header className="organization-detail-card__head">
                <AdminIcon name="contact-page" size={18} />
                <div>
                  <h2>Contact Person</h2>
                  <p>Hubungi organisasi melalui tautan berikut.</p>
                </div>
              </header>
              <div className="organization-detail-contact__list">
                {CONTACT_LINKS.map((item) => {
                  const contact = organization.contacts?.find((entry) => entry.jenis === item.key)
                  return (
                    <button type="button" className="organization-detail-contact__link" key={item.key} onClick={() => openContact(contact)}>
                      <AdminIcon name={item.icon} size={16} /> {item.label}
                    </button>
                  )
                })}
              </div>
            </section>

            {canStartChat && (
              <section className="organization-detail-card organization-detail-chat">
                <header className="organization-detail-card__head">
                  <AdminIcon name="message-circle" size={19} />
                  <div>
                    <h2>Chat Ormavers</h2>
                    <p>Hubungi organisasi secara langsung melalui chat Ormavers.</p>
                  </div>
                </header>
                <button
                  type="button"
                  className="organization-detail-chat__button"
                  onClick={handleStartChat}
                  disabled={chatStarting}
                >
                  <AdminIcon name="message" size={16} />
                  {chatStarting ? 'Membuka chat...' : 'Mulai chat'}
                </button>
              </section>
            )}
          </aside>
        </div>
      )}

      {reportTarget && (
        <ReportContentModal
          jenisKonten="portofolio"
          idKonten={reportTarget}
          onClose={() => setReportTarget(null)}
        />
      )}

      {lightbox && (
        <ImageLightbox
          images={lightbox.images}
          initialIndex={lightbox.index}
          alt={organization?.name ?? 'Pratinjau gambar organisasi'}
          onClose={() => setLightbox(null)}
        />
      )}
    </main>
  )
}

export default OrganizationDetailPage
