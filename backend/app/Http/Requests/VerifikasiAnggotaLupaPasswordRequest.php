<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;

class VerifikasiAnggotaLupaPasswordRequest extends FormRequest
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
            'nama_ibu_kandung'      => ['required', 'string', 'max:100'],
            'nama_restoran_favorit' => ['required', 'string', 'max:100'],
        ];
    }

    public function messages(): array
    {
        return [
            'username.required'              => 'Username wajib diisi',
            'nim.required'                   => 'NIM wajib diisi',
            'nama_ibu_kandung.required'      => 'Nama ibu kandung wajib diisi',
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
