<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;

class KirimLaporanRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('keterangan') && is_string($this->input('keterangan'))) {
            $this->merge([
                'keterangan' => trim($this->input('keterangan')),
            ]);
        }
    }

    public function rules(): array
    {
        return [
            'jenis_konten'        => ['required', 'string', 'in:event,portofolio'],
            'id_konten'           => ['required', 'integer', 'min:1'],
            'id_alasan_pelaporan' => ['required', 'integer', 'exists:alasan_pelaporan,id_alasan_pelaporan'],
            'keterangan'          => ['required', 'string', 'max:2000'],
            'bukti'               => ['nullable', 'file', 'mimes:jpg,jpeg,png', 'max:2048'],
        ];
    }

    public function messages(): array
    {
        return [
            'jenis_konten.required'        => 'Jenis konten wajib dipilih',
            'jenis_konten.in'              => 'Jenis konten harus berupa event atau portofolio',
            'id_konten.required'           => 'ID konten wajib diisi',
            'id_konten.integer'            => 'ID konten harus berupa bilangan bulat',
            'id_konten.min'                => 'ID konten tidak valid',
            'id_alasan_pelaporan.required' => 'Alasan pelaporan wajib dipilih',
            'id_alasan_pelaporan.integer'  => 'Alasan pelaporan harus berupa bilangan bulat',
            'id_alasan_pelaporan.exists'   => 'Alasan pelaporan tidak valid atau tidak ditemukan',
            'keterangan.required'          => 'Keterangan pelaporan wajib diisi',
            'keterangan.string'            => 'Keterangan pelaporan harus berupa teks',
            'keterangan.max'               => 'Keterangan pelaporan maksimal 2000 karakter',
            'bukti.file'                   => 'Bukti pelaporan harus berupa berkas',
            'bukti.mimes'                  => 'Bukti pelaporan harus berformat JPG, JPEG, atau PNG',
            'bukti.max'                    => 'Ukuran bukti pelaporan maksimal 2 MB',
        ];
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
