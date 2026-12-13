export function dashboardPath(user, roles = []) {
  const peran = user?.peran
  if (peran === 'super_admin') return '/superadmin'
  if (peran === 'administrator') return '/admin'
  if (roles.includes('akun_hmj_ukm')) return '/verifikasi/dashboard-organisasi'
  if (roles.includes('akun_bem') || peran === 'akun_organisasi') return '/verifikasi/dashboard'
  if (peran === 'anggota' || peran === 'member' || roles.includes('anggota') || roles.includes('member')) return '/dashboard-anggota'
  return '/'
}
