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
            'username'       => ['required', 'string', 'max:100'],
            'nim'            => ['required', 'string', 'max:50'],
            'nomor_whatsapp' => ['required', 'string', 'max:30'],
        ];
    }

    public function messages(): array
    {
        return [
            'username.required'       => 'Username wajib diisi',
            'nim.required'            => 'NIM penanggung jawab wajib diisi',
            'nomor_whatsapp.required' => 'Nomor WhatsApp penanggung jawab wajib diisi',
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