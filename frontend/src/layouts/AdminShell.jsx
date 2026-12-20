import { useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import '../styles/page-cards.css'
import { AdminDataProvider } from '../context/AdminDataProvider.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { assetUrl } from '../api/api.js'
import AdminIcon from '../components/admin/AdminIcon.jsx'
import Sidebar from '../components/Sidebar.jsx'
import '../styles/admin.css'
import '../styles/sidebar.css'
import Footer from '../components/Footer.jsx'
import useChatUnread from '../hooks/useChatUnread.js'

function AdminShell() {
  const [open, setOpen] = useState(false)
  const [failedAvatarUrl, setFailedAvatarUrl] = useState(null)
  const { user, roles, permissions } = useAuth()
  const avatarUrl = assetUrl(user?.foto_profil_url)
  const showAvatarPhoto = Boolean(avatarUrl) && failedAvatarUrl !== avatarUrl
  const sessionRole = roles[0]?.name ?? roles[0] ?? user?.peran
  const profileSubtitle = sessionRole === 'super_admin' ? 'Super Admin' : sessionRole === 'administrator' ? 'Administrator' : sessionRole === 'akun_hmj_ukm' ? 'Akun Organisasi HMJ/UKM' : 'Akun Organisasi BEM'
  const profileName = user?.username ?? user?.nama ?? (sessionRole === 'super_admin' ? 'Super Admin' : sessionRole === 'administrator' ? 'Administrator' : 'Akun Organisasi')
  const isSuperAdmin = user?.peran === 'super_admin'
  const isAdministrator = user?.peran === 'administrator'
  const { unread: chatUnread } = useChatUnread(isAdministrator)
  const can = (permission) => isSuperAdmin || permissions?.includes(permission)
  const canViewRoles = can('view roles')

  const logoTo = isSuperAdmin ? '/superadmin' : isAdministrator ? '/admin/verifikasi-bem' : '/admin'

  const administratorGroups = isAdministrator ? [{
    label: 'MENU UTAMA',
    items: [
      { to: '/admin', label: 'Beranda', icon: 'grid', end: true },
      { to: '/admin/verifikasi-bem', label: 'Daftar Registrasi BEM', icon: 'shield' },
      { to: '/admin/direktori', label: 'Direktori Organisasi', icon: 'university' },
      { to: '/admin/laporan-konten', label: 'Laporan Konten', icon: 'flag' },
      { to: '/admin/akun-sanksi', label: 'Akun Dikenai Sanksi', icon: 'user-x' },
       { to: '/admin/jelajah-event', label: 'Jelajah Event', icon: 'compass' },
    ],
  }] : []

  const groups = [
    ...(!isAdministrator ? [{
      label: 'MENU UTAMA',
      items: [
        ...(isSuperAdmin ? [
          { to: '/superadmin', label: 'Dashboard', icon: 'grid', end: true },
          { to: '/superadmin/pengguna', label: 'Manajemen Pengguna', icon: 'users' },
          { to: '/admin-panel/activities', label: 'Log Aktivitas', icon: 'activity' },
        ] : []),
      ],
    }] : administratorGroups),
    ...(canViewRoles ? [{
      label: 'AKSES & KEAMANAN',
      items: [
        { to: '/admin-panel/roles', label: 'Role', icon: 'shield' },
        { to: '/admin-panel/permission', label: 'Permission', icon: 'sliders' },
      ],
    }] : []),
    ...(isAdministrator ? [{
      label: 'AKUN',
      items: [
        { to: '/admin/profil', label: 'Profil Saya', icon: 'profile' },
      ],
    }] : []),
  ].filter((group) => group.items.length > 0)
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  const currentDateFormatted = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  return <AdminDataProvider><div className="admin-shell"><Sidebar groups={groups} open={open} onClose={() => setOpen(false)} logoTo={logoTo} ariaLabel="Navigasi admin" showBrand /><div className="admin-main"><header className="admin-topbar app-topbar"><button className="admin-menu-button" type="button" aria-label="Buka menu" onClick={() => setOpen(true)}><AdminIcon name="menu" /></button><div className="topbar-date-pill app-topbar__date-pill"><AdminIcon name="calendar" size={14} /><span>{currentDateFormatted}</span></div><div className="admin-top-account topbar-actions app-topbar__actions">{!isSuperAdmin && (<NavLink to="/admin/chat" className="admin-notification notification-bell chat-topbar-link" aria-label="Buka chat"><AdminIcon name="message" />{chatUnread > 0 && <i className="notification-count">{chatUnread > 99 ? '99+' : chatUnread}</i>}</NavLink>)}<span className="topbar-divider" aria-hidden="true" /><div className="topbar-profile-capsule"><span className="admin-avatar">{showAvatarPhoto ? <img key={avatarUrl} src={avatarUrl} alt="" onError={() => setFailedAvatarUrl(avatarUrl)} /> : <AdminIcon name="profile-bold" size={20} strokeWidth={2.2} />}</span><span className="admin-account-copy topbar-profile-info"><strong>{profileName}</strong><small>{profileSubtitle}</small></span></div></div></header><div className="admin-content"><Outlet /></div><Footer variant="content" /></div></div></AdminDataProvider>
}
export default AdminShell
