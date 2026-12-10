<?php

namespace Tests\Feature;

use App\Models\AlasanPelaporan;
use App\Models\DetailLaporan;
use App\Models\Event;
use App\Models\KategoriEvent;
use App\Models\LaporanKonten;
use App\Models\Organisasi;
use App\Models\Pengguna;
use App\Models\Portofolio;
use App\Models\Universitas;
use Database\Seeders\AlasanPelaporanSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class LaporKontenTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Role::findOrCreate('super_admin', 'web');
        Role::findOrCreate('administrator', 'web');
        Role::findOrCreate('akun_bem', 'web');
        Role::findOrCreate('akun_hmj_ukm', 'web');
        Role::findOrCreate('anggota', 'web');

        KategoriEvent::firstOrCreate(['nama_kategori' => 'Seminar']);
        $this->seed(AlasanPelaporanSeeder::class);
    }

    private function buatAkunOrganisasi(string $jenis = 'bem', string $statusAkun = 'aktif', string $statusOrg = 'aktif'): array
    {
        $univ = Universitas::firstOrCreate(['nama_universitas' => 'Universitas ' . uniqid()]);

        $user = Pengguna::factory()->akunOrganisasi()->create([
            'status_akun' => $statusAkun,
        ]);

        $org = Organisasi::create([
            'id_universitas'     => $univ->id_universitas,
            'id_akun_organisasi' => $user->id_pengguna,
            'nama_organisasi'    => strtoupper($jenis) . ' ' . uniqid(),
            'jenis_organisasi'   => $jenis,
            'nomor_telepon'      => '081234567890',
            'deskripsi'          => 'Deskripsi ' . $jenis,
            'status_organisasi'  => $statusOrg,
        ]);

        $roleName = ($jenis === 'bem') ? 'akun_bem' : 'akun_hmj_ukm';
        $user->syncRoles($roleName);

        $token = $user->createToken('auth_token', ['*'])->plainTextToken;

        return [$user, $org, $token];
    }

    private function buatAkunNonOrganisasi(string $peran): array
    {
        $user = Pengguna::factory()->create([
            'peran'       => $peran,
            'status_akun' => 'aktif',
        ]);
        $user->syncRoles($peran);
        $token = $user->createToken('auth_token', ['*'])->plainTextToken;

        return [$user, $token];
    }

    private function buatEvent(Organisasi $org): Event
    {
        return Event::create([
            'id_organisasi'       => $org->id_organisasi,
            'id_kategori'         => KategoriEvent::first()->id,
            'judul'               => 'Event Uji ' . uniqid(),
            'deskripsi'           => 'Deskripsi event uji',
            'tanggal_event'       => now()->addDays(10)->format('Y-m-d H:i:s'),
            'tautan_pendaftaran'  => 'https://example.com/daftar',
            'periode_mulai'       => now()->addDays(1)->format('Y-m-d H:i:s'),
            'periode_selesai'     => now()->addDays(8)->format('Y-m-d H:i:s'),
            'jangkauan_publikasi' => 'multi_universitas',
        ]);
    }

    private function buatPortofolio(Organisasi $org): Portofolio
    {
        return Portofolio::create([
            'id_organisasi' => $org->id_organisasi,
            'judul'         => 'Portofolio Uji ' . uniqid(),
            'tahun'         => 2025,
            'deskripsi'     => 'Deskripsi portofolio uji',
            'dokumentasi'   => 'https://example.com/dokumentasi.pdf',
        ]);
    }

    public function test_seeder_alasan_pelaporan_idempoten_dan_endpoint_master_berfungsi(): void
    {
        $countAwal = AlasanPelaporan::count();
        $this->assertGreaterThanOrEqual(5, $countAwal);

        // Jalankan ulang seeder untuk pastikan idempoten
        $this->seed(AlasanPelaporanSeeder::class);
        $this->assertSame($countAwal, AlasanPelaporan::count());

        $response = $this->getJson('/api/master/alasan-pelaporan');

        $response->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonStructure([
                'success',
                'data' => [
                    '*' => ['id_alasan_pelaporan', 'nama_alasan', 'deskripsi'],
                ],
            ]);

        $this->assertCount($countAwal, $response->json('data'));
    }

    public function test_organisasi_dapat_mengambil_form_laporan_dan_melaporkan_event_dengan_bukti_opsional(): void
    {
        Storage::fake('public');

        [, $orgPelapor, $tokenPelapor] = $this->buatAkunOrganisasi('hmj');
        [, $orgPemilik] = $this->buatAkunOrganisasi('bem');

        $event = $this->buatEvent($orgPemilik);
        $alasan = AlasanPelaporan::first();

        // 1. Ambil form laporan
        $formResponse = $this->withHeader('Authorization', "Bearer {$tokenPelapor}")
            ->getJson("/api/organisasi/laporan/form?jenis_konten=event&id_konten={$event->id}");

        $formResponse->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.target_konten.jenis_konten', 'event')
            ->assertJsonPath('data.target_konten.id_konten', $event->id)
            ->assertJsonPath('data.target_konten.organisasi.id_organisasi', $orgPemilik->id_organisasi)
            ->assertJsonCount(AlasanPelaporan::count(), 'data.alasan_pelaporan');

        // 2. Kirim laporan dengan bukti PNG <= 2 MB
        $bukti = UploadedFile::fake()->image('bukti-laporan.png', 400, 400)->size(500);

        $kirimResponse = $this->withHeader('Authorization', "Bearer {$tokenPelapor}")
            ->post('/api/organisasi/laporan', [
                'jenis_konten'        => 'event',
                'id_konten'           => $event->id,
                'id_alasan_pelaporan' => $alasan->id_alasan_pelaporan,
                'keterangan'          => 'Konten event mengandung informasi yang menyesatkan.',
                'bukti'               => $bukti,
            ], ['Accept' => 'application/json']);

        $kirimResponse->assertStatus(201)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.laporan.jenis_konten', 'event')
            ->assertJsonPath('data.laporan.id_event', $event->id)
            ->assertJsonPath('data.laporan.id_organisasi_terlapor', $orgPemilik->id_organisasi)
            ->assertJsonPath('data.laporan.status_laporan', 'menunggu')
            ->assertJsonPath('data.laporan.status_label', 'Menunggu')
            ->assertJsonPath('data.laporan.jumlah_pelapor', 1)
            ->assertJsonPath('data.detail_laporan.id_organisasi_pelapor', $orgPelapor->id_organisasi)
            ->assertJsonPath('data.detail_laporan.id_alasan_pelaporan', $alasan->id_alasan_pelaporan)
            ->assertJsonPath('data.detail_laporan.status_detail', 'menunggu')
            ->assertJsonPath('data.detail_laporan.status_label', 'Menunggu');

        $buktiPath = $kirimResponse->json('data.detail_laporan.bukti_path');
        $this->assertNotNull($buktiPath);
        Storage::disk('public')->assertExists($buktiPath);

        $this->assertDatabaseHas('laporan_konten', [
            'jenis_konten'           => 'event',
            'id_event'               => $event->id,
            'id_organisasi_terlapor' => $orgPemilik->id_organisasi,
            'status_laporan'         => 'menunggu',
            'jumlah_pelapor'         => 1,
        ]);

        $this->assertDatabaseHas('detail_laporan', [
            'id_organisasi_pelapor' => $orgPelapor->id_organisasi,
            'id_alasan_pelaporan'   => $alasan->id_alasan_pelaporan,
            'status_detail'         => 'menunggu',
        ]);
    }

    public function test_organisasi_dapat_melaporkan_portofolio_tanpa_bukti(): void
    {
        [, $orgPelapor, $tokenPelapor] = $this->buatAkunOrganisasi('ukm');
        [, $orgPemilik] = $this->buatAkunOrganisasi('bem');

        $portofolio = $this->buatPortofolio($orgPemilik);
        $alasan = AlasanPelaporan::first();

        $formResponse = $this->withHeader('Authorization', "Bearer {$tokenPelapor}")
            ->getJson("/api/organisasi/laporan/form?jenis_konten=portofolio&id_konten={$portofolio->id_portofolio}");

        $formResponse->assertStatus(200)
            ->assertJsonPath('data.target_konten.jenis_konten', 'portofolio')
            ->assertJsonPath('data.target_konten.id_konten', $portofolio->id_portofolio);

        $kirimResponse = $this->withHeader('Authorization', "Bearer {$tokenPelapor}")
            ->postJson('/api/organisasi/laporan', [
                'jenis_konten'        => 'portofolio',
                'id_konten'           => $portofolio->id_portofolio,
                'id_alasan_pelaporan' => $alasan->id_alasan_pelaporan,
                'keterangan'          => 'Dokumentasi portofolio merupakan klaim palsu.',
            ]);

        $kirimResponse->assertStatus(201)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.laporan.jenis_konten', 'portofolio')
            ->assertJsonPath('data.laporan.id_portofolio', $portofolio->id_portofolio)
            ->assertJsonPath('data.laporan.status_laporan', 'menunggu')
            ->assertJsonPath('data.laporan.jumlah_pelapor', 1)
            ->assertJsonPath('data.detail_laporan.bukti_path', null)
            ->assertJsonPath('data.detail_laporan.bukti_url', null);

        $this->assertTrue(LaporanKonten::cekSudahDilaporkan(
            $orgPelapor->id_organisasi,
            'portofolio',
            $portofolio->id_portofolio
        ));
    }

    public function test_ditolak_jika_tidak_login_atau_bukan_akun_organisasi(): void
    {
        [, $orgPemilik] = $this->buatAkunOrganisasi('bem');
        $event = $this->buatEvent($orgPemilik);
        $alasan = AlasanPelaporan::first();

        // 1. Unauthenticated
        $this->getJson("/api/organisasi/laporan/form?jenis_konten=event&id_konten={$event->id}")
            ->assertStatus(401);
        $this->postJson('/api/organisasi/laporan', [
            'jenis_konten'        => 'event',
            'id_konten'           => $event->id,
            'id_alasan_pelaporan' => $alasan->id_alasan_pelaporan,
            'keterangan'          => 'Laporan tanpa login',
        ])->assertStatus(401);

        // 2. Anggota, Administrator, Super Admin ditolak (403)
        foreach (['anggota', 'administrator', 'super_admin'] as $peran) {
            auth()->forgetGuards();
            [, $token] = $this->buatAkunNonOrganisasi($peran);

            $this->withHeader('Authorization', "Bearer {$token}")
                ->getJson("/api/organisasi/laporan/form?jenis_konten=event&id_konten={$event->id}")
                ->assertStatus(403);

            $this->withHeader('Authorization', "Bearer {$token}")
                ->postJson('/api/organisasi/laporan', [
                    'jenis_konten'        => 'event',
                    'id_konten'           => $event->id,
                    'id_alasan_pelaporan' => $alasan->id_alasan_pelaporan,
                    'keterangan'          => 'Laporan oleh non-organisasi',
                ])->assertStatus(403);
        }

        // 3. Organisasi belum aktif ditolak (403)
        auth()->forgetGuards();
        [, , $tokenOrgNonaktif] = $this->buatAkunOrganisasi('hmj', 'aktif', 'menunggu');
        $this->withHeader('Authorization', "Bearer {$tokenOrgNonaktif}")
            ->postJson('/api/organisasi/laporan', [
                'jenis_konten'        => 'event',
                'id_konten'           => $event->id,
                'id_alasan_pelaporan' => $alasan->id_alasan_pelaporan,
                'keterangan'          => 'Laporan organisasi belum aktif',
            ])->assertStatus(403);
    }

    public function test_ditolak_jika_melaporkan_konten_milik_organisasi_sendiri(): void
    {
        [, $org, $token] = $this->buatAkunOrganisasi('bem');
        $event = $this->buatEvent($org);
        $portofolio = $this->buatPortofolio($org);
        $alasan = AlasanPelaporan::first();

        // Event sendiri
        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson("/api/organisasi/laporan/form?jenis_konten=event&id_konten={$event->id}")
            ->assertStatus(403)
            ->assertJsonPath('success', false);

        $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/organisasi/laporan', [
                'jenis_konten'        => 'event',
                'id_konten'           => $event->id,
                'id_alasan_pelaporan' => $alasan->id_alasan_pelaporan,
                'keterangan'          => 'Melaporkan event sendiri',
            ])->assertStatus(403);

        // Portofolio sendiri
        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson("/api/organisasi/laporan/form?jenis_konten=portofolio&id_konten={$portofolio->id_portofolio}")
            ->assertStatus(403);

        $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/organisasi/laporan', [
                'jenis_konten'        => 'portofolio',
                'id_konten'           => $portofolio->id_portofolio,
                'id_alasan_pelaporan' => $alasan->id_alasan_pelaporan,
                'keterangan'          => 'Melaporkan portofolio sendiri',
            ])->assertStatus(403);

        $this->assertDatabaseCount('laporan_konten', 0);
    }

    public function test_ditolak_jika_organisasi_sudah_pernah_melaporkan_konten_yang_sama(): void
    {
        [, $orgPelapor, $tokenPelapor] = $this->buatAkunOrganisasi('bem');
        [, $orgPemilik] = $this->buatAkunOrganisasi('hmj');

        $event = $this->buatEvent($orgPemilik);
        $alasan = AlasanPelaporan::first();

        // Laporan pertama berhasil
        $this->withHeader('Authorization', "Bearer {$tokenPelapor}")
            ->postJson('/api/organisasi/laporan', [
                'jenis_konten'        => 'event',
                'id_konten'           => $event->id,
                'id_alasan_pelaporan' => $alasan->id_alasan_pelaporan,
                'keterangan'          => 'Laporan pertama',
            ])->assertStatus(201);

        // Form laporan kedua ditolak (409)
        $this->withHeader('Authorization', "Bearer {$tokenPelapor}")
            ->getJson("/api/organisasi/laporan/form?jenis_konten=event&id_konten={$event->id}")
            ->assertStatus(409)
            ->assertJsonPath('success', false);

        // Kirim laporan kedua ditolak (409)
        $this->withHeader('Authorization', "Bearer {$tokenPelapor}")
            ->postJson('/api/organisasi/laporan', [
                'jenis_konten'        => 'event',
                'id_konten'           => $event->id,
                'id_alasan_pelaporan' => $alasan->id_alasan_pelaporan,
                'keterangan'          => 'Laporan duplikat',
            ])->assertStatus(409)
            ->assertJsonPath('success', false);

        $this->assertDatabaseCount('laporan_konten', 1);
        $this->assertDatabaseCount('detail_laporan', 1);
        $this->assertTrue(LaporanKonten::cekSudahDilaporkan($orgPelapor->id_organisasi, 'event', $event->id));
    }

    public function test_penggabungan_kasus_laporan_dari_banyak_pelapor_dan_status_menunggu(): void
    {
        [, $orgPelapor1, $token1] = $this->buatAkunOrganisasi('bem');
        [, $orgPelapor2, $token2] = $this->buatAkunOrganisasi('ukm');
        [, $orgPemilik] = $this->buatAkunOrganisasi('hmj');

        $event = $this->buatEvent($orgPemilik);
        $alasanList = AlasanPelaporan::orderBy('id_alasan_pelaporan')->get();

        // Pelapor 1
        $this->withHeader('Authorization', "Bearer {$token1}")
            ->postJson('/api/organisasi/laporan', [
                'jenis_konten'        => 'event',
                'id_konten'           => $event->id,
                'id_alasan_pelaporan' => $alasanList[0]->id_alasan_pelaporan,
                'keterangan'          => 'Laporan pelapor pertama',
            ])->assertStatus(201);

        // Pelapor 2 untuk konten yang sama
        auth()->forgetGuards();
        $res2 = $this->withHeader('Authorization', "Bearer {$token2}")
            ->postJson('/api/organisasi/laporan', [
                'jenis_konten'        => 'event',
                'id_konten'           => $event->id,
                'id_alasan_pelaporan' => $alasanList[1]->id_alasan_pelaporan,
                'keterangan'          => 'Laporan pelapor kedua',
            ]);

        $res2->assertStatus(201)
            ->assertJsonPath('data.laporan.status_laporan', 'menunggu')
            ->assertJsonPath('data.laporan.status_label', 'Menunggu')
            ->assertJsonPath('data.laporan.jumlah_pelapor', 2);

        // Hanya 1 header laporan_konten dan 2 detail_laporan
        $this->assertDatabaseCount('laporan_konten', 1);
        $this->assertDatabaseCount('detail_laporan', 2);

        $kasusMenunggu = LaporanKonten::menunggu()
            ->with('detailLaporan')
            ->get();

        $this->assertCount(1, $kasusMenunggu);
        $this->assertSame(2, $kasusMenunggu->first()->jumlah_pelapor);
        $this->assertCount(2, $kasusMenunggu->first()->detailLaporan);
        $this->assertEqualsCanonicalizing(
            [$orgPelapor1->id_organisasi, $orgPelapor2->id_organisasi],
            $kasusMenunggu->first()->detailLaporan->pluck('id_organisasi_pelapor')->all()
        );
    }

    public function test_validasi_gagal_untuk_alasan_keterangan_dan_bukti_tidak_sesuai(): void
    {
        Storage::fake('public');

        [, , $tokenPelapor] = $this->buatAkunOrganisasi('bem');
        [, $orgPemilik] = $this->buatAkunOrganisasi('hmj');

        $event = $this->buatEvent($orgPemilik);
        $alasan = AlasanPelaporan::first();

        // 1. Keterangan kosong / hanya spasi & id_alasan_pelaporan tidak valid
        $this->withHeader('Authorization', "Bearer {$tokenPelapor}")
            ->postJson('/api/organisasi/laporan', [
                'jenis_konten'        => 'event',
                'id_konten'           => $event->id,
                'id_alasan_pelaporan' => 999999,
                'keterangan'          => '   ',
            ])->assertStatus(422)
            ->assertJsonPath('success', false)
            ->assertJsonValidationErrors(['id_alasan_pelaporan', 'keterangan']);

        // 2. Bukti bukan JPG/JPEG/PNG (mis. PDF)
        $filePdf = UploadedFile::fake()->create('bukti.pdf', 500, 'application/pdf');
        $this->withHeader('Authorization', "Bearer {$tokenPelapor}")
            ->post('/api/organisasi/laporan', [
                'jenis_konten'        => 'event',
                'id_konten'           => $event->id,
                'id_alasan_pelaporan' => $alasan->id_alasan_pelaporan,
                'keterangan'          => 'Keterangan valid',
                'bukti'               => $filePdf,
            ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['bukti']);

        // 3. Bukti melebihi 2 MB (> 2048 KB)
        $fileBesar = UploadedFile::fake()->image('bukti-besar.jpg', 800, 800)->size(2500);
        $this->withHeader('Authorization', "Bearer {$tokenPelapor}")
            ->post('/api/organisasi/laporan', [
                'jenis_konten'        => 'event',
                'id_konten'           => $event->id,
                'id_alasan_pelaporan' => $alasan->id_alasan_pelaporan,
                'keterangan'          => 'Keterangan valid',
                'bukti'               => $fileBesar,
            ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['bukti']);
    }

    public function test_konten_target_tidak_ditemukan_mengembalikan_404(): void
    {
        [, , $tokenPelapor] = $this->buatAkunOrganisasi('bem');
        $alasan = AlasanPelaporan::first();

        $this->withHeader('Authorization', "Bearer {$tokenPelapor}")
            ->getJson('/api/organisasi/laporan/form?jenis_konten=event&id_konten=999999')
            ->assertStatus(404);

        $this->withHeader('Authorization', "Bearer {$tokenPelapor}")
            ->postJson('/api/organisasi/laporan', [
                'jenis_konten'        => 'portofolio',
                'id_konten'           => 999999,
                'id_alasan_pelaporan' => $alasan->id_alasan_pelaporan,
                'keterangan'          => 'Target tidak ditemukan',
            ])->assertStatus(404);
    }
}
