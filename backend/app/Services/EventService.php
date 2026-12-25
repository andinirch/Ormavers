<?php

namespace App\Services;

use App\Models\Ajakan;
use App\Models\Event;
use App\Models\LaporanKonten;
use App\Models\PembatasanFitur;
use App\Models\SanksiAkun;
use App\Models\EventPoster;
use App\Models\Keanggotaan;
use App\Models\Notifikasi;
use App\Models\Organisasi;
use App\Models\Pengguna;
use App\Models\Portofolio;
use Carbon\Carbon;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class EventService
{
    /**
     * Dapatkan organisasi aktif milik akun pengguna yang login.
     */
    public function getOrganisasiAktif(Pengguna $pengguna): ?Organisasi
    {
        $organisasi = Organisasi::where('id_akun_organisasi', $pengguna->id_pengguna)->first();

        if (! $organisasi || $organisasi->status_organisasi !== 'aktif') {
            return null;
        }

        return $organisasi;
    }

    /**
     * Cek apakah pengguna adalah Administrator atau Super Admin.
     */
    protected function isAdmin(Pengguna $pengguna): bool
    {
        return $pengguna->peran === 'administrator'
            || $pengguna->peran === 'super_admin'
            || $pengguna->hasRole('super_admin')
            || $pengguna->hasRole('administrator');
    }

    /**
     * ORMV-1-21: Buat Event Baru
     */
    /**
     * Tolak ajakan kolaborasi/undangan baru bila fitur kolaborasi_undangan sedang dibatasi.
     * Format error disamakan dengan AkunAktifMiddleware (HTTP 403).
     */
    protected function cekPembatasanKolaborasi(Organisasi $organisasi, mixed $organisasiTerlibat, ?int $idEvent = null): ?array
    {
        if (empty($organisasiTerlibat) || ! is_array($organisasiTerlibat)) {
            return null;
        }

        $adaAjakanBaru = false;
        foreach ($organisasiTerlibat as $item) {
            $idTujuan = (int) ($item['id_organisasi'] ?? 0);
            if ($idTujuan <= 0 || $idTujuan === (int) $organisasi->id_organisasi) {
                continue;
            }

            if ($idEvent !== null) {
                $sudahAda = Ajakan::where('id_event', $idEvent)
                    ->where('id_organisasi_tujuan', $idTujuan)
                    ->exists();
                if ($sudahAda) {
                    continue;
                }
            }

            $adaAjakanBaru = true;
            break;
        }

        if (! $adaAjakanBaru) {
            return null;
        }

        $pembatasan = PembatasanFitur::cariPembatasanAktif(
            (int) $organisasi->id_organisasi,
            SanksiAkun::FITUR_KOLABORASI_UNDANGAN
        );

        if (! $pembatasan) {
            return null;
        }

        $label = SanksiAkun::labelFitur(SanksiAkun::FITUR_KOLABORASI_UNDANGAN);
        $sampai = $pembatasan->berlaku_sampai?->format('d-m-Y H:i');

        return [
            'error'  => $sampai
                ? "Fitur dibatasi: {$label} hingga {$sampai}"
                : "Fitur dibatasi: {$label}",
            'status' => 403,
            'data'   => [
                'fitur'          => $pembatasan->fitur,
                'label_fitur'    => $label,
                'jangka_waktu'   => $pembatasan->jangka_waktu,
                'berlaku_sampai' => $pembatasan->berlaku_sampai?->toISOString(),
            ],
        ];
    }

    public function buatEvent(Pengguna $pengguna, array $data, array $posters = []): array
    {
        $organisasi = $this->getOrganisasiAktif($pengguna);
        if (! $organisasi) {
            return [
                'error'  => 'Akun organisasi belum aktif atau tidak ditemukan',
                'status' => 403,
            ];
        }

        if (empty($posters)) {
            return [
                'error'  => 'Minimal unggah 1 poster event',
                'status' => 422,
            ];
        }

        if (count($posters) > 3) {
            return [
                'error'  => 'Maksimal 3 poster yang dapat diunggah',
                'status' => 422,
            ];
        }

        $blokirKolab = $this->cekPembatasanKolaborasi($organisasi, $data['organisasi_terlibat'] ?? []);
        if ($blokirKolab !== null) {
            return $blokirKolab;
        }

        return DB::transaction(function () use ($organisasi, $data, $posters) {
            $event = Event::create([
                'id_organisasi'       => $organisasi->id_organisasi,
                'id_kategori'         => $data['id_kategori'] ?? null,
                'judul'               => $data['judul'],
                'deskripsi'           => $data['deskripsi'],
                'tanggal_event'       => $data['tanggal_event'],
                'start_time'          => $data['start_time'] ?? null,
                'end_time'            => $data['end_time'] ?? null,
                'location_name'       => $data['location_name'] ?? null,
                'latitude'            => isset($data['latitude']) && $data['latitude'] !== '' ? (float) $data['latitude'] : null,
                'longitude'           => isset($data['longitude']) && $data['longitude'] !== '' ? (float) $data['longitude'] : null,
                'tag'                 => $data['tag'] ?? null,
                'tautan_pendaftaran'  => $data['tautan_pendaftaran'],
                'periode_mulai'       => $data['periode_mulai'],
                'periode_selesai'     => $data['periode_selesai'],
                'jangkauan_publikasi' => $data['jangkauan_publikasi'],
                'token_sharelink'     => Str::random(32),
            ]);

            // Simpan poster-poster
            $utamaIndex = isset($data['poster_utama_index']) ? (int) $data['poster_utama_index'] : 0;
            if ($utamaIndex < 0 || $utamaIndex >= count($posters)) {
                $utamaIndex = 0;
            }

            foreach ($posters as $idx => $file) {
                if ($file instanceof UploadedFile) {
                    $path = $file->store('event/poster', 'public');
                    $url = asset('storage/' . $path);

                    EventPoster::create([
                        'id_event'       => $event->id,
                        'nama_file_asli' => $file->getClientOriginalName(),
                        'path_file'      => $url,
                        'ukuran_file'    => $file->getSize(),
                        'is_utama'       => ($idx === $utamaIndex),
                    ]);
                }
            }

            // Keterlibatan Organisasi Lain (Ajakan)
            if (! empty($data['organisasi_terlibat']) && is_array($data['organisasi_terlibat'])) {
                foreach ($data['organisasi_terlibat'] as $item) {
                    $idTujuan = (int) $item['id_organisasi'];
                    $jenis = $item['jenis'];

                    // Jangan ajak diri sendiri
                    if ($idTujuan === $organisasi->id_organisasi) {
                        continue;
                    }

                    $ajakan = Ajakan::firstOrCreate(
                        [
                            'id_event'             => $event->id,
                            'id_organisasi_tujuan' => $idTujuan,
                            'jenis'                => $jenis,
                        ],
                        [
                            'id_organisasi_pengirim' => $organisasi->id_organisasi,
                            'status'                 => 'menunggu',
                        ]
                    );

                    // Buat Notifikasi untuk organisasi tujuan
                    $labelPeran = $jenis === 'kolaborator' ? 'kolaborator' : 'undangan';
                    Notifikasi::create([
                        'id_organisasi' => $idTujuan,
                        'jenis'         => $jenis === 'kolaborator' ? 'ajakan' : 'undangan',
                        'id_event'      => $event->id,
                        'id_ajakan'     => $ajakan->id,
                        'pesan'         => "Organisasi {$organisasi->nama_organisasi} mengajak Anda sebagai {$labelPeran} dalam event: {$event->judul}",
                        'sudah_baca'    => false,
                    ]);
                }
            }

            $event->load(['kategori', 'posters', 'ajakan.tujuan']);

            return [
                'data' => $event,
            ];
        });
    }

    /**
     * ORMV-1-24: Edit Event
     */
    public function editEvent(Pengguna $pengguna, int $idEvent, array $data, ?array $posters = null): array
    {
        $organisasi = $this->getOrganisasiAktif($pengguna);
        if (! $organisasi) {
            return [
                'error'  => 'Akun organisasi belum aktif atau tidak ditemukan',
                'status' => 403,
            ];
        }

        $event = Event::with('posters')->find($idEvent);
        if (! $event) {
            return [
                'error'  => 'Event tidak ditemukan',
                'status' => 404,
            ];
        }

        // Hanya pembuat yang berhak mengedit
        if ($event->id_organisasi !== $organisasi->id_organisasi) {
            return [
                'error'  => 'Anda tidak memiliki hak untuk mengedit event ini',
                'status' => 403,
            ];
        }

        // ORMV-1-38: Konten disuspend terkunci dari perubahan oleh pemilik
        if ($event->isTerkunciModerasi()) {
            return [
                'error'  => $event->isDisembunyikan()
                    ? 'Event telah disembunyikan karena pelanggaran dan tidak dapat diubah'
                    : 'Event sedang disuspend dan tidak dapat diubah',
                'status' => 403,
            ];
        }

        // ORMV-1-24: Event yang sudah dimulai atau selesai tidak dapat diubah
        if ($event->isSudahDimulai()) {
            return [
                'error'  => 'Event yang sudah dimulai atau selesai tidak dapat diubah',
                'status' => 422,
            ];
        }

        // ORMV-1-24 Alternatif Flow #3: Waktu pelaksanaan baru tidak boleh sebelum waktu saat ini
        if (array_key_exists('tanggal_event', $data) || array_key_exists('start_time', $data)) {
            $tanggalBaru = array_key_exists('tanggal_event', $data) ? $data['tanggal_event'] : $event->tanggal_event;
            $startBaru = array_key_exists('start_time', $data) ? $data['start_time'] : $event->start_time;
            $waktuMulaiBaru = Event::waktuMulaiEvent($tanggalBaru, $startBaru);

            if ($waktuMulaiBaru && $waktuMulaiBaru->lt(now())) {
                return [
                    'error'  => 'Tanggal dan jam pelaksanaan tidak boleh sebelum waktu saat ini',
                    'status' => 422,
                ];
            }
        }

        $blokirKolab = $this->cekPembatasanKolaborasi($organisasi, $data['organisasi_terlibat'] ?? [], (int) $event->id);
        if ($blokirKolab !== null) {
            return $blokirKolab;
        }

        return DB::transaction(function () use ($organisasi, $event, $data, $posters) {
            // Update data event dasar
            if (! empty($data['tag'] ?? null)) {
                $data['id_kategori'] = null;
            } elseif (! empty($data['id_kategori'] ?? null)) {
                $data['tag'] = null;
            }

            $updateFields = [];
            foreach ([
                'judul', 'deskripsi', 'tanggal_event', 'start_time', 'end_time',
                'location_name', 'latitude', 'longitude', 'id_kategori',
                'tag', 'tautan_pendaftaran', 'periode_mulai',
                'periode_selesai', 'jangkauan_publikasi',
            ] as $field) {
                if (array_key_exists($field, $data)) {
                    $updateFields[$field] = $data[$field];
                }
            }

            if (! empty($updateFields)) {
                $event->update($updateFields);
            }

            // Hapus poster yang ditandai untuk dihapus
            if (! empty($data['hapus_poster_id']) && is_array($data['hapus_poster_id'])) {
                $posterHapus = EventPoster::where('id_event', $event->id)
                    ->whereIn('id', $data['hapus_poster_id'])
                    ->get();

                foreach ($posterHapus as $ph) {
                    $this->deletePosterFile($ph->path_file);
                    $ph->delete();
                }
            }

            // Tambah poster baru bila ada
            if (! empty($posters)) {
                $jumlahPosterSaatIni = EventPoster::where('id_event', $event->id)->count();
                $sisaSlot = 3 - $jumlahPosterSaatIni;

                if (count($posters) > $sisaSlot) {
                    throw new \Exception("Maksimal total poster adalah 3. Anda hanya dapat menambah {$sisaSlot} poster lagi.");
                }

                foreach ($posters as $file) {
                    if ($file instanceof UploadedFile) {
                        $path = $file->store('event/poster', 'public');
                        $url = asset('storage/' . $path);

                        EventPoster::create([
                            'id_event'       => $event->id,
                            'nama_file_asli' => $file->getClientOriginalName(),
                            'path_file'      => $url,
                            'ukuran_file'    => $file->getSize(),
                            'is_utama'       => false,
                        ]);
                    }
                }
            }

            // Atur poster utama jika diberikan ID
            if (! empty($data['poster_utama_id'])) {
                EventPoster::where('id_event', $event->id)->update(['is_utama' => false]);
                EventPoster::where('id_event', $event->id)
                    ->where('id', $data['poster_utama_id'])
                    ->update(['is_utama' => true]);
            } else {
                // Pastikan minimal ada 1 poster utama jika poster masih ada
                $adaUtama = EventPoster::where('id_event', $event->id)->where('is_utama', true)->exists();
                if (! $adaUtama) {
                    $posterPertama = EventPoster::where('id_event', $event->id)->first();
                    if ($posterPertama) {
                        $posterPertama->update(['is_utama' => true]);
                    }
                }
            }

            // Keterlibatan Organisasi Tambahan (Ajakan Baru)
            if (! empty($data['organisasi_terlibat']) && is_array($data['organisasi_terlibat'])) {
                foreach ($data['organisasi_terlibat'] as $item) {
                    $idTujuan = (int) $item['id_organisasi'];
                    $jenis = $item['jenis'];

                    if ($idTujuan === $organisasi->id_organisasi) {
                        continue;
                    }

                    $ajakanEksis = Ajakan::where('id_event', $event->id)
                        ->where('id_organisasi_tujuan', $idTujuan)
                        ->first();

                    if (! $ajakanEksis) {
                        $ajakan = Ajakan::create([
                            'id_event'               => $event->id,
                            'id_organisasi_pengirim' => $organisasi->id_organisasi,
                            'id_organisasi_tujuan'   => $idTujuan,
                            'jenis'                  => $jenis,
                            'status'                 => 'menunggu',
                        ]);

                        $labelPeran = $jenis === 'kolaborator' ? 'kolaborator' : 'undangan';
                        Notifikasi::create([
                            'id_organisasi' => $idTujuan,
                            'jenis'         => $jenis === 'kolaborator' ? 'ajakan' : 'undangan',
                            'id_event'      => $event->id,
                            'id_ajakan'     => $ajakan->id,
                            'pesan'         => "Organisasi {$organisasi->nama_organisasi} mengajak Anda sebagai {$labelPeran} dalam event: {$event->judul}",
                            'sudah_baca'    => false,
                        ]);
                    }
                }
            }

            // Kirim notifikasi perubahan ke organisasi pembuat event
            Notifikasi::create([
                'id_organisasi' => $organisasi->id_organisasi,
                'jenis'         => 'perubahan_event',
                'id_event'      => $event->id,
                'id_ajakan'     => null,
                'pesan'         => "Anda telah memperbarui event \"{$event->judul}\".",
                'sudah_baca'    => false,
            ]);

            // Kirim notifikasi perubahan ke seluruh kolaborator dan undangan yang telah menerima (selain pembuat)
            $ajakanDiterima = Ajakan::where('id_event', $event->id)
                ->where('status', 'diterima')
                ->where('id_organisasi_tujuan', '!=', $organisasi->id_organisasi)
                ->get();

            foreach ($ajakanDiterima as $ajakan) {
                Notifikasi::create([
                    'id_organisasi' => $ajakan->id_organisasi_tujuan,
                    'jenis'         => 'perubahan_event',
                    'id_event'      => $event->id,
                    'id_ajakan'     => $ajakan->id,
                    'pesan'         => "Event \"{$event->judul}\" telah diperbarui oleh {$organisasi->nama_organisasi}.",
                    'sudah_baca'    => false,
                ]);
            }

            $event->load(['kategori', 'posters', 'ajakan.tujuan']);

            return [
                'data' => $event,
            ];
        });
    }

    /**
     * ORMV-1-25: Hapus Event
     */
    public function hapusEvent(Pengguna $pengguna, int $idEvent): array
    {
        $organisasi = $this->getOrganisasiAktif($pengguna);
        if (! $organisasi) {
            return [
                'error'  => 'Akun organisasi belum aktif atau tidak ditemukan',
                'status' => 403,
            ];
        }

        $event = Event::with('posters')->find($idEvent);
        if (! $event) {
            return [
                'error'  => 'Event tidak ditemukan',
                'status' => 404,
            ];
        }

        // Hanya pembuat yang berhak menghapus
        if ($event->id_organisasi !== $organisasi->id_organisasi) {
            return [
                'error'  => 'Anda tidak memiliki hak untuk menghapus event ini',
                'status' => 403,
            ];
        }

        // ORMV-1-38: Konten disuspend terkunci dari penghapusan oleh pemilik
        if ($event->isTerkunciModerasi()) {
            return [
                'error'  => $event->isDisembunyikan()
                    ? 'Event telah disembunyikan karena pelanggaran dan tidak dapat dihapus'
                    : 'Event sedang disuspend dan tidak dapat dihapus',
                'status' => 403,
            ];
        }

        return DB::transaction(function () use ($organisasi, $event) {
            $judulEvent = $event->judul;

            // 1. Ambil kolaborator & undangan yang sudah menerima untuk dikirimi notifikasi penghapusan
            $ajakanDiterima = Ajakan::where('id_event', $event->id)
                ->where('status', 'diterima')
                ->get();

            $penerimaOrgIds = $ajakanDiterima->pluck('id_organisasi_tujuan')
                ->filter()
                ->unique()
                ->values();

            foreach ($penerimaOrgIds as $idOrgTujuan) {
                Notifikasi::create([
                    'id_organisasi' => $idOrgTujuan,
                    'jenis'         => 'penghapusan_event',
                    'id_event'      => null, // event akan terhapus
                    'id_ajakan'     => null,
                    'pesan'         => "Event \"{$judulEvent}\" telah dihapus oleh pembuat ({$organisasi->nama_organisasi}).",
                    'sudah_baca'    => false,
                ]);
            }

            // 2. Batalkan ajakan yang berstatus 'menunggu'
            Ajakan::where('id_event', $event->id)
                ->where('status', 'menunggu')
                ->delete();

            // 3. Hapus file fisik poster di storage
            foreach ($event->posters as $poster) {
                $this->deletePosterFile($poster->path_file);
            }

            // 4. Tandai laporan terbuka (menunggu/disuspend) pada event ini sebagai ditindak sebelum FK di-SET NULL
            LaporanKonten::where('jenis_konten', LaporanKonten::JENIS_EVENT)
                ->where('id_event', $event->id)
                ->whereIn('status_laporan', [LaporanKonten::STATUS_MENUNGGU, LaporanKonten::STATUS_DISUSPEND])
                ->update([
                    'id_event'       => null,
                    'status_laporan' => LaporanKonten::STATUS_DITINDAK,
                ]);

            // 5. Hapus event (relasi poster & ajakan sisa terhapus via database cascade)
            $event->delete();

            return [
                'data' => [
                    'pesan' => "Event '{$judulEvent}' berhasil dihapus",
                ],
            ];
        });
    }

    /**
     * ORMV-1-26: Lihat Event Saya
     * Query UNION: Event yang dibuat sendiri + Event sebagai kolaborator aktif ('status = diterima')
     */
    public function getEventSaya(Pengguna $pengguna): array
    {
        $organisasi = $this->getOrganisasiAktif($pengguna);
        if (! $organisasi) {
            return [
                'error'  => 'Akun organisasi belum aktif atau tidak ditemukan',
                'status' => 403,
            ];
        }

        $idOrganisasi = $organisasi->id_organisasi;

        // Query 1: Event yang dibuat oleh organisasi ini (peran = 'pembuat')
        $queryDibuat = DB::table('event as e')
            ->select([
                'e.id',
                'e.judul',
                'e.deskripsi',
                'e.tanggal_event',
                'e.start_time',
                'e.end_time',
                'e.location_name',
                'e.latitude',
                'e.longitude',
                'e.id_kategori',
                'e.tag',
                'e.tautan_pendaftaran',
                'e.periode_mulai',
                'e.periode_selesai',
                'e.jangkauan_publikasi',
                'e.token_sharelink',
                'e.status_moderasi',
                'e.dibuat_pada',
                DB::raw("'pembuat' as peran_organisasi"),
            ])
            ->where('e.id_organisasi', $idOrganisasi);

        // Query 2: Event yang diikuti sebagai kolaborator aktif (peran = 'kolaborator')
        $queryKolaborator = DB::table('event as e')
            ->join('ajakan as a', 'e.id', '=', 'a.id_event')
            ->select([
                'e.id',
                'e.judul',
                'e.deskripsi',
                'e.tanggal_event',
                'e.start_time',
                'e.end_time',
                'e.location_name',
                'e.latitude',
                'e.longitude',
                'e.id_kategori',
                'e.tag',
                'e.tautan_pendaftaran',
                'e.periode_mulai',
                'e.periode_selesai',
                'e.jangkauan_publikasi',
                'e.token_sharelink',
                'e.status_moderasi',
                'e.dibuat_pada',
                DB::raw("'kolaborator' as peran_organisasi"),
            ])
            ->where('a.id_organisasi_tujuan', $idOrganisasi)
            ->where('a.jenis', 'kolaborator')
            ->where('a.status', 'diterima');

        // UNION keduanya dan urutkan tanggal event DESC
        $rawEvents = $queryDibuat
            ->union($queryKolaborator)
            ->orderBy('tanggal_event', 'desc')
            ->get();

        if ($rawEvents->isEmpty()) {
            return [
                'data' => [],
            ];
        }

        // Ambil ID semua event untuk preload poster utama dan kategori secara efisien
        $eventIds = $rawEvents->pluck('id')->all();
        $posters = EventPoster::whereIn('id_event', $eventIds)
            ->where('is_utama', true)
            ->get()
            ->keyBy('id_event');

        // Preload poster cadangan jika ada event yang belum punya poster utama
        $fallbackPosters = EventPoster::whereIn('id_event', $eventIds)
            ->get()
            ->groupBy('id_event');

        $kategoriList = DB::table('kategori_event')->get()->keyBy('id');

        $now = now();
        $formatted = $rawEvents->map(function ($ev) use ($posters, $fallbackPosters, $kategoriList, $now) {
            $statusPendaftaran = Event::resolveStatusPendaftaran(
                $ev->tanggal_event,
                $ev->start_time,
                $ev->end_time,
                $ev->periode_mulai,
                $ev->periode_selesai,
                $now,
            );

            $sudahDimulai = Event::sudahDimulai(
                $ev->tanggal_event,
                $ev->start_time,
                $ev->end_time,
                $now,
            );

            $isTerkunciModerasi = in_array($ev->status_moderasi ?? 'aktif', ['disuspend', 'disembunyikan'], true);
            $bisaDiedit = ($ev->peran_organisasi === 'pembuat') && ! $sudahDimulai && ! $isTerkunciModerasi;

            $posterUtama = $posters->get($ev->id);
            if (! $posterUtama && isset($fallbackPosters[$ev->id])) {
                $posterUtama = $fallbackPosters[$ev->id]->first();
            }

            $kategori = $ev->id_kategori ? ($kategoriList->get($ev->id_kategori)?->nama_kategori ?? null) : null;

            return [
                'id'                  => (int) $ev->id,
                'judul'               => $ev->judul,
                'deskripsi'           => $ev->deskripsi,
                'tanggal_event'       => $ev->tanggal_event,
                'start_time'          => $ev->start_time,
                'end_time'            => $ev->end_time,
                'location_name'       => $ev->location_name,
                'latitude'            => $ev->latitude !== null ? (float) $ev->latitude : null,
                'longitude'           => $ev->longitude !== null ? (float) $ev->longitude : null,
                'id_kategori'         => $ev->id_kategori,
                'nama_kategori'       => $kategori,
                'tag'                 => $ev->tag,
                'tautan_pendaftaran'  => $ev->tautan_pendaftaran,
                'periode_mulai'       => $ev->periode_mulai ? Carbon::parse($ev->periode_mulai)->format('Y-m-d H:i:s') : null,
                'periode_selesai'     => $ev->periode_selesai ? Carbon::parse($ev->periode_selesai)->format('Y-m-d H:i:s') : null,
                'status_pendaftaran'  => $statusPendaftaran,
                'jangkauan_publikasi' => $ev->jangkauan_publikasi,
                'token_sharelink'     => $ev->token_sharelink,
                'status_moderasi'     => $ev->status_moderasi ?? 'aktif',
                'peran_organisasi'    => $ev->peran_organisasi,
                'sudah_dimulai'       => $sudahDimulai,
                'bisa_diedit'         => $bisaDiedit,
                'poster_utama'        => $posterUtama ? [
                    'id'             => $posterUtama->id,
                    'nama_file_asli' => $posterUtama->nama_file_asli,
                    'path_file'      => $posterUtama->path_file,
                ] : null,
                'dibuat_pada'         => $ev->dibuat_pada,
            ];
        });

        return [
            'data' => $formatted,
        ];
    }

    /**
     * Ambil rincian lengkap satu event (untuk edit formulir atau detail).
     */
    public function getDetail(Pengguna $pengguna, int $idEvent): array
    {
        $organisasi = $this->getOrganisasiAktif($pengguna);
        if (! $organisasi) {
            return [
                'error'  => 'Akun organisasi belum aktif atau tidak ditemukan',
                'status' => 403,
            ];
        }

        $event = Event::with([
            'organisasi:id_organisasi,nama_organisasi,logo',
            'kategori:id,nama_kategori',
            'posters',
            'ajakan.tujuan:id_organisasi,nama_organisasi,logo',
        ])->find($idEvent);

        if (! $event) {
            return [
                'error'  => 'Event tidak ditemukan',
                'status' => 404,
            ];
        }

        // Tentukan peran organisasi pengguna terhadap event ini
        $peran = null;
        if ($event->id_organisasi === $organisasi->id_organisasi) {
            $peran = 'pembuat';
        } else {
            $ajakan = Ajakan::where('id_event', $event->id)
                ->where('id_organisasi_tujuan', $organisasi->id_organisasi)
                ->first();
            if ($ajakan && $ajakan->status === 'diterima') {
                $peran = $ajakan->jenis;
            }
        }

        $rawTanggal = $event->getRawOriginal('tanggal_event');

        $data = $event->toArray();
        $data['tanggal_event']   = $rawTanggal ? Carbon::parse($rawTanggal)->format('Y-m-d') : null;
        $data['waktu_event']     = $rawTanggal ? Carbon::parse($rawTanggal)->format('Y-m-d H:i:s') : null;
        $data['periode_mulai']   = $event->periode_mulai ? Carbon::parse($event->periode_mulai)->format('Y-m-d H:i:s') : null;
        $data['periode_selesai'] = $event->periode_selesai ? Carbon::parse($event->periode_selesai)->format('Y-m-d H:i:s') : null;
        $sudahDimulai = $event->isSudahDimulai();
        $data['peran_organisasi'] = $peran;
        $data['sudah_dimulai'] = $sudahDimulai;
        $data['bisa_diedit'] = ($peran === 'pembuat') && ! $sudahDimulai && ! $event->isTerkunciModerasi();

        return [
            'data' => $data,
        ];
    }

    /**
     * Helper untuk menghapus berkas poster dari disk public.
     */
    protected function deletePosterFile(string $url): void
    {
        $parsedPath = parse_url($url, PHP_URL_PATH);
        $relativeStoragePath = preg_replace('#^/storage/#', '', $parsedPath ?? $url);

        if ($relativeStoragePath && Storage::disk('public')->exists($relativeStoragePath)) {
            Storage::disk('public')->delete($relativeStoragePath);
        }
    }

    /**
     * Cek hak akses pengguna terhadap event berdasarkan jangkauan publikasi, status moderasi, & relasi.
     */
    public function cekAksesPengguna(Pengguna $pengguna, Event $event): bool
    {
        // 1. Super Admin dan Administrator memiliki hak akses penuh ke seluruh event
        if ($this->isAdmin($pengguna)) {
            return true;
        }

        // ORMV-1-38: Konten disuspend tidak ditampilkan kepada pengguna lain
        if ($event->isTerkunciModerasi()) {
            return false;
        }

        // 2. Multi Universitas: dapat diakses seluruh pengguna terverifikasi aktif
        if ($event->jangkauan_publikasi === 'multi_universitas') {
            return true;
        }

        // Ambil universitas dan ID organisasi milik pengguna
        $idUnivPengguna = null;
        $idOrgPengguna = null;

        if ($pengguna->peran === 'anggota') {
            $pengguna->loadMissing('profilAnggota');
            $idUnivPengguna = $pengguna->profilAnggota?->id_universitas;
        } elseif ($pengguna->peran === 'akun_organisasi') {
            $pengguna->loadMissing('organisasi');
            $idUnivPengguna = $pengguna->organisasi?->id_universitas;
            $idOrgPengguna = $pengguna->organisasi?->id_organisasi;
        }

        // Ambil data organisasi pembuat event dan kolaborator/undangan yang diterima
        $event->loadMissing(['organisasi.universitas', 'ajakan.organisasiTujuan']);
        $hostOrg = $event->organisasi;
        $hostUnivId = $hostOrg?->id_universitas;

        $ajakanDiterima = $event->ajakan->where('status', 'diterima');
        $kolaboratorOrgIds = $ajakanDiterima->pluck('id_organisasi_tujuan')->all();
        $allowedOrgIds = array_unique(array_merge([$event->id_organisasi], $kolaboratorOrgIds));

        // 3. Satu Universitas:
        if ($event->jangkauan_publikasi === 'satu_universitas') {
            // Jika universitas pengguna cocok dengan universitas penyelenggara
            if ($idUnivPengguna && $idUnivPengguna === $hostUnivId) {
                return true;
            }

            // Jika ada kolaborator yang diterima dari universitas pengguna
            if ($idUnivPengguna && ! empty($kolaboratorOrgIds)) {
                $adaUnivKolaborator = Organisasi::whereIn('id_organisasi', $kolaboratorOrgIds)
                    ->where('id_universitas', $idUnivPengguna)
                    ->exists();
                if ($adaUnivKolaborator) {
                    return true;
                }
            }

            // Jika organisasi pengguna adalah pembuat atau kolaborator diterima
            if ($idOrgPengguna && in_array($idOrgPengguna, $allowedOrgIds, true)) {
                return true;
            }

            // Jika pengguna adalah anggota dari organisasi pembuat atau kolaborator diterima
            if ($pengguna->peran === 'anggota') {
                $isAnggota = Keanggotaan::where('id_pengguna', $pengguna->id_pengguna)
                    ->whereIn('status_keanggotaan', ['disetujui', 'diterima'])
                    ->whereIn('id_organisasi', $allowedOrgIds)
                    ->exists();
                if ($isAnggota) {
                    return true;
                }
            }

            return false;
        }

        // 4. Internal:
        if ($event->jangkauan_publikasi === 'internal') {
            // Jika pengguna adalah akun organisasi pembuat atau kolaborator yang diterima
            if ($idOrgPengguna && in_array($idOrgPengguna, $allowedOrgIds, true)) {
                return true;
            }

            // Jika pengguna adalah anggota terverifikasi dari organisasi pembuat atau kolaborator diterima
            if ($pengguna->peran === 'anggota') {
                return Keanggotaan::where('id_pengguna', $pengguna->id_pengguna)
                    ->whereIn('status_keanggotaan', ['disetujui', 'diterima'])
                    ->whereIn('id_organisasi', $allowedOrgIds)
                    ->exists();
            }

            return false;
        }

        return false;
    }

    /**
     * ORMV-1-30 & ORMV-1-31: Jelajah Event, Cari & Filter
     */
    public function getJelajahEvent(Pengguna $pengguna, array $filters = []): array
    {
        $query = Event::with([
            'organisasi:id_organisasi,nama_organisasi,logo,id_universitas',
            'organisasi.universitas:id_universitas,nama_universitas',
            'kategori:id,nama_kategori',
            'posters',
            'posterUtama',
            'ajakan.organisasiTujuan:id_organisasi,nama_organisasi,logo,id_universitas',
        ]);

        // ORMV-1-38: Sembunyikan event disuspend untuk non-admin
        if (! $this->isAdmin($pengguna)) {
            $query->tidakDisuspend();
        }

        if (! empty($filters['q'])) {
            $keyword = trim($filters['q']);
            $query->where(function ($q) use ($keyword) {
                $q->where('judul', 'like', "%{$keyword}%")
                    ->orWhere('deskripsi', 'like', "%{$keyword}%")
                    ->orWhere('tag', 'like', "%{$keyword}%");
            });
        }

        $kategoriLainnyaId = DB::table('kategori_event')
            ->whereRaw('LOWER(nama_kategori) = ?', ['lainnya'])
            ->value('id');

        $applyKategoriLainnya = function ($q) use ($kategoriLainnyaId) {
            $q->where(function ($sub) use ($kategoriLainnyaId) {
                if ($kategoriLainnyaId !== null) {
                    $sub->where('id_kategori', $kategoriLainnyaId)
                        ->orWhere(function ($custom) {
                            $custom->whereNull('id_kategori')
                                ->whereNotNull('tag')
                                ->where('tag', '!=', '');
                        });
                } else {
                    $sub->whereNull('id_kategori')
                        ->whereNotNull('tag')
                        ->where('tag', '!=', '');
                }
            });
        };

        if (! empty($filters['id_kategori'])) {
            $idKategori = (int) $filters['id_kategori'];
            if ($kategoriLainnyaId !== null && $idKategori === $kategoriLainnyaId) {
                $applyKategoriLainnya($query);
            } else {
                $query->where('id_kategori', $idKategori);
            }
        } elseif (! empty($filters['kategori'])) {
            $kat = $filters['kategori'];
            if (is_string($kat) && strtolower(trim($kat)) === 'lainnya') {
                $applyKategoriLainnya($query);
            } elseif (is_numeric($kat) && $kategoriLainnyaId !== null && (int) $kat === $kategoriLainnyaId) {
                $applyKategoriLainnya($query);
            } else {
                $query->where(function ($q) use ($kat) {
                    if (is_numeric($kat)) {
                        $q->where('id_kategori', (int) $kat);
                    } else {
                        $q->whereHas('kategori', function ($kq) use ($kat) {
                            $kq->where('nama_kategori', 'like', "%{$kat}%");
                        });
                    }
                });
            }
        }

        if (! empty($filters['tanggal_mulai'])) {
            $query->whereDate('tanggal_event', '>=', $filters['tanggal_mulai']);
        }

        if (! empty($filters['tanggal_selesai'])) {
            $query->whereDate('tanggal_event', '<=', $filters['tanggal_selesai']);
        }

        $events = $query->latest()->paginate(12);

        // Ambil item koleksi dari paginasi untuk difilter
        $accessibleEvents = collect($events->items())->filter(function ($ev) use ($pengguna) {
            /** @var Event $ev */
            return $this->cekAksesPengguna($pengguna, $ev);
        })->values();

        $isFiltered = ! empty($filters['q']) || ! empty($filters['kategori']) || ! empty($filters['id_kategori'])
            || ! empty($filters['tanggal_mulai']) || ! empty($filters['tanggal_selesai']);

        if ($accessibleEvents->isEmpty()) {
            return [
                'message' => $isFiltered ? 'Event tidak ditemukan' : 'Belum ada event',
                'data'    => [],
            ];
        }

        $data = $accessibleEvents->map(function ($ev) {
            $posterUtama = $ev->posterUtama ?? $ev->posters->firstWhere('is_utama', true) ?? $ev->posters->first();

            $kolaboratorDiterima = $ev->ajakan
                ->where('status', 'diterima')
                ->where('jenis', 'kolaborator')
                ->map(function ($aj) {
                    return [
                        'id_organisasi'   => $aj->id_organisasi_tujuan,
                        'nama_organisasi' => $aj->organisasiTujuan?->nama_organisasi,
                        'logo'            => $aj->organisasiTujuan?->logo,
                    ];
                })->values();

            return [
                'id'                  => (int) $ev->id,
                'judul'               => $ev->judul,
                'deskripsi'           => $ev->deskripsi,
                'tanggal_event'       => $ev->tanggal_event ? Carbon::parse($ev->tanggal_event)->format('Y-m-d') : null,
                'start_time'          => $ev->start_time,
                'end_time'            => $ev->end_time,
                'id_kategori'         => $ev->id_kategori,
                'kategori'            => $ev->kategori?->nama_kategori,
                'nama_kategori'       => $ev->kategori?->nama_kategori,
                'status_pendaftaran'  => $ev->status_pendaftaran,
                'periode_mulai'       => $ev->periode_mulai ? Carbon::parse($ev->periode_mulai)->format('Y-m-d H:i:s') : null,
                'periode_selesai'     => $ev->periode_selesai ? Carbon::parse($ev->periode_selesai)->format('Y-m-d H:i:s') : null,
                'jangkauan_publikasi' => $ev->jangkauan_publikasi,
                'tautan_pendaftaran'  => $ev->tautan_pendaftaran,
                'token_sharelink'     => $ev->token_sharelink,
                'status_moderasi'     => $ev->status_moderasi ?? 'aktif',
                'organisasi'          => [
                    'id_organisasi'   => $ev->organisasi?->id_organisasi,
                    'nama_organisasi' => $ev->organisasi?->nama_organisasi,
                    'logo'            => $ev->organisasi?->logo,
                ],
                'poster_utama'        => $posterUtama ? [
                    'id'             => $posterUtama->id,
                    'nama_file_asli' => $posterUtama->nama_file_asli,
                    'path_file'      => $posterUtama->path_file,
                    'url'            => $posterUtama->url,
                ] : null,
                'kolaborator'         => $kolaboratorDiterima,
            ];
        });

        return [
            'message' => 'Daftar event berhasil diambil',
            'data'    => $data,
            'meta'    => [
                'current_page' => $events->currentPage(),
                'last_page'    => $events->lastPage(),
                'per_page'     => $events->perPage(),
                'total'        => $events->total(),
            ],
        ];
    }

    /**
     * ORMV-1-32: Lihat Detail Event Lengkap Publik
     */
    public function getDetailTerlihat(Pengguna $pengguna, int $idEvent, bool $enforceAkses = true): array
    {
        $event = Event::with([
            'organisasi:id_organisasi,nama_organisasi,logo,id_universitas',
            'organisasi.universitas:id_universitas,nama_universitas',
            'kategori:id,nama_kategori',
            'posters',
            'posterUtama',
            'ajakan.organisasiTujuan:id_organisasi,nama_organisasi,logo,id_universitas',
        ])->find($idEvent);

        if (! $event) {
            return [
                'error'  => 'Event tidak ditemukan',
                'status' => 404,
            ];
        }

        // ORMV-1-38: Konten disuspend tidak ditampilkan kepada pengguna lain (kecuali admin)
        if ($event->isTerkunciModerasi() && ! $this->isAdmin($pengguna)) {
            return [
                'error'  => 'Event tidak ditemukan',
                'status' => 404,
            ];
        }

        if ($enforceAkses && ! $this->cekAksesPengguna($pengguna, $event)) {
            return [
                'error'  => 'Event tidak dapat diakses',
                'status' => 403,
            ];
        }

        $posterUtama = $event->posterUtama ?? $event->posters->firstWhere('is_utama', true) ?? $event->posters->first();

        $kolaboratorDiterima = $event->ajakan
            ->where('status', 'diterima')
            ->where('jenis', 'kolaborator')
            ->map(function ($aj) {
                return [
                    'id_organisasi'   => $aj->id_organisasi_tujuan,
                    'nama_organisasi' => $aj->organisasiTujuan?->nama_organisasi,
                    'logo'            => $aj->organisasiTujuan?->logo,
                ];
            })->values();

        $galeriPoster = $event->posters->map(function ($p) {
            return [
                'id'             => $p->id,
                'nama_file_asli' => $p->nama_file_asli,
                'path_file'      => $p->path_file,
                'url'            => $p->url,
                'is_utama'       => (bool) $p->is_utama,
            ];
        });

        $data = [
            'id'                  => (int) $event->id,
            'judul'               => $event->judul,
            'deskripsi'           => $event->deskripsi,
            'tanggal_event'       => $event->tanggal_event ? Carbon::parse($event->tanggal_event)->format('Y-m-d') : null,
            'start_time'          => $event->start_time,
            'end_time'            => $event->end_time,
            'location_name'       => $event->location_name,
            'latitude'            => $event->latitude !== null ? (float) $event->latitude : null,
            'longitude'           => $event->longitude !== null ? (float) $event->longitude : null,
            'tag'                 => $event->tag,
            'tautan_pendaftaran'  => $event->tautan_pendaftaran,
            'periode_mulai'       => $event->periode_mulai ? Carbon::parse($event->periode_mulai)->format('Y-m-d H:i:s') : null,
            'periode_selesai'     => $event->periode_selesai ? Carbon::parse($event->periode_selesai)->format('Y-m-d H:i:s') : null,
            'status_pendaftaran'  => $event->status_pendaftaran,
            'jangkauan_publikasi' => $event->jangkauan_publikasi,
            'token_sharelink'     => $event->token_sharelink,
            'status_moderasi'     => $event->status_moderasi ?? 'aktif',
            'id_kategori'         => $event->id_kategori,
            'nama_kategori'       => $event->kategori?->nama_kategori,
            'kategori'            => $event->kategori ? [
                'id'            => $event->kategori->id,
                'nama_kategori' => $event->kategori->nama_kategori,
            ] : null,
            'organisasi'          => [
                'id_organisasi'   => $event->organisasi?->id_organisasi,
                'nama_organisasi' => $event->organisasi?->nama_organisasi,
                'logo'            => $event->organisasi?->logo,
                'universitas'     => $event->organisasi?->universitas?->nama_universitas,
            ],
            'poster_utama'        => $posterUtama ? [
                'id'             => $posterUtama->id,
                'nama_file_asli' => $posterUtama->nama_file_asli,
                'path_file'      => $posterUtama->path_file,
                'url'            => $posterUtama->url,
            ] : null,
            'posters'             => $galeriPoster,
            'galeri_poster'       => $galeriPoster,
            'kolaborator'         => $kolaboratorDiterima,
        ];

        return [
            'data' => $data,
        ];
    }

    /**
     * ORMV-1-33: Bagikan Event (Dapatkan Token & Sharelink)
     */
    public function getSharelink(Pengguna $pengguna, int $idEvent): array
    {
        $event = Event::find($idEvent);
        if (! $event) {
            return [
                'error'  => 'Event tidak ditemukan',
                'status' => 404,
            ];
        }

        if (! $this->cekAksesPengguna($pengguna, $event)) {
            return [
                'error'  => 'Event tidak dapat diakses',
                'status' => 403,
            ];
        }

        if (empty($event->token_sharelink)) {
            $event->update([
                'token_sharelink' => Str::random(32),
            ]);
            $event->refresh();
        }

        return [
            'data' => [
                'token_sharelink' => $event->token_sharelink,
                'sharelink'       => url("/api/events/share/{$event->token_sharelink}"),
                'share_url'       => url("/api/events/share/{$event->token_sharelink}"),
            ],
        ];
    }

    /**
     * ORMV-1-33: Buka Event melalui Sharelink
     */
    public function getByToken(Pengguna $pengguna, string $token): array
    {
        $event = Event::where('token_sharelink', $token)->first();
        if (! $event) {
            return [
                'error'  => 'Event tidak ditemukan',
                'status' => 404,
            ];
        }

        // Penerima yang login dan terverifikasi berhak melihat event via sharelink (selama tidak disuspend)
        return $this->getDetailTerlihat($pengguna, $event->id, false);
    }

    /**
     * ORMV-1-27: Ambil Daftar Event Selesai Organisasi (Pembuat / Kolaborator Diterima)
     */
    public function getEventSelesai(Pengguna $pengguna): array
    {
        $organisasi = $this->getOrganisasiAktif($pengguna);
        if (! $organisasi) {
            return [
                'error'  => 'Akun organisasi belum aktif atau tidak ditemukan',
                'status' => 403,
            ];
        }

        $idOrg = $organisasi->id_organisasi;
        $now = now();
        $today = $now->toDateString();

        // 1. Pembuat event berstatus selesai (cek waktu akhir via Event::batasAkhirEvent)
        $eventsDibuat = Event::where('id_organisasi', $idOrg)
            ->whereDate('tanggal_event', '<=', $today)
            ->with(['kategori', 'posters', 'posterUtama'])
            ->get()
            ->filter(fn (Event $ev) => $ev->isSudahSelesai($now))
            ->map(function ($ev) {
                $ev->peran_organisasi = 'pembuat';
                return $ev;
            });

        // 2. Kolaborator dengan status ajakan 'diterima'
        $eventIdsKolaborator = Ajakan::where('id_organisasi_tujuan', $idOrg)
            ->where('jenis', 'kolaborator')
            ->where('status', 'diterima')
            ->pluck('id_event')
            ->all();

        $eventsKolaborasi = Event::whereIn('id', $eventIdsKolaborator)
            ->whereDate('tanggal_event', '<=', $today)
            ->with(['kategori', 'posters', 'posterUtama'])
            ->get()
            ->filter(fn (Event $ev) => $ev->isSudahSelesai($now))
            ->map(function ($ev) {
                $ev->peran_organisasi = 'kolaborator';
                return $ev;
            });

        $allEvents = $eventsDibuat->concat($eventsKolaborasi)
            ->unique('id')
            ->sortByDesc('tanggal_event')
            ->values();

        $portofolioEventIds = Portofolio::where('id_organisasi', $idOrg)
            ->whereNotNull('id_event')
            ->pluck('id_event')
            ->all();

        $formatted = $allEvents->map(function ($ev) use ($portofolioEventIds) {
            $posterUtama = $ev->posterUtama ?? $ev->posters->firstWhere('is_utama', true) ?? $ev->posters->first();

            return [
                'id'                     => (int) $ev->id,
                'judul'                  => $ev->judul,
                'deskripsi'              => $ev->deskripsi,
                'tanggal_event'          => $ev->tanggal_event ? Carbon::parse($ev->tanggal_event)->format('Y-m-d') : null,
                'tahun'                  => (int) Carbon::parse($ev->tanggal_event)->year,
                'id_kategori'            => $ev->id_kategori,
                'nama_kategori'          => $ev->kategori?->nama_kategori,
                'peran_organisasi'       => $ev->peran_organisasi,
                'sudah_masuk_portofolio' => in_array($ev->id, $portofolioEventIds, true),
                'poster_utama'           => $posterUtama?->url,
            ];
        });

        return [
            'data' => $formatted,
        ];
    }

    /**
     * ORMV-1-27: Data Prefill Formulir Portofolio dari Event
     */
    public function getPrefillPortofolio(Pengguna $pengguna, int $idEvent): array
    {
        $organisasi = $this->getOrganisasiAktif($pengguna);
        if (! $organisasi) {
            return [
                'error'  => 'Akun organisasi belum aktif atau tidak ditemukan',
                'status' => 403,
            ];
        }

        $event = Event::find($idEvent);
        if (! $event) {
            return [
                'error'  => 'Event tidak ditemukan',
                'status' => 404,
            ];
        }

        if (! $event->isSudahSelesai()) {
            return [
                'error'  => 'Event belum selesai',
                'status' => 422,
            ];
        }

        $isPembuat = ($event->id_organisasi === $organisasi->id_organisasi);
        $isKolaborator = Ajakan::where('id_event', $event->id)
            ->where('id_organisasi_tujuan', $organisasi->id_organisasi)
            ->where('jenis', 'kolaborator')
            ->where('status', 'diterima')
            ->exists();

        if (! $isPembuat && ! $isKolaborator) {
            return [
                'error'  => 'Anda bukan pembuat atau kolaborator event ini',
                'status' => 403,
            ];
        }

        return [
            'data' => [
                'id_event'  => (int) $event->id,
                'judul'     => mb_substr((string) $event->judul, 0, 200),
                'tahun'     => (int) Carbon::parse($event->tanggal_event)->year,
                'deskripsi' => $event->deskripsi,
            ],
        ];
    }

    /**
     * ORMV-1-27: Tambah Event ke Portofolio Organisasi
     */
    public function tambahEventKePortofolio(Pengguna $pengguna, int $idEvent, array $data, ?UploadedFile $dokumentasiFile = null): array
    {
        $organisasi = $this->getOrganisasiAktif($pengguna);
        if (! $organisasi) {
            return [
                'error'  => 'Akun organisasi belum aktif atau tidak ditemukan',
                'status' => 403,
            ];
        }

        $event = Event::find($idEvent);
        if (! $event) {
            return [
                'error'  => 'Event tidak ditemukan',
                'status' => 404,
            ];
        }

        if (! $event->isSudahSelesai()) {
            return [
                'error'  => 'Event belum selesai',
                'status' => 422,
            ];
        }

        $isPembuat = ($event->id_organisasi === $organisasi->id_organisasi);
        $isKolaborator = Ajakan::where('id_event', $event->id)
            ->where('id_organisasi_tujuan', $organisasi->id_organisasi)
            ->where('jenis', 'kolaborator')
            ->where('status', 'diterima')
            ->exists();

        if (! $isPembuat && ! $isKolaborator) {
            return [
                'error'  => 'Anda bukan pembuat atau kolaborator event ini',
                'status' => 403,
            ];
        }

        $dokumentasi = $data['dokumentasi'] ?? null;
        if ($dokumentasiFile instanceof UploadedFile) {
            $path = $dokumentasiFile->store('portofolio', 'public');
            $dokumentasi = asset('storage/' . $path);
        }

        if (empty($dokumentasi)) {
            return [
                'error'  => 'Dokumentasi portofolio wajib diisi',
                'status' => 422,
            ];
        }

        $judulFinal = ! empty($data['judul']) ? $data['judul'] : $event->judul;

        Portofolio::create([
            'id_organisasi' => $organisasi->id_organisasi,
            'id_event'      => $event->id,
            'judul'         => mb_substr((string) $judulFinal, 0, 200),
            'tahun'         => ! empty($data['tahun']) ? (int) $data['tahun'] : (int) Carbon::parse($event->tanggal_event)->year,
            'deskripsi'     => ! empty($data['deskripsi']) ? $data['deskripsi'] : $event->deskripsi,
            'dokumentasi'   => $dokumentasi,
            'youtube_url'   => ! empty($data['youtube_url']) ? $data['youtube_url'] : null,
        ]);

        $daftarPortofolio = Portofolio::where('id_organisasi', $organisasi->id_organisasi)
            ->orderBy('tahun', 'desc')
            ->orderBy('id_portofolio', 'desc')
            ->get();

        return [
            'data' => $daftarPortofolio,
        ];
    }
}