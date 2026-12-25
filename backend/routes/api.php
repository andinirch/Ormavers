<?php

use App\Http\Controllers\ActivityLogController;
use App\Http\Controllers\AdministratorController;
use App\Http\Controllers\AkunSanksiController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\LupaPasswordController;
use App\Http\Controllers\ChatController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\VerifikasiAnggotaController;
use App\Http\Controllers\PublicEventController;
use App\Http\Controllers\PublicOrganisasiController;
use App\Http\Controllers\RegistrasiAnggotaController;
use App\Http\Controllers\RegistrasiBemController;
use App\Http\Controllers\RegistrasiHmjUkmController;
use App\Http\Controllers\RoleController;
use App\Http\Controllers\SanksiController;
use App\Http\Controllers\StatusRegistrasiController;
use App\Http\Controllers\UniversitasController;
use App\Http\Controllers\VerifikasiBemController;
use App\Http\Controllers\VerifikasiHmjUkmController;
use App\Http\Controllers\PermissionController;
use App\Http\Controllers\ProfilOrganisasiController;
use App\Http\Controllers\PortofolioController;
use App\Http\Controllers\EventController;
use App\Http\Controllers\AjakanController;
use App\Http\Controllers\IdentitasOrganisasiController;
use App\Http\Controllers\KontakController;
use App\Http\Controllers\LaporanController;
use App\Http\Controllers\MasterDataController;
use App\Http\Controllers\DirektoriOrganisasiController;
use App\Http\Controllers\PencarianProfilOrganisasiController;
use App\Http\Controllers\JelajahEventController;
use App\Http\Controllers\PortofolioEventController;
use App\Http\Controllers\NotifikasiController;
use App\Http\Middleware\UpdateTerakhirAktifMiddleware;
use Illuminate\Support\Facades\Route;

// Publik
Route::get('/master/universitas', [MasterDataController::class, 'universitas'])
    ->middleware('throttle:300,1');

Route::get('/master/bidang-organisasi', [MasterDataController::class, 'bidangOrganisasi'])
    ->middleware('throttle:300,1');

Route::get('/master/kategori-event', [MasterDataController::class, 'kategoriEvent'])
    ->middleware('throttle:300,1');

Route::get('/master/alasan-pelaporan', [MasterDataController::class, 'alasanPelaporan'])
    ->middleware('throttle:300,1');

Route::get('/universitas', [UniversitasController::class, 'index'])
    ->middleware('throttle:300,1');

Route::get('/public/bem', [PublicOrganisasiController::class, 'bem'])
    ->middleware('throttle:300,1');

Route::get('/public/bem/{id}/organisasi', [PublicOrganisasiController::class, 'organisasiDiBawahBem'])
    ->whereNumber('id')
    ->middleware('throttle:300,1');

Route::get('/public/universitas/{id_universitas}/organisasi-lengkap', [PublicOrganisasiController::class, 'organisasiBerdasarkanUniversitas'])
    ->whereNumber('id_universitas')
    ->middleware('throttle:300,1');

Route::get('/public/events', [PublicEventController::class, 'terbaru'])
    ->middleware('throttle:300,1');

Route::post('/auth/login', [AuthController::class, 'login'])
    ->middleware('throttle:login');

// Lupa Password (ORMV-1-46)
Route::prefix('auth/lupa-password')->group(function () {
    Route::post('/cek-username', [LupaPasswordController::class, 'cekUsername'])
        ->middleware('throttle:10,1');
    Route::post('/verifikasi-anggota', [LupaPasswordController::class, 'verifikasiAnggota'])
        ->middleware('throttle:5,1');
    Route::post('/verifikasi-organisasi', [LupaPasswordController::class, 'verifikasiOrganisasi'])
        ->middleware('throttle:5,1');
    Route::post('/reset', [LupaPasswordController::class, 'resetPassword'])
        ->middleware('throttle:5,1');
});

Route::post('/register/bem', [RegistrasiBemController::class, 'submitRegistration'])
    ->middleware('throttle:registrasi-bem');

Route::post('/register/hmj-ukm', [RegistrasiHmjUkmController::class, 'registerHMJUKM'])
    ->middleware('throttle:registrasi-hmj-ukm');

Route::post('/register/anggota', [RegistrasiAnggotaController::class, 'submitRegistration'])
    ->middleware('throttle:registrasi-anggota');

// Status Registrasi & Logout Registrasi
Route::middleware(['auth:sanctum', 'akses.status.registrasi'])->group(function () {
    Route::get('/registration/status', [StatusRegistrasiController::class, 'getRegistrationStatus'])
        ->middleware('throttle:30,1');
    Route::post('/registration/resubmit-sk', [StatusRegistrasiController::class, 'submitNewDocument']);
    Route::post('/registration/anggota/ajukan-ulang', [RegistrasiAnggotaController::class, 'ajukanUlang']);
});

// Butuh token
Route::middleware(['auth:sanctum', 'akun.aktif'])->group(function () {
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/pernyataan-kepatuhan', [AuthController::class, 'setujuiPernyataan']);

    // Profil Saya (Semua peran)
    Route::get('/profil', [\App\Http\Controllers\ProfilController::class, 'show']);
    Route::put('/profil', [\App\Http\Controllers\ProfilController::class, 'submitProfileUpdate']);
    Route::put('/profil/kata-sandi', [\App\Http\Controllers\ProfilController::class, 'updatePassword']);
    Route::post('/profil/foto', [\App\Http\Controllers\ProfilController::class, 'submitProfilePhoto']);

    // Direktori Organisasi (ORMV-1-18)
    Route::prefix('direktori')->group(function () {
        Route::get('/universitas', [DirektoriOrganisasiController::class, 'universitas']);
        Route::get('/universitas/{id_universitas}/organisasi', [DirektoriOrganisasiController::class, 'showByUniversitas'])
            ->whereNumber('id_universitas');
    });

    // Cari & Filter Organisasi (ORMV-1-19) dan Lihat Profil Organisasi (ORMV-1-20)
    Route::get('/organisasi/cari', [PencarianProfilOrganisasiController::class, 'searchAndFilter']);
    Route::get('/organisasi/{id_organisasi}', [PencarianProfilOrganisasiController::class, 'show'])
        ->whereNumber('id_organisasi');

    // Jelajah Event, Cari & Filter, Detail, dan Bagikan (ORMV-1-30, ORMV-1-31, ORMV-1-32, ORMV-1-33)
    Route::get('/events', [JelajahEventController::class, 'index']);
    Route::get('/events/{id}', [JelajahEventController::class, 'show'])
        ->whereNumber('id');
    Route::post('/events/{id}/bagikan', [JelajahEventController::class, 'share'])
        ->whereNumber('id');
    Route::get('/events/share/{token}', [JelajahEventController::class, 'openShare']);

    // Lihat Dashboard sesuai peran pengguna (ORMV-1-44)
    Route::get('/dashboard', [DashboardController::class, 'index']);

    // Kirim Pesan / Chat (ORMV-1-45)
    Route::middleware(UpdateTerakhirAktifMiddleware::class)
        ->prefix('chat')
        ->group(function () {
    Route::get('/', [ChatController::class, 'index']);
    Route::post('/mulai', [ChatController::class, 'mulaiPercakapan']);
    Route::get('/{id}', [ChatController::class, 'show'])
        ->whereNumber('id');
    Route::post('/{id}/pesan', [ChatController::class, 'kirimPesan'])
        ->whereNumber('id');
    });
});

// Super Admin
Route::middleware(['auth:sanctum', 'akun.aktif', 'role:super_admin'])
    ->prefix('superadmin')
    ->group(function () {
        Route::get('/users', [\App\Http\Controllers\UserAdminController::class, 'index']);
        Route::post('/users', [\App\Http\Controllers\UserAdminController::class, 'store']);
        Route::put('/users/{id}', [\App\Http\Controllers\UserAdminController::class, 'update'])
            ->whereNumber('id');

        Route::get('/administrators', [AdministratorController::class, 'index']);
        Route::post('/administrators', [AdministratorController::class, 'createAdministrator']);
        Route::patch('/administrators/{id}/nonaktif', [AdministratorController::class, 'deactivateAdministrator'])
            ->whereNumber('id');
            Route::patch('/administrators/{id}/status', [AdministratorController::class, 'ubahStatus'])
    ->whereNumber('id');
    });

// Administrator â€” Verifikasi BEM & Moderasi Event
Route::middleware(['auth:sanctum', 'akun.aktif', 'peran:administrator'])
    ->prefix('admin')
    ->group(function () {
        Route::get('/registrations/bem', [VerifikasiBemController::class, 'getPendingBEMRegistrations']);
        Route::get('/registrations/bem/{id}', [VerifikasiBemController::class, 'getRegistrationDetails'])
            ->whereNumber('id');
        Route::get('/registrations/bem/{id}/dokumen/{jenis}', [VerifikasiBemController::class, 'dokumen'])
            ->whereNumber('id');
        Route::post('/registrations/bem/{id}/approve', [VerifikasiBemController::class, 'approveBEM'])
            ->whereNumber('id');
        Route::post('/registrations/bem/{id}/reject', [VerifikasiBemController::class, 'rejectBEM'])
            ->whereNumber('id');

        // Moderasi Jelajah Event & Detail Event untuk Administrator (ORMV-1-30 & ORMV-1-32)
        Route::get('/events', [JelajahEventController::class, 'index']);
        Route::get('/events/{id}', [JelajahEventController::class, 'show'])
            ->whereNumber('id');

        // Tinjau Laporan Konten (ORMV-1-37), Suspend (ORMV-1-38), Tolak (ORMV-1-40), & Hapus Konten (ORMV-1-41)
        Route::get('/laporan', [LaporanController::class, 'index']);
        Route::get('/laporan/{id}', [LaporanController::class, 'show'])
            ->whereNumber('id');
        Route::get('/laporan/{id}/konfirmasi-suspend', [LaporanController::class, 'konfirmasiSuspend'])
            ->whereNumber('id');
        Route::post('/laporan/{id}/suspend', [LaporanController::class, 'suspend'])
            ->whereNumber('id');
        Route::get('/laporan/{id}/konfirmasi-tolak', [LaporanController::class, 'konfirmasiTolak'])
            ->whereNumber('id');
        Route::post('/laporan/{id}/tolak', [LaporanController::class, 'tolak'])
            ->whereNumber('id');
        Route::get('/laporan/{id}/konfirmasi-hapus', [LaporanController::class, 'konfirmasiHapus'])
            ->whereNumber('id');
        Route::delete('/laporan/{id}/hapus', [LaporanController::class, 'hapus'])
            ->whereNumber('id');

        // Beri Sanksi Akun (ORMV-1-42)
        Route::get('/laporan/{id}/form-sanksi', [SanksiController::class, 'formSanksi'])
            ->whereNumber('id');
        Route::post('/laporan/{id}/beri-sanksi', [SanksiController::class, 'beriSanksi'])
            ->whereNumber('id');

        // Aktifkan Kembali Akun & Cabut Pembatasan Fitur (ORMV-1-43)
        Route::get('/akun-sanksi', [AkunSanksiController::class, 'index']);
        Route::get('/akun-sanksi/{id}', [AkunSanksiController::class, 'show'])
            ->whereNumber('id');
        Route::get('/akun-sanksi/{id}/konfirmasi-aktifkan', [AkunSanksiController::class, 'konfirmasiAktifkan'])
            ->whereNumber('id');
        Route::post('/akun-sanksi/{id}/aktifkan', [AkunSanksiController::class, 'aktifkan'])
            ->whereNumber('id');
    });

// Akun Organisasi BEM â€” Verifikasi HMJ/UKM
Route::middleware(['auth:sanctum', 'akun.aktif', 'role:akun_bem'])
    ->prefix('org/registrations/hmj-ukm')
    ->group(function () {
        Route::get('/', [VerifikasiHmjUkmController::class, 'getPendingRegistrations']);
        Route::get('/{id}', [VerifikasiHmjUkmController::class, 'getRegistrationDetails'])
            ->whereNumber('id');
        Route::get('/{id}/dokumen/{jenis}', [VerifikasiHmjUkmController::class, 'dokumen'])
            ->whereNumber('id');
        Route::post('/{id}/approve', [VerifikasiHmjUkmController::class, 'approveHMJUKM'])
            ->whereNumber('id');
        Route::post('/{id}/reject', [VerifikasiHmjUkmController::class, 'rejectHMJUKM'])
            ->whereNumber('id');
    });

// Akun Organisasi (BEM / HMJ / UKM) â€” Verifikasi Anggota
Route::middleware(['auth:sanctum', 'akun.aktif', 'role:akun_bem|akun_hmj_ukm'])
    ->prefix('org/member-requests')
    ->group(function () {
        Route::get('/', [VerifikasiAnggotaController::class, 'getMemberRequests']);
        Route::get('/{id}', [VerifikasiAnggotaController::class, 'getMemberDetails'])
            ->whereNumber('id');
        Route::get('/{id}/dokumen/ktm', [VerifikasiAnggotaController::class, 'dokumenKtm'])
            ->whereNumber('id');
        Route::post('/{id}/approve', [VerifikasiAnggotaController::class, 'approveMember'])
            ->whereNumber('id');
        Route::post('/{id}/reject', [VerifikasiAnggotaController::class, 'rejectMember'])
            ->whereNumber('id');
    });

// Akun Organisasi â€” Ubah Deskripsi Organisasi (ORMV-1-12), Tambah Portofolio (ORMV-1-13), Ubah Portofolio (ORMV-1-14), & Hapus Portofolio (ORMV-1-15), Kelola Kontak (ORMV-1-16), Kelola Identitas Organisasi (ORMV-1-17)
Route::middleware(['auth:sanctum', 'akun.aktif', 'peran:akun_organisasi'])
    ->prefix('organisasi')
    ->group(function () {
        Route::get('/identitas', [IdentitasOrganisasiController::class, 'show']);
        Route::match(['post', 'put'], '/identitas', [IdentitasOrganisasiController::class, 'updateIdentitas']);

        Route::get('/deskripsi', [ProfilOrganisasiController::class, 'showDeskripsi']);
        Route::match(['put', 'patch'], '/deskripsi', [ProfilOrganisasiController::class, 'updateDeskripsi']);

        Route::get('/portofolio', [PortofolioController::class, 'index']);
        Route::get('/portofolio/{id}', [PortofolioController::class, 'show'])
            ->whereNumber('id');
        Route::post('/portofolio', [PortofolioController::class, 'store'])
            ->middleware('akun.aktif:upload_portofolio');
        Route::match(['put', 'patch'], '/portofolio/{id}', [PortofolioController::class, 'update'])
            ->whereNumber('id')
            ->middleware('akun.aktif:upload_portofolio');
        Route::delete('/portofolio/{id}', [PortofolioController::class, 'destroy'])
            ->whereNumber('id');

        Route::get('/kontak', [KontakController::class, 'index']);
        Route::post('/kontak', [KontakController::class, 'store']);
        Route::match(['put', 'patch'], '/kontak/{id}', [KontakController::class, 'update'])
            ->whereNumber('id');
        Route::delete('/kontak/{id}', [KontakController::class, 'destroy'])
            ->whereNumber('id');

        // Manajemen Event (ORMV-1-21, ORMV-1-24, ORMV-1-25, ORMV-1-26)
        Route::get('/event', [EventController::class, 'index']);
        Route::post('/event', [EventController::class, 'store'])
            ->middleware('akun.aktif:post_konten_event');
        Route::get('/event/{id}', [EventController::class, 'show'])
            ->whereNumber('id');
        Route::match(['put', 'patch', 'post'], '/event/{id}', [EventController::class, 'update'])
            ->whereNumber('id')
            ->middleware('akun.aktif:post_konten_event');
        Route::delete('/event/{id}', [EventController::class, 'destroy'])
            ->whereNumber('id');

        // Ajakan Kolaborasi & Undangan Event (ORMV-1-22, ORMV-1-23)
        Route::get('/event/{id}/organisasi-tersedia', [AjakanController::class, 'pilihOrganisasi'])
            ->whereNumber('id');
        Route::post('/event/{id}/ajak-kolaborasi', [AjakanController::class, 'ajakKolaborasi'])
            ->whereNumber('id')
            ->middleware('akun.aktif:kolaborasi_undangan');
        Route::post('/event/{id}/kolaborasi/{id_ajakan}/batalkan', [AjakanController::class, 'batalkanKolaborasi'])
            ->whereNumber('id')->whereNumber('id_ajakan');

        Route::post('/event/{id}/undang', [AjakanController::class, 'undangOrganisasi'])
            ->whereNumber('id')
            ->middleware('akun.aktif:kolaborasi_undangan');
        Route::post('/event/{id}/undangan/{id_ajakan}/batalkan', [AjakanController::class, 'batalkanUndangan'])
            ->whereNumber('id')->whereNumber('id_ajakan');

        Route::get('/event/{id}/ajakan', [AjakanController::class, 'ajakanEvent'])
            ->whereNumber('id');

        // Kartu Ajakan & Undangan Masuk, Lihat Detail, dan Jawab (ORMV-1-28, ORMV-1-29)
        Route::get('/ajakan-masuk', [AjakanController::class, 'index']);
        Route::get('/ajakan-masuk/{id_ajakan}', [AjakanController::class, 'show'])
            ->whereNumber('id_ajakan');
        Route::post('/ajakan-masuk/{id_ajakan}/jawab', [AjakanController::class, 'jawab'])
            ->whereNumber('id_ajakan')
            ->middleware('akun.aktif:kolaborasi_undangan');

        // Tambah Event ke Portofolio (ORMV-1-27)
        Route::get('/events-selesai', [PortofolioEventController::class, 'eventSelesai']);
        Route::get('/events-selesai/{id}/prefill', [PortofolioEventController::class, 'prefill'])
            ->whereNumber('id');
        Route::post('/events-selesai/{id}/portofolio', [PortofolioEventController::class, 'store'])
            ->whereNumber('id')
            ->middleware('akun.aktif:upload_portofolio');
        Route::get('/events/{id}/prefill-portofolio', [PortofolioEventController::class, 'prefill'])
            ->whereNumber('id');
        Route::post('/events/{id}/portofolio', [PortofolioEventController::class, 'store'])
            ->whereNumber('id')
            ->middleware('akun.aktif:upload_portofolio');

        // Notifikasi Organisasi (ORMV-1-34)
        Route::get('/notifikasi', [NotifikasiController::class, 'index']);
        Route::get('/notifikasi/unread-count', [NotifikasiController::class, 'unreadCount']);
        Route::post('/notifikasi/baca-semua', [NotifikasiController::class, 'markAllAsRead']);
        Route::match(['post', 'patch', 'put'], '/notifikasi/{id}/baca', [NotifikasiController::class, 'open'])
            ->whereNumber('id');

        // Lapor Konten (ORMV-1-36)
        Route::get('/laporan/form', [LaporanController::class, 'formLaporan']);
        Route::post('/laporan', [LaporanController::class, 'kirimLaporan']);
    });

// Admin Panel â€” Manajemen Role & Permission & Ringkasan
Route::middleware(['auth:sanctum', 'akun.aktif'])
    ->prefix('admin-panel')
    ->group(function () {
        Route::get('/ringkasan', [RoleController::class, 'ringkasan'])
            ->middleware('role:super_admin');
        Route::get('/permissions', [RoleController::class, 'permissions'])
            ->middleware('permission:view roles');
            
        Route::post('/permissions', [PermissionController::class, 'store'])
            ->middleware('permission:create roles');
        Route::put('/permissions/{id}', [PermissionController::class, 'update'])
            ->middleware('permission:edit roles')
            ->whereNumber('id');
        Route::delete('/permissions/{id}', [PermissionController::class, 'destroy'])
            ->middleware('permission:delete roles')
            ->whereNumber('id');

        Route::get('/roles', [RoleController::class, 'index'])
            ->middleware('permission:view roles');
        Route::get('/roles/{id}', [RoleController::class, 'show'])
            ->middleware('permission:view roles')
            ->whereNumber('id');
        Route::post('/roles', [RoleController::class, 'store'])
            ->middleware('permission:create roles');
        Route::put('/roles/{id}', [RoleController::class, 'update'])
            ->middleware('permission:edit roles')
            ->whereNumber('id');
        Route::delete('/roles/{id}', [RoleController::class, 'destroy'])
            ->middleware('permission:delete roles')
            ->whereNumber('id');

        Route::get('/activities', [\App\Http\Controllers\LogAktivitasController::class, 'index'])
            ->middleware('role:super_admin');
        Route::get('/activities/filter-options', [\App\Http\Controllers\LogAktivitasController::class, 'getActivityLogFilterOptions'])
            ->middleware('role:super_admin');
    });

