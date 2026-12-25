<?php

namespace Tests\Feature;

use App\Models\Organisasi;
use App\Models\Pengguna;
use App\Models\ProfilAnggota;
use App\Models\Universitas;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class VerifikasiPemulihanTest extends TestCase
{
    use RefreshDatabase;

    private function buatUniversitas(string $nama = 'Universitas Uji'): Universitas
    {
        return Universitas::firstOrCreate(
            ['nama_universitas' => $nama],
            ['logo' => null]
        );
    }

    private function buatPengguna(string $peran, array $userAttrs = [], array $profilAttrs = []): array
    {
        $user = Pengguna::factory()->create(array_merge([
            'peran'       => $peran,
            'status_akun' => 'aktif',
            'kata_sandi'  => 'Password123',
        ], $userAttrs));

        $profil = ProfilAnggota::create(array_merge([
            'id_pengguna' => $user->id_pengguna,
        ], $profilAttrs));

        $token = $user->createToken('test-token')->plainTextToken;

        return [$user, $profil, $token];
    }

    private function buatOrganisasi(Pengguna $akun, int $idUniversitas, array $overrides = []): Organisasi
    {
        return Organisasi::create(array_merge([
            'id_universitas'     => $idUniversitas,
            'id_akun_organisasi' => $akun->id_pengguna,
            'nama_organisasi'    => 'BEM Universitas Uji',
            'jenis_organisasi'   => 'bem',
            'nomor_telepon'      => '081234567890',
            'tahun_berdiri'      => '2015',
            'status_organisasi'  => 'aktif',
        ], $overrides));
    }

    public function test_data_pemulihan_terenkripsi_di_database_dan_aman_di_serialisasi(): void
    {
        $univ = $this->buatUniversitas();
        [$user, $profil] = $this->buatPengguna('anggota', [], [
            'nim'                   => '2026001',
            'nama_ibu_kandung'      => 'Siti Aminah',
            'nama_restoran_favorit' => 'Bakso Malang',
        ]);
        $organisasi = $this->buatOrganisasi($user, $univ->id_universitas);

        $rawProfil = DB::table('profil_anggota')->where('id_profil_anggota', $profil->id_profil_anggota)->first();
        $this->assertNotSame('Siti Aminah', $rawProfil->nama_ibu_kandung);
        $this->assertNotSame('Bakso Malang', $rawProfil->nama_restoran_favorit);
        $this->assertSame('Siti Aminah', Crypt::decryptString($rawProfil->nama_ibu_kandung));
        $this->assertSame('Bakso Malang', Crypt::decryptString($rawProfil->nama_restoran_favorit));

        $rawOrganisasi = DB::table('organisasi')->where('id_organisasi', $organisasi->id_organisasi)->first();
        $this->assertNotSame('2015', $rawOrganisasi->tahun_berdiri);
        $this->assertSame('2015', Crypt::decryptString($rawOrganisasi->tahun_berdiri));

        $profilSegar = $profil->fresh();
        $organisasiSegar = $organisasi->fresh();
        $this->assertSame('Siti Aminah', $profilSegar->nama_ibu_kandung);
        $this->assertSame('Bakso Malang', $profilSegar->nama_restoran_favorit);
        $this->assertSame('2015', $organisasiSegar->tahun_berdiri);

        $this->assertArrayNotHasKey('nama_ibu_kandung', $profilSegar->toArray());
        $this->assertArrayNotHasKey('nama_restoran_favorit', $profilSegar->toArray());
        $this->assertArrayNotHasKey('tahun_berdiri', $organisasiSegar->toArray());
    }

    public function test_data_lama_plaintext_tetap_dapat_dibaca_tanpa_error(): void
    {
        $univ = $this->buatUniversitas();
        [$user, $profil, $token] = $this->buatPengguna('anggota', [], [
            'nim'                   => '2026002',
            'nama_ibu_kandung'      => 'Siti Baru',
            'nama_restoran_favorit' => 'Resto Baru',
        ]);
        $organisasi = $this->buatOrganisasi($user, $univ->id_universitas, [
            'tahun_berdiri' => '2018',
        ]);

        DB::table('profil_anggota')
            ->where('id_profil_anggota', $profil->id_profil_anggota)
            ->update([
                'nama_ibu_kandung'      => 'Ibu Lama',
                'nama_restoran_favorit' => 'Resto Lama',
            ]);
        DB::table('organisasi')
            ->where('id_organisasi', $organisasi->id_organisasi)
            ->update(['tahun_berdiri' => '2014']);

        $this->assertSame('Ibu Lama', $profil->fresh()->nama_ibu_kandung);
        $this->assertSame('Resto Lama', $profil->fresh()->nama_restoran_favorit);
        $this->assertSame('2014', $organisasi->fresh()->tahun_berdiri);

        $response = $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/profil');

        $response->assertOk()
            ->assertJsonPath('data.data_verifikasi_pemulihan.nama_ibu_kandung', 'Ibu Lama')
            ->assertJsonPath('data.data_verifikasi_pemulihan.nama_restoran_favorit', 'Resto Lama')
            ->assertJsonPath('data.data_verifikasi_pemulihan.tahun_berdiri', '2014');
    }

    public function test_profil_anggota_menampilkan_data_pemulihan_miliknya(): void
    {
        [$userAnggota, , $tokenAnggota] = $this->buatPengguna('anggota', [], [
            'nama_ibu_kandung'      => 'Ibu Anggota',
            'nama_restoran_favorit' => 'Resto Anggota',
        ]);

        $resAnggota = $this->withHeader('Authorization', "Bearer {$tokenAnggota}")
            ->getJson('/api/profil');
        $resAnggota->assertOk()
            ->assertJsonPath('data.id_pengguna', $userAnggota->id_pengguna)
            ->assertJsonPath('data.data_verifikasi_pemulihan.nama_ibu_kandung', 'Ibu Anggota')
            ->assertJsonPath('data.data_verifikasi_pemulihan.nama_restoran_favorit', 'Resto Anggota')
            ->assertJsonPath('data.data_verifikasi_pemulihan.tahun_berdiri', null);
    }

    public function test_profil_organisasi_menampilkan_tahun_berdiri_miliknya(): void
    {
        $univ = $this->buatUniversitas();
        [$userOrganisasi, , $tokenOrganisasi] = $this->buatPengguna('akun_organisasi', [], [
            'nama_restoran_favorit' => 'Resto Organisasi',
        ]);
        $this->buatOrganisasi($userOrganisasi, $univ->id_universitas, [
            'nama_organisasi' => 'BEM Organisasi Uji',
            'tahun_berdiri'   => '2016',
        ]);

        $resOrganisasi = $this->withHeader('Authorization', "Bearer {$tokenOrganisasi}")
            ->getJson('/api/profil');
        $resOrganisasi->assertOk()
            ->assertJsonPath('data.id_pengguna', $userOrganisasi->id_pengguna)
            ->assertJsonPath('data.data_verifikasi_pemulihan.tahun_berdiri', '2016')
            ->assertJsonPath('data.data_verifikasi_pemulihan.nama_restoran_favorit', 'Resto Organisasi')
            ->assertJsonPath('data.data_verifikasi_pemulihan.nama_ibu_kandung', null);
    }

    public function test_endpoint_publik_tidak_membocorkan_tahun_berdiri(): void
    {
        $univ = $this->buatUniversitas();
        [$user] = $this->buatPengguna('akun_organisasi');
        $organisasi = $this->buatOrganisasi($user, $univ->id_universitas, [
            'tahun_berdiri' => '2017',
        ]);

        $response = $this->getJson("/api/public/universitas/{$univ->id_universitas}/organisasi-lengkap");

        $response->assertOk();
        $list = collect($response->json('data.organisasi'));
        $item = $list->firstWhere('id_organisasi', $organisasi->id_organisasi);
        $this->assertNotNull($item);
        $this->assertArrayNotHasKey('tahun_berdiri', $item);
    }

    public function test_update_profil_menyimpan_username_dan_nim_serta_mengabaikan_field_pemulihan(): void
    {
        [$user, $profil, $token] = $this->buatPengguna('anggota', [
            'nama'     => 'Nama Awal',
            'username' => 'nama.awal',
        ], [
            'nim'                   => '2026003',
            'nama_ibu_kandung'      => 'Ibu Asli',
            'nama_restoran_favorit' => 'Resto Asli',
        ]);

        Pengguna::factory()->create(['username' => 'username.terpakai']);

        $response = $this->withHeader('Authorization', "Bearer {$token}")
            ->putJson('/api/profil', [
                'nama'                  => 'Nama Baru',
                'username'              => 'nama.baru',
                'nim'                   => '2026999',
                'nomor_whatsapp'        => '081234567890',
                'nama_ibu_kandung'      => 'Ibu Diubah',
                'nama_restoran_favorit' => 'Resto Diubah',
                'tahun_berdiri'         => '1999',
            ]);

        $response->assertOk()
            ->assertJsonPath('data.nama', 'Nama Baru')
            ->assertJsonPath('data.username', 'nama.baru')
            ->assertJsonPath('data.nim', '2026999')
            ->assertJsonPath('data.data_verifikasi_pemulihan.nama_ibu_kandung', 'Ibu Asli')
            ->assertJsonPath('data.data_verifikasi_pemulihan.nama_restoran_favorit', 'Resto Asli');

        $this->assertDatabaseHas('pengguna', [
            'id_pengguna' => $user->id_pengguna,
            'nama'        => 'Nama Baru',
            'username'    => 'nama.baru',
        ]);
        $this->assertDatabaseHas('profil_anggota', [
            'id_profil_anggota' => $profil->id_profil_anggota,
            'nim'               => '2026999',
        ]);
        $this->assertSame('Ibu Asli', $profil->fresh()->nama_ibu_kandung);
        $this->assertSame('Resto Asli', $profil->fresh()->nama_restoran_favorit);

        $sameUsername = $this->withHeader('Authorization', "Bearer {$token}")
            ->putJson('/api/profil', [
                'nama'           => 'Nama Baru',
                'username'       => 'nama.baru',
                'nomor_whatsapp' => '081234567890',
            ]);
        $sameUsername->assertOk();

        $duplicate = $this->withHeader('Authorization', "Bearer {$token}")
            ->putJson('/api/profil', [
                'nama'           => 'Nama Baru',
                'username'       => 'username.terpakai',
                'nomor_whatsapp' => '081234567890',
            ]);
        $duplicate->assertStatus(422)->assertJsonValidationErrors(['username']);

        $withSpace = $this->withHeader('Authorization', "Bearer {$token}")
            ->putJson('/api/profil', [
                'nama'           => 'Nama Baru',
                'username'       => 'nama baru',
                'nomor_whatsapp' => '081234567890',
            ]);
        $withSpace->assertStatus(422)->assertJsonValidationErrors(['username']);
    }

    public function test_lupa_password_anggota_berfungsi_dengan_data_terenkripsi_dan_normalisasi(): void
    {
        [$user] = $this->buatPengguna('anggota', [
            'username' => 'pemulihan.anggota',
        ], [
            'nim'                   => '2024001',
            'nama_ibu_kandung'      => 'Siti  Aminah',
            'nama_restoran_favorit' => 'Bakso Malang',
        ]);

        $this->postJson('/api/auth/lupa-password/cek-username', [
            'username' => 'pemulihan.anggota',
        ])->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.peran', 'anggota');

        $verifikasi = $this->postJson('/api/auth/lupa-password/verifikasi-anggota', [
            'username'              => 'pemulihan.anggota',
            'nim'                   => ' 2024001 ',
            'nama_ibu_kandung'      => '  siti aminah ',
            'nama_restoran_favorit' => 'BAKSO   malang',
        ]);

        $verifikasi->assertOk()->assertJsonPath('success', true);
        $resetToken = $verifikasi->json('data.reset_token');
        $this->assertNotEmpty($resetToken);

        $this->postJson('/api/auth/lupa-password/reset', [
            'reset_token'         => $resetToken,
            'password_baru'       => 'PasswordBaru123',
            'konfirmasi_password' => 'PasswordBaru123',
        ])->assertOk()->assertJsonPath('success', true);

        $this->assertTrue(Hash::check('PasswordBaru123', $user->fresh()->kata_sandi));
    }

    public function test_lupa_password_organisasi_dan_pesan_error_generik(): void
    {
        $univ = $this->buatUniversitas();
        $akun = Pengguna::factory()->create([
            'username'    => 'pemulihan.org',
            'peran'       => 'akun_organisasi',
            'status_akun' => 'aktif',
        ]);
        ProfilAnggota::create([
            'id_pengguna'           => $akun->id_pengguna,
            'nim'                   => '2024002',
            'nama_restoran_favorit' => 'Sate Ayam',
        ]);
        $this->buatOrganisasi($akun, $univ->id_universitas, [
            'tahun_berdiri' => '2012',
        ]);

        $this->postJson('/api/auth/lupa-password/cek-username', [
            'username' => 'pemulihan.org',
        ])->assertOk()->assertJsonPath('data.peran', 'akun_organisasi');

        $this->postJson('/api/auth/lupa-password/verifikasi-organisasi', [
            'username'              => 'pemulihan.org',
            'nim'                   => '2024002',
            'tahun_berdiri'         => 2012,
            'nama_restoran_favorit' => '  sate   ayam ',
        ])->assertOk()->assertJsonPath('success', true);

        $salah = $this->postJson('/api/auth/lupa-password/verifikasi-organisasi', [
            'username'              => 'pemulihan.org',
            'nim'                   => '2024002',
            'tahun_berdiri'         => 2019,
            'nama_restoran_favorit' => 'Sate Ayam',
        ]);

        $salah->assertStatus(422)
            ->assertJsonPath('message', 'Data verifikasi tidak sesuai. Periksa kembali data yang dimasukkan.');

        $tidakAda = $this->postJson('/api/auth/lupa-password/cek-username', [
            'username' => 'username.tidak.ada',
        ]);
        $tidakAda->assertStatus(422)
            ->assertJsonPath('message', 'Data akun tidak dapat diverifikasi. Periksa kembali username yang dimasukkan.');
    }
}
