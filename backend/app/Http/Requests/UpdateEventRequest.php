<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;

class UpdateEventRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $merge = [];
        foreach (['start_time', 'end_time'] as $field) {
            if ($this->filled($field)) {
                $val = trim((string) $this->input($field));
                if (preg_match('/^(\d{2}:\d{2}):\d{2}$/', $val, $m)) {
                    $merge[$field] = $m[1];
                }
            }
        }
        if (! empty($merge)) {
            $this->merge($merge);
        }
    }

    public function rules(): array
    {

        return [
            'judul'               => ['sometimes', 'required', 'string', 'max:255'],
            'deskripsi'           => ['sometimes', 'required', 'string'],
            'tanggal_event'       => ['sometimes', 'required', 'date', 'after_or_equal:now'],
            'start_time'          => ['sometimes', 'nullable', 'date_format:H:i'],
            'end_time'            => ['sometimes', 'nullable', 'date_format:H:i', 'after_or_equal:start_time'],
            'location_name'       => ['sometimes', 'nullable', 'string', 'max:255'],
            'latitude'            => ['sometimes', 'nullable', 'numeric', 'between:-90,90'],
            'longitude'           => ['sometimes', 'nullable', 'numeric', 'between:-180,180'],
            'id_kategori'         => ['sometimes', 'nullable', 'required_without:tag', 'exists:kategori_event,id'],
            'tag'                 => ['sometimes', 'nullable', 'required_without:id_kategori', 'string', 'max:255'],
            'tautan_pendaftaran'  => ['sometimes', 'required', 'url', 'max:500'],
            'periode_mulai'       => ['sometimes', 'required', 'date'],
            'periode_selesai'     => ['sometimes', 'required', 'date', 'after_or_equal:periode_mulai', 'before_or_equal:tanggal_event'],
            'jangkauan_publikasi' => ['sometimes', 'required', 'in:internal,satu_universitas,multi_universitas'],

            // Poster: minimal 1, maksimal 3 file, JPG/JPEG, maks 2MB (2048 KB)
            'poster'              => ['sometimes', 'array', 'max:3'],
            'poster.*'            => ['required', 'file', 'mimes:jpg,jpeg', 'max:2048'],
            'poster_utama_index'  => ['nullable', 'integer', 'min:0', 'max:2'],

            // Poster lama yang akan dihapus (array of IDs)
            'hapus_poster_id'     => ['sometimes', 'array'],
            'hapus_poster_id.*'   => ['required', 'integer', 'exists:event_poster,id'],

            // ID poster lama yang dijadikan poster utama
            'poster_utama_id'     => ['sometimes', 'nullable', 'integer', 'exists:event_poster,id'],

            // Organisasi yang dilibatkan (opsional)
            'organisasi_terlibat'                   => ['nullable', 'array'],
            'organisasi_terlibat.*.id_organisasi'   => ['required', 'integer', 'exists:organisasi,id_organisasi'],
            'organisasi_terlibat.*.jenis'           => ['required', 'in:kolaborator,undangan'],
        ];
    }

    public function messages(): array
    {
        return [
            'judul.required'                    => 'Judul event wajib diisi',
            'judul.max'                         => 'Judul event maksimal 255 karakter',
            'deskripsi.required'                => 'Deskripsi event wajib diisi',
            'tanggal_event.after_or_equal'      => 'Tanggal dan jam event tidak boleh sebelum waktu saat ini',
            'tanggal_event.required'            => 'Tanggal event wajib diisi',
            'tanggal_event.date'                => 'Format tanggal event tidak valid',
            'start_time.date_format'            => 'Format jam mulai event harus HH:MM',
            'end_time.date_format'              => 'Format jam selesai event harus HH:MM',
            'end_time.after_or_equal'           => 'Jam selesai event harus sama dengan atau setelah jam mulai',
            'location_name.max'                 => 'Nama tempat event maksimal 255 karakter',
            'latitude.numeric'                  => 'Latitude harus berupa angka',
            'latitude.between'                  => 'Latitude harus berada di antara -90 dan 90',
            'longitude.numeric'                 => 'Longitude harus berupa angka',
            'longitude.between'                 => 'Longitude harus berada di antara -180 dan 180',
            'id_kategori.exists'                => 'Kategori event tidak valid',
            'tautan_pendaftaran.required'       => 'Tautan pendaftaran wajib diisi',
            'tautan_pendaftaran.url'            => 'Tautan pendaftaran harus berupa URL yang valid',
            'periode_mulai.required'            => 'Periode mulai pendaftaran wajib diisi',
            'periode_selesai.after_or_equal'    => 'Periode selesai pendaftaran harus sama dengan atau setelah periode mulai',
            'periode_selesai.before_or_equal'   => 'Periode selesai pendaftaran harus sebelum atau sama dengan waktu pelaksanaan event',
            'periode_selesai.required'          => 'Periode selesai pendaftaran wajib diisi',
            'jangkauan_publikasi.in'            => 'Jangkauan publikasi harus internal, satu_universitas, atau multi_universitas',

            'poster.array'                 => 'Poster harus berupa berkas',
            'poster.max'                   => 'Maksimal total poster adalah 3',
            'poster.*.file'                => 'Poster harus berupa file',
            'poster.*.mimes'               => 'Poster harus berformat JPG atau JPEG',
            'poster.*.max'                 => 'Ukuran poster maksimal 2 MB per file',

            'hapus_poster_id.array'        => 'Data poster yang dihapus harus berupa array',
            'hapus_poster_id.*.required'   => 'ID poster yang dihapus wajib diisi',
            'hapus_poster_id.*.integer'    => 'ID poster yang dihapus harus berupa angka',
            'hapus_poster_id.*.exists'     => 'Poster yang akan dihapus tidak ditemukan',

            'poster_utama_id.integer'      => 'ID poster utama harus berupa angka',
            'poster_utama_id.exists'       => 'Poster utama yang dipilih tidak ditemukan',

            'organisasi_terlibat.*.id_organisasi.required' => 'Organisasi yang dilibatkan wajib dipilih',
            'organisasi_terlibat.*.id_organisasi.exists'   => 'Organisasi yang dilibatkan tidak ditemukan',
            'organisasi_terlibat.*.jenis.required'         => 'Peran organisasi wajib ditentukan',
            'organisasi_terlibat.*.jenis.in'               => 'Peran organisasi harus kolaborator atau undangan',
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
