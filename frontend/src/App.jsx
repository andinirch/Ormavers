import { Navigate, Route, Routes } from 'react-router-dom'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import AppShell from './layouts/AppShell.jsx'
import RegistrationStatusPage from './pages/auth/RegistrationStatusPage.jsx'
import AuthLayout from './components/AuthLayout.jsx'
import LoginPage from './pages/auth/LoginPage.jsx'
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage.jsx'
import RegisterBemPage from './pages/auth/RegisterBemPage.jsx'
import RegisterHmjUkmPage from './pages/auth/RegisterHmjUkmPage.jsx'
import RegisterAnggotaPage from './pages/auth/RegisterAnggotaPage.jsx'
import AdminShell from './layouts/AdminShell.jsx'
import DashboardSuperAdminPage from './pages/dashboard/DashboardSuperAdminPage.jsx'
import DashboardAdministratorPage from './pages/dashboard/DashboardAdministratorPage.jsx'
import UsersPage from './pages/admin/UsersPage.jsx'
import RolesPage from './pages/admin/RolesPage.jsx'
import ActivityLogPage from './pages/admin/ActivityLogPage.jsx'
import PermissionsPage from './pages/admin/PermissionsPage.jsx'
import ProfilePage from './pages/admin/ProfilePage.jsx'
import ContentReportsPage from './pages/admin/ContentReportsPage.jsx'
import ContentReportDetailPage from './pages/admin/ContentReportDetailPage.jsx'
import AccountSanctionPage from './pages/admin/AccountSanctionPage.jsx'
import SanctionedAccountsPage from './pages/admin/SanctionedAccountsPage.jsx'
import SanctionedAccountDetailPage from './pages/admin/SanctionedAccountDetailPage.jsx'
import OrganizationProfilePage from './pages/organisasi/OrganizationProfilePage.jsx'
import DirectoryPage from './pages/organisasi/DirectoryPage.jsx'
import OrganizationListPage from './pages/organisasi/OrganizationListPage.jsx'
import OrganizationDetailPage from './pages/organisasi/OrganizationDetailPage.jsx'
import OrganizationManagementPage from './pages/organisasi/OrganizationManagementPage.jsx'
import OrganizationPortfolioPage from './pages/organisasi/OrganizationPortfolioPage.jsx'
import OrganizationEventPage from './pages/event/OrganizationEventPage.jsx'
import EventFormPage from './pages/event/EventFormPage.jsx'
import OrganizationEventDetailPage from './pages/event/OrganizationEventDetailPage.jsx'
import EventExplorationPage from './pages/event/EventExplorationPage.jsx'
import EventDetailPage from './pages/event/EventDetailPage.jsx'
import VerificationShell from './layouts/VerificationShell.jsx'
import VerifikasiAdministratorPage from './pages/verifikasi/VerifikasiAdministratorPage.jsx'
import VerifikasiBemPageNew from './pages/verifikasi/VerifikasiBemPage.jsx'
import VerifikasiHmjPage from './pages/verifikasi/VerifikasiHmjPage.jsx'
import DashboardBemPage from './pages/dashboard/DashboardBemPage.jsx'
import DashboardOrganisasiPage from './pages/dashboard/DashboardOrganisasiPage.jsx'
import DashboardAnggotaPage from './pages/dashboard/DashboardAnggotaPage.jsx'
import ChatPage from './pages/chat/ChatPage.jsx'
import RequireAuth from './components/guards/RequireAuth.jsx'
import AccessGuard from './components/guards/AccessGuard.jsx'
import LandingPage from './pages/landing/LandingPage.jsx'

function App() {
  return (
    <ErrorBoundary>
      <Routes>
      <Route element={<AppShell />}>
        <Route path="/status-registrasi" element={<RegistrationStatusPage />} />
      </Route>
      <Route path="/" element={<LandingPage />} />
      <Route path="/lupa-password" element={<ForgotPasswordPage />} />
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/registrasi/bem" element={<RegisterBemPage />} />
        <Route path="/registrasi/hmj-ukm" element={<RegisterHmjUkmPage />} />
        <Route path="/registrasi/anggota" element={<RegisterAnggotaPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
      <Route element={<RequireAuth />}>
        <Route element={<AdminShell />}>
          <Route element={<AccessGuard roles={['administrator']} />}>
            <Route path="/admin" element={<DashboardAdministratorPage />} />
            <Route path="/admin/verifikasi-bem" element={<VerifikasiAdministratorPage />} />
            <Route path="/admin/direktori" element={<DirectoryPage />} />
            <Route path="/admin/direktori/universitas/:universityId" element={<OrganizationListPage />} />
            <Route path="/admin/direktori/universitas/:universityId/organisasi/:organizationId" element={<OrganizationDetailPage />} />
            <Route path="/admin/laporan-konten" element={<ContentReportsPage />} />
            <Route path="/admin/laporan-konten/:id" element={<ContentReportDetailPage />} />
            <Route path="/admin/laporan-konten/:id/sanksi" element={<AccountSanctionPage />} />
            <Route path="/admin/akun-sanksi" element={<SanctionedAccountsPage />} />
            <Route path="/admin/akun-sanksi/:id" element={<SanctionedAccountDetailPage />} />
            <Route path="/admin/jelajah-event" element={<EventExplorationPage />} />
            <Route path="/admin/jelajah-event/:id" element={<EventDetailPage />} />
             <Route path="/admin/profil" element={<ProfilePage />} />
             <Route path="/admin/chat" element={<ChatPage />} />
          </Route>
          <Route element={<AccessGuard roles={['super_admin']} />}>
            <Route path="/superadmin" element={<DashboardSuperAdminPage />} />
            <Route path="/superadmin/pengguna" element={<UsersPage />} />
            <Route path="/admin-panel/activities" element={<ActivityLogPage />} />
          </Route>
          <Route element={<AccessGuard permission="view roles" />}>
            <Route path="/admin-panel/roles" element={<RolesPage />} />
            <Route path="/admin-panel/permission" element={<PermissionsPage />} />
          </Route>
          <Route path="/admin/pengguna" element={<Navigate to="/superadmin/pengguna" replace />} />
          <Route path="/admin/aktivitas" element={<Navigate to="/admin-panel/activities" replace />} />
          <Route path="/superadmin/aktivitas" element={<Navigate to="/admin-panel/activities" replace />} />
          <Route path="/admin/roles" element={<Navigate to="/admin-panel/roles" replace />} />
          <Route path="/admin/permission" element={<Navigate to="/admin-panel/permission" replace />} />
          <Route path="/superadmin/roles" element={<Navigate to="/admin-panel/roles" replace />} />
          <Route path="/superadmin/permission" element={<Navigate to="/admin-panel/permission" replace />} />
          <Route path="/admin/superadmin" element={<Navigate to="/superadmin" replace />} />
        </Route>
      <Route element={<VerificationShell />}>
           <Route element={<AccessGuard roles={['anggota', 'member', 'akun_bem', 'akun_organisasi', 'akun_hmj_ukm']} permission="view profile" />}>
             <Route path="jelajah-event" element={<EventExplorationPage />} />
             <Route path="jelajah-event/:id" element={<EventDetailPage />} />
             <Route path="events/share/:token" element={<EventDetailPage shareToken />} />

            <Route path="direktori" element={<DirectoryPage />} />
            <Route path="direktori/universitas/:universityId" element={<OrganizationListPage />} />
            <Route path="direktori/universitas/:universityId/organisasi/:organizationId" element={<OrganizationDetailPage />} />
             <Route path="/profil" element={<OrganizationProfilePage />} />
             <Route path="/dashboard-anggota" element={<DashboardAnggotaPage />} />
          </Route>
        </Route>
        <Route path="/verifikasi" element={<VerificationShell />}>
          <Route index element={<Navigate to="administrator" replace />} />
          <Route element={<AccessGuard roles={['administrator']} />}>
            <Route path="administrator" element={<Navigate to="/admin/verifikasi-bem" replace />} />
          </Route>
          <Route element={<AccessGuard roles={['akun_bem', 'akun_organisasi']} />}>
            <Route path="profil-organisasi" element={<OrganizationManagementPage />} />
            <Route path="portofolio-organisasi" element={<OrganizationPortfolioPage />} />
            <Route path="kelola-event" element={<OrganizationEventPage />} />
            <Route path="kelola-event/:eventId" element={<OrganizationEventDetailPage />} />
            <Route path="kelola-event/baru" element={<EventFormPage />} />
            <Route path="kelola-event/:eventId/edit" element={<EventFormPage />} />
            <Route path="direktori" element={<DirectoryPage />} />
            <Route path="direktori/universitas/:universityId" element={<OrganizationListPage />} />
            <Route path="direktori/universitas/:universityId/organisasi/:organizationId" element={<OrganizationDetailPage />} />
            <Route path="bem" element={<VerifikasiBemPageNew />} />
            <Route path="dashboard" element={<DashboardBemPage />} />
            <Route path="chat" element={<ChatPage />} />
            <Route element={<AccessGuard permission="view profile" />}>
              <Route path="profil" element={<OrganizationProfilePage />} />
            </Route>
          </Route>
          <Route element={<AccessGuard roles={['akun_hmj_ukm']} />}>
            <Route path="profil-organisasi" element={<OrganizationManagementPage />} />
            <Route path="portofolio-organisasi" element={<OrganizationPortfolioPage />} />
            <Route path="kelola-event" element={<OrganizationEventPage />} />
            <Route path="kelola-event/:eventId" element={<OrganizationEventDetailPage />} />
            <Route path="kelola-event/baru" element={<EventFormPage />} />
            <Route path="kelola-event/:eventId/edit" element={<EventFormPage />} />
            <Route path="direktori" element={<DirectoryPage />} />
            <Route path="direktori/universitas/:universityId" element={<OrganizationListPage />} />
            <Route path="direktori/universitas/:universityId/organisasi/:organizationId" element={<OrganizationDetailPage />} />
            <Route path="dashboard-organisasi" element={<DashboardOrganisasiPage />} />
            <Route path="chat" element={<ChatPage />} />
            <Route path="hmj" element={<VerifikasiHmjPage />} />
            <Route element={<AccessGuard permission="view profile" />}>
              <Route path="profil-hmj" element={<OrganizationProfilePage />} />
            </Route>
          </Route>
        </Route>
      </Route>
      </Routes>
    </ErrorBoundary>
  )
}
export default App
