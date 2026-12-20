import { useEffect, useRef, useState } from 'react'
import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom'
import '../styles/page-cards.css'
import { useAuth } from '../context/AuthContext.jsx'
import { assetUrl } from '../api/api.js'
import { getMyRegistrationStatus } from '../api/registrationStatusApi.js'
import { verificationContexts } from '../api/verificationApi.js'
import '../styles/verification.css'
import '../styles/sidebar.css'
import '../styles/profile.css'
import Footer from '../components/Footer.jsx'
import OrmaLogo from '../components/OrmaLogo.jsx'
import Sidebar from '../components/Sidebar.jsx'
import AdminIcon from '../components/admin/AdminIcon.jsx'
import NotificationPanel from '../components/notifications/NotificationPanel.jsx'
import FloatingNotificationPopup from '../components/notifications/FloatingNotificationPopup.jsx'
import useNotifications from '../components/notifications/useNotifications.js'
import useChatUnread from '../hooks/useChatUnread.js'

const navigationByRole = {
  Administrator: [
    { to: '/verifikasi/administrator', label: 'Daftar Registrasi BEM', icon: 'shield' },
    { to: '/verifikasi/direktori', label: 'Direktori Organisasi', icon: 'university', permission: 'view profile' },
  ],
  'Akun Organisasi BEM': [
    { to: '/verifikasi/dashboard', label: 'Beranda', icon: 'grid', permission: 'view profile' },
    { to: '/verifikasi/direktori', label: 'Direktori Organisasi', icon: 'university', permission: 'view profile' },
    { to: '/jelajah-event', label: 'Jelajah Event', icon: 'compass', permission: 'view profile' },
    { to: '/verifikasi/bem?bagian=hmj', label: 'Daftar Registrasi HMJ/UKM', icon: 'shield', permission: 'verify hmj/ukm' },
    { to: '/verifikasi/bem?bagian=anggota', label: 'Daftar Permintaan Anggota', icon: 'users', permission: 'verify members' },
    { to: '/verifikasi/profil-organisasi', label: 'Profil Organisasi', icon: 'building', permission: 'view profile' },
    { to: '/verifikasi/portofolio-organisasi', label: 'Portofolio Organisasi', icon: 'folder-special', permission: 'view profile' },
    { to: '/verifikasi/kelola-event', label: 'Kelola Event', icon: 'calendar', permission: 'view profile' },
    { to: '/verifikasi/profil', label: 'Profil Saya', icon: 'profile', permission: 'view profile' },
  ],
  'Akun Organisasi HMJ/UKM': [
    { to: '/verifikasi/dashboard-organisasi', label: 'Beranda', icon: 'grid', permission: 'view profile' },
    { to: '/verifikasi/direktori', label: 'Direktori Organisasi', icon: 'university', permission: 'view profile' },
    { to: '/jelajah-event', label: 'Jelajah Event', icon: 'compass', permission: 'view profile' },
    { to: '/verifikasi/hmj', label: 'Daftar Permintaan Anggota', icon: 'users', permission: 'verify members' },
    { to: '/verifikasi/profil-organisasi', label: 'Profil Organisasi', icon: 'building', permission: 'view profile' },
    { to: '/verifikasi/portofolio-organisasi', label: 'Portofolio Organisasi', icon: 'folder-special', permission: 'view profile' },
    { to: '/verifikasi/kelola-event', label: 'Kelola Event', icon: 'calendar', permission: 'view profile' },
    { to: '/verifikasi/profil-hmj', label: 'Profil Saya', icon: 'profile', permission: 'view profile' },
  ],
  Anggota: [
    { to: '/dashboard-anggota', label: 'Beranda', icon: 'grid', permission: 'view profile' },
    { to: '/direktori', label: 'Direktori Organisasi', icon: 'university', permission: 'view profile' },
    { to: '/jelajah-event', label: 'Jelajah Event', icon: 'compass', permission: 'view profile' },
    { to: '/profil', label: 'Profil Saya', icon: 'profile', permission: 'view profile' },
  ],
}

function Icon({ name, size = 20 }) {
  const paths = {
    bem: <><path d="M4 18v-1.5A3.5 3.5 0 0 1 7.5 13h3A3.5 3.5 0 0 1 14 16.5V18" /><circle cx="9" cy="7" r="3" /><path d="m15 11 1.5 1.5L20 9" /></>,
    hmj: <><circle cx="5" cy="5" r="1.3" /><circle cx="12" cy="5" r="1.3" /><circle cx="19" cy="5" r="1.3" /><circle cx="5" cy="12" r="1.3" /><circle cx="12" cy="12" r="1.3" /><circle cx="19" cy="12" r="1.3" /><circle cx="5" cy="19" r="1.3" /><circle cx="12" cy="19" r="1.3" /></>,
    member: <><circle cx="9" cy="8" r="3" /><path d="M3 19a6 6 0 0 1 12 0M18 9v6M15 12h6" /></>,
    profile: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="9" r="2.5" /><path d="M7.5 18a5 5 0 0 1 9 0" /></>,
    logout: <><path d="M10 17H5V7h5M14 8l4 4-4 4M18 12H9" /></>,
    shield: <><path d="M12 3 19 6v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3Z" /><path d="m9 12 2 2 4-4" /></>,
  }
  return <svg className="verification-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function VerificationShell() {
  const { pathname, search } = useLocation()
  const { user, roles, permissions } = useAuth()
  const [failedAvatarUrl, setFailedAvatarUrl] = useState(null)
  const avatarUrl = assetUrl(user?.foto_profil_url)
  const showAvatarPhoto = Boolean(avatarUrl) && failedAvatarUrl !== avatarUrl
  const roleNames = roles.map((role) => typeof role === 'string' ? role : role?.name).filter(Boolean)
  const sessionRole = roleNames.includes('akun_hmj_ukm')
    ? 'akun_hmj_ukm'
    : roleNames.includes('akun_bem')
      ? 'akun_bem'
      : user?.peran || roleNames[0]
  const contextKey = sessionRole === 'administrator'
    ? 'administrator'
    : sessionRole === 'akun_hmj_ukm'
      ? 'hmj'
      : sessionRole === 'anggota' || sessionRole === 'member'
        ? 'anggota'
        : 'bem'
  const activeContext = verificationContexts[contextKey]
  const isSuperAdmin = roleNames.includes('super_admin') || user?.peran === 'super_admin'
  const canSeeNotifications = roleNames.includes('akun_bem') || roleNames.includes('akun_hmj_ukm')
  const { unread: chatUnread, items: chatNotifItems } = useChatUnread(canSeeNotifications)
  const canUsePermission = (permission) => isSuperAdmin || !permission || permissions.includes(permission)
  const [organizationName, setOrganizationName] = useState(null)
  const [notifOpen, setNotifOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const bellRef = useRef(null)
  const baseNotifications = useNotifications()
  const notifications = {
    ...baseNotifications,
    items: [...chatNotifItems, ...baseNotifications.items],
    unread: baseNotifications.unread + chatNotifItems.length,
  }
  const { refresh: refreshNotifications } = notifications

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [menuOpen])

  useEffect(() => {
    if (notifOpen) refreshNotifications()
  }, [notifOpen, refreshNotifications])

  useEffect(() => {
    if (contextKey !== 'bem' && contextKey !== 'hmj') return undefined

    let active = true
    getMyRegistrationStatus().then((result) => {
      if (active) setOrganizationName(result.data?.organisasiDetail?.nama_organisasi ?? null)
    })

    return () => {
      active = false
    }
  }, [contextKey])

  const profileName = user?.username ?? user?.nama ?? activeContext.organizationName
  const profileSubtitle = organizationName ?? activeContext.role
  const navigation = (navigationByRole[activeContext.role] ?? []).filter((item) => canUsePermission(item.permission))
  const groups = [{
    label: 'MENU UTAMA',
    items: navigation.map((item) => ({
      ...item,
      end: false,
      isActive: (isActive) => {
        const itemQuery = new URL(item.to, window.location.origin).search
        const currentQuery = new URLSearchParams(search).toString()
        return isActive && (itemQuery ? itemQuery === `?${currentQuery}` : true)
      },
    })),
  }]
  const dashboardByContext = {
    administrator: '/admin',
    hmj: '/verifikasi/dashboard-organisasi',
    anggota: '/dashboard-anggota',
    bem: '/verifikasi/dashboard',
  }
  const defaultLink = dashboardByContext[contextKey] ?? dashboardByContext.bem

  const currentDateFormatted = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  if (pathname === '/verifikasi' || pathname === '/verifikasi/') {
    return <Navigate to={defaultLink} replace />
  }

  return <div className="verification-shell">
    <header className="verification-header app-topbar">
      <button className="verification-menu-button" type="button" aria-label="Buka menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}><AdminIcon name="menu" /></button>
      <OrmaLogo to={defaultLink} variant="verification" className="verification-brand" />
      <div className="topbar-date-pill app-topbar__date-pill">
        <AdminIcon name="calendar" size={14} />
        <span>{currentDateFormatted}</span>
      </div>
      <div className="verification-account topbar-actions app-topbar__actions">
        {canSeeNotifications && <>
          <NavLink to="/verifikasi/chat" className="verification-bell notification-bell chat-topbar-link" aria-label="Buka chat"><AdminIcon name="message" size={20} />{chatUnread > 0 && <i className="notification-count">{chatUnread > 99 ? '99+' : chatUnread}</i>}</NavLink>
          <button ref={bellRef} type="button" className="verification-bell notification-bell" aria-label="Buka notifikasi" aria-haspopup="dialog" onClick={() => setNotifOpen(true)}><AdminIcon name="bell" size={20} />{notifications.unread > 0 && <i className="notification-count">{notifications.unread > 99 ? '99+' : notifications.unread}</i>}</button>
          <span className="topbar-divider" aria-hidden="true" />
        </>}
        <div className="topbar-profile-capsule">
          <span className="verification-account__avatar">{showAvatarPhoto ? <img key={avatarUrl} src={avatarUrl} alt="" onError={() => setFailedAvatarUrl(avatarUrl)} /> : <Icon name="profile" size={20} />}</span>
          <span className="topbar-profile-info"><strong>{profileName}</strong><small>{profileSubtitle}</small></span>
        </div>
      </div>
    </header>
    <Sidebar groups={groups} open={menuOpen} onClose={() => setMenuOpen(false)} logoTo={defaultLink} ariaLabel="Navigasi verifikasi" showBrand variant="verification" />
    <main className="verification-main">
      <div className="verification-content">
        <Outlet />
      </div>
      <Footer variant="content" />
    </main>
    {canSeeNotifications && <NotificationPanel open={notifOpen} onClose={() => setNotifOpen(false)} items={notifications.items} unread={notifications.unread} loading={notifications.loading} error={notifications.error} onReadAll={notifications.markAllRead} onItemClick={(item) => { notifications.markRead(item); setNotifOpen(false) }} returnFocusRef={bellRef} />}
    {canSeeNotifications && <FloatingNotificationPopup items={notifications.popups} onDismiss={notifications.dismissPopup} onItemClick={(item) => { notifications.dismissPopup(item.popupId); notifications.markRead(item) }} />}
  </div>
}

export { Icon }
export default VerificationShell
