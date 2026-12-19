<?php

namespace App\Http\Requests;

use App\Models\Organisasi;
use App\Models\PendaftaranOrganisasi;
use App\Models\Universitas;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;

class RegistrasiBemRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $rules = [
            'id_bidang'                => ['nullable', 'integer', 'exists:bidang_organisasi,id_bidang'],
            'nama_organisasi'          => ['required', 'string', 'max:150'],
            'nomor_telepon_organisasi' => ['required', 'string', 'regex:/^[0-9]+$/', 'max:20'],
            'tahun_berdiri'            => ['required', 'integer', 'digits:4', 'min:1900', 'max:' . date('Y')],
            'nama'                     => ['required', 'string', 'max:150'],
            'nim'                      => ['required', 'string', 'max:30'],
            'nomor_whatsapp'           => ['required', 'string', 'regex:/^08[0-9]{8,13}$/'],
            'nama_restoran_favorit'    => ['required', 'string', 'max:100'],
            'username'                 => ['required', 'string', 'max:100', 'regex:/^\S+$/', 'unique:pengguna,username'],
            'password'                 => ['required', 'string', 'min:8', 'regex:/[a-zA-Z]/', 'regex:/[0-9]/'],
            'setuju_ketentuan'         => ['required', 'accepted'],
            'foto_ktm'                 => ['required', 'file', 'mimes:jpg,jpeg', 'max:1024'],
            'sk_organisasi'            => ['required', 'file', 'mimes:pdf', 'max:2048'],
            'sk_kepengurusan'          => ['required', 'file', 'mimes:pdf', 'max:2048'],
        ];

        if ($this->has('nama_instansi') && ! $this->has('id_universitas')) {
            $rules['nama_instansi'] = ['required', 'string', 'max:150'];
        } else {
            $rules['id_universitas'] = ['required', 'integer', 'exists:universitas,id_universitas'];
            $rules['nama_instansi']  = ['nullable', 'string', 'max:150'];
        }

        return $rules;
    }

    public function messages(): array
    {
        return [
            'id_bidang.exists'                  => 'Bidang organisasi tidak ditemukan',
            'id_universitas.required'           => 'Universitas wajib dipilih',
            'id_universitas.integer'            => 'ID universitas harus berupa angka',
            'id_universitas.exists'             => 'Universitas tidak ditemukan',
            'nama_instansi.required'            => 'Nama instansi/kampus wajib diisi',
            'nama_instansi.string'              => 'Nama instansi/kampus harus berupa teks',
            'nama_instansi.max'                 => 'Nama instansi/kampus maksimal 150 karakter',
            'nama_organisasi.required'          => 'Nama organisasi wajib diisi',
            'nama_organisasi.string'            => 'Nama organisasi harus berupa teks',
            'nama_organisasi.max'               => 'Nama organisasi maksimal 150 karakter',
            'nomor_telepon_organisasi.required' => 'Nomor telepon organisasi wajib diisi',
            'nomor_telepon_organisasi.string'   => 'Nomor telepon organisasi harus berupa teks',
            'nomor_telepon_organisasi.regex'    => 'Nomor telepon organisasi hanya boleh berisi angka',
            'nomor_telepon_organisasi.max'      => 'Nomor telepon organisasi maksimal 20 karakter',
            'tahun_berdiri.required'            => 'Tahun berdiri organisasi wajib diisi',
            'tahun_berdiri.integer'             => 'Tahun berdiri organisasi harus berupa angka',
            'tahun_berdiri.digits'              => 'Tahun berdiri organisasi harus terdiri dari 4 digit',
            'tahun_berdiri.min'                 => 'Tahun berdiri organisasi minimal tahun 1900',
            'tahun_berdiri.max'                 => 'Tahun berdiri organisasi tidak boleh melebihi tahun berjalan',
            'nama.required'                     => 'Nama penanggung jawab wajib diisi',
            'nama.string'                       => 'Nama penanggung jawab harus berupa teks',
            'nama.max'                          => 'Nama penanggung jawab maksimal 150 karakter',
            'nim.required'                      => 'NIM wajib diisi',
            'nim.string'                        => 'NIM harus berupa teks',
            'nim.max'                           => 'NIM maksimal 30 karakter',
            'nomor_whatsapp.required'           => 'Nomor WhatsApp wajib diisi',
            'nomor_whatsapp.string'             => 'Nomor WhatsApp harus berupa teks',
            'nomor_whatsapp.regex'              => 'Nomor WhatsApp harus diawali 08 dan terdiri dari 10-15 digit angka',
            'nama_restoran_favorit.required'    => 'Nama restoran favorit wajib diisi',
            'nama_restoran_favorit.string'      => 'Nama restoran favorit harus berupa teks',
            'nama_restoran_favorit.max'         => 'Nama restoran favorit maksimal 100 karakter',
            'username.required'                 => 'Username wajib diisi',
            'username.string'                   => 'Username harus berupa teks',
            'username.max'                      => 'Username maksimal 100 karakter',
            'username.regex'                    => 'Username tidak boleh mengandung spasi',
            'username.unique'                   => 'Username sudah digunakan',
            'setuju_ketentuan.required'         => 'Anda harus menyetujui Ketentuan Penggunaan terlebih dahulu',
            'setuju_ketentuan.accepted'         => 'Anda harus menyetujui Ketentuan Penggunaan terlebih dahulu',
            'password.required'                 => 'Password wajib diisi',
            'password.string'                   => 'Password harus berupa teks',
            'password.min'                      => 'Password minimal 8 karakter',
            'password.regex'                    => 'Password harus mengandung huruf dan angka',
            'foto_ktm.required'                 => 'Foto KTM wajib diunggah',
            'foto_ktm.file'                     => 'Foto KTM harus berupa file',
            'foto_ktm.mimes'                    => 'Foto KTM harus berformat JPG/JPEG',
            'foto_ktm.max'                      => 'Foto KTM maksimal 1 MB',
            'sk_organisasi.required'            => 'SK Organisasi wajib diunggah',
            'sk_organisasi.file'                => 'SK Organisasi harus berupa file',
            'sk_organisasi.mimes'               => 'SK Organisasi harus berformat PDF',
            'sk_organisasi.max'                 => 'SK Organisasi maksimal 2 MB',
            'sk_kepengurusan.required'          => 'SK Kepengurusan wajib diunggah',
            'sk_kepengurusan.file'              => 'SK Kepengurusan harus berupa file',
            'sk_kepengurusan.mimes'             => 'SK Kepengurusan harus berformat PDF',
            'sk_kepengurusan.max'               => 'SK Kepengurusan maksimal 2 MB',
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function ($validator) {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $idUniversitas = $this->input('id_universitas');
            $namaInstansi = $this->input('nama_instansi');
            $namaOrganisasi = $this->input('nama_organisasi');

            $universitas = null;
            $errorKey = 'id_universitas';

            if ($idUniversitas) {
                $universitas = Universitas::find($idUniversitas);
                $errorKey = 'id_universitas';
            } elseif ($namaInstansi) {
                $universitas = Universitas::whereRaw('LOWER(TRIM(nama_universitas)) = ?', [strtolower(trim($namaInstansi))])->first();
                $errorKey = 'nama_instansi';
            }

            if ($universitas) {
                // Satu BEM per universitas: tidak boleh ada BEM lain dengan status menunggu atau disetujui
                $adaBem = PendaftaranOrganisasi::whereIn('status_pendaftaran', ['menunggu', 'disetujui'])
                    ->whereHas('organisasi', function ($q) use ($universitas) {
                        $q->where('id_universitas', $universitas->id_universitas)
                            ->where('jenis_organisasi', 'bem');
                    })
                    ->exists();

                if ($adaBem) {
                    $validator->errors()->add($errorKey, 'BEM untuk universitas ini sudah terdaftar');
                }

                // Nama organisasi unik dalam universitas yang sama
                if ($namaOrganisasi) {
                    $namaKembar = Organisasi::where('id_universitas', $universitas->id_universitas)
                        ->whereRaw('LOWER(TRIM(nama_organisasi)) = ?', [strtolower(trim($namaOrganisasi))])
                        ->exists();

                    if ($namaKembar) {
                        $validator->errors()->add('nama_organisasi', 'Nama organisasi sudah terdaftar di universitas ini');
                    }
                }
            }
        });
    }

    protected function failedValidation(Validator $validator): void
    {
        throw new HttpResponseException(response()->json([
            'success' => false,
            'message' => 'Data tidak valid',
            'errors'  => $validator->errors(),
        ], 422));
    }
}