<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;

class VerifikasiOrganisasiLupaPasswordRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'username'              => ['required', 'string', 'max:100'],
            'nim'                   => ['required', 'string', 'max:50'],
            'tahun_berdiri'         => ['required', 'integer', 'digits:4', 'min:1900', 'max:' . date('Y')],
            'nama_restoran_favorit' => ['required', 'string', 'max:100'],
        ];
    }

    public function messages(): array
    {
        return [
            'username.required'              => 'Username wajib diisi',
            'nim.required'                   => 'NIM penanggung jawab wajib diisi',
            'tahun_berdiri.required'         => 'Tahun berdiri organisasi wajib diisi',
            'tahun_berdiri.integer'          => 'Tahun berdiri organisasi harus berupa angka',
            'tahun_berdiri.digits'           => 'Tahun berdiri organisasi harus terdiri dari 4 digit',
            'tahun_berdiri.min'              => 'Tahun berdiri organisasi minimal tahun 1900',
            'tahun_berdiri.max'              => 'Tahun berdiri organisasi tidak boleh melebihi tahun berjalan',
            'nama_restoran_favorit.required' => 'Nama restoran favorit wajib diisi',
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
