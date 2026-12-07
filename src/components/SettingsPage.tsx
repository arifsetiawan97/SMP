import React from 'react';
import {
  Building2,
  Eye,
  Image as ImageIcon,
  Upload,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import { ExamTimeConfig } from '../types';
import { LOGO_PRESETS, DEFAULT_LEFT_LOGO, DEFAULT_RIGHT_LOGO } from '../data/logoPresets';

interface SettingsPageProps {
  config: ExamTimeConfig;
  setConfig: React.Dispatch<React.SetStateAction<ExamTimeConfig>>;
  onNavigateToApproval?: () => void;
  onNavigateToGenerator?: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  config,
  setConfig,
  onNavigateToApproval,
  onNavigateToGenerator,
}) => {
  const summaryRows = [
    {
      label: 'Pemerintah Kabupaten / Kota',
      value: config.kabupaten || '-',
      usedIn: 'Kop Surat Semua Dokumen PDF & Kartu Ujian',
      isComplete: Boolean(config.kabupaten?.trim()),
    },
    {
      label: 'Dinas Pendidikan / Instansi',
      value: config.dinasPendidikan || '-',
      usedIn: 'Kop Surat Jadwal Master, Slip Guru & BAP',
      isComplete: Boolean(config.dinasPendidikan?.trim()),
    },
    {
      label: 'Nama Sekolah / Madrasah',
      value: config.schoolName || '-',
      usedIn: 'Header Aplikasi, Kop Surat, Kartu Ujian & Excel',
      isComplete: Boolean(config.schoolName?.trim()),
    },
    {
      label: 'NPSN Satuan Pendidikan',
      value: config.schoolNpsn || '-',
      usedIn: 'Identitas Sekolah & Kartu Peserta Ujian',
      isComplete: Boolean(config.schoolNpsn?.trim()),
    },
    {
      label: 'Alamat, Kontak & Website',
      value: config.schoolAddress || '-',
      usedIn: 'Baris Bawah Kop Surat Resmi',
      isComplete: Boolean(config.schoolAddress?.trim()),
    },
    {
      label: 'Jenis Ujian',
      value: config.examType,
      usedIn: 'Judul Jadwal Master, BAP & Kartu Peserta',
      isComplete: Boolean(config.examType),
    },
    {
      label: 'Tahun Ajaran & Semester',
      value: `${config.academicYear} · Semester ${config.semester}`,
      usedIn: 'Seluruh Dokumen & Rekap Excel',
      isComplete: Boolean(config.academicYear?.trim()),
    },
    {
      label: 'Logo Kiri (Pemda / Tut Wuri)',
      value: config.leftLogoUrl ? 'Terpasang' : 'Belum Diunggah',
      usedIn: 'Sisi Kiri Kop Surat Resmi',
      isComplete: Boolean(config.leftLogoUrl),
    },
    {
      label: 'Logo Kanan (Sekolah / Madrasah)',
      value: config.rightLogoUrl ? 'Terpasang' : 'Belum Diunggah',
      usedIn: 'Sisi Kanan Kop Surat Resmi',
      isComplete: Boolean(config.rightLogoUrl),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Pengaturan Kop Surat, Kabupaten & Logo Resmi
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Atur identitas satuan pendidikan, instansi pemerintah daerah, dan logo resmi untuk seluruh dokumen cetak PDF.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {onNavigateToApproval && (
            <button
              type="button"
              onClick={onNavigateToApproval}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              <span>Atur Lembar Pengesahan</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          {onNavigateToGenerator && (
            <button
              type="button"
              onClick={onNavigateToGenerator}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <span>Buka Generator Waktu</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Live KOP Surat Preview */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
            <Eye className="w-4 h-4 text-indigo-600" />
            <span>Pratinjau Kop Surat Resmi</span>
          </div>
          <span className="text-xs text-slate-500">
            Tampil pada Jadwal Master · Slip Pengawas · BAP · Kartu Ujian
          </span>
        </div>

        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
          <div className="bg-white p-4 rounded-lg border border-slate-200 flex items-center justify-between gap-4">
            <div className="w-16 h-16 shrink-0 flex items-center justify-center bg-slate-50 rounded-lg border border-slate-200 p-1.5">
              {config.leftLogoUrl ? (
                <img
                  src={config.leftLogoUrl}
                  alt="Logo Kiri"
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <span className="text-[10px] text-slate-400 text-center font-semibold">Logo Kiri</span>
              )}
            </div>

            <div className="text-center flex-1 min-w-0 space-y-0.5">
              <p className="font-bold text-xs uppercase tracking-wide text-slate-700 truncate">
                {config.kabupaten || 'KABUPATEN BATANG HARI'}
              </p>
              <p className="font-semibold text-[11px] uppercase text-slate-600 truncate">
                {config.dinasPendidikan || 'DINAS PENDIDIKAN DAN KEBUDAYAN'}
              </p>
              <h3 className="font-extrabold text-base uppercase text-slate-900 tracking-tight truncate">
                {config.schoolName}
              </h3>
              <p className="text-[11px] text-slate-500 truncate">
                {config.schoolAddress ||
                  `NPSN: ${config.schoolNpsn} · Tahun Ajaran ${config.academicYear} (${config.semester})`}
              </p>
            </div>

            <div className="w-16 h-16 shrink-0 flex items-center justify-center bg-slate-50 rounded-lg border border-slate-200 p-1.5">
              {config.rightLogoUrl ? (
                <img
                  src={config.rightLogoUrl}
                  alt="Logo Kanan"
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <span className="text-[10px] text-slate-400 text-center font-semibold">Logo Kanan</span>
              )}
            </div>
          </div>

          <div className="mt-2.5 space-y-0.5">
            <div className="h-0.5 bg-slate-800 rounded-full w-full" />
            <div className="h-px bg-slate-500 rounded-full w-full" />
          </div>
        </div>
      </div>

      {/* Main Form Grid: Identitas & Logo */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Identitas Kop Surat & Tahun Ajaran */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Building2 className="w-4 h-4 text-indigo-600" />
            <h3 className="font-bold text-slate-900 text-sm">Identitas Instansi & Sekolah</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Pemerintah Kabupaten / Kota / Provinsi
              </label>
              <input
                type="text"
                placeholder="Misal: KABUPATEN BATANG HARI"
                value={config.kabupaten || ''}
                onChange={(e) => setConfig({ ...config, kabupaten: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 uppercase font-semibold"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Dinas Pendidikan / Kementerian Terkait
              </label>
              <input
                type="text"
                placeholder="Misal: DINAS PENDIDIKAN DAN KEBUDAYAAN"
                value={config.dinasPendidikan || ''}
                onChange={(e) => setConfig({ ...config, dinasPendidikan: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 uppercase font-medium"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Nama Sekolah / Madrasah</label>
              <input
                type="text"
                value={config.schoolName}
                onChange={(e) => setConfig({ ...config, schoolName: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-bold"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">NPSN Satuan Pendidikan</label>
              <input
                type="text"
                value={config.schoolNpsn}
                onChange={(e) => setConfig({ ...config, schoolNpsn: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-mono font-bold tabular-nums"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="font-semibold text-slate-700 block mb-1">
                Alamat Lengkap, Kontak & Website (Baris Bawah Kop Surat)
              </label>
              <input
                type="text"
                placeholder="JL. TELUK RT 15 • Kab. Batang Hari • NPSN: 10506082"
                value={config.schoolAddress || ''}
                onChange={(e) => setConfig({ ...config, schoolAddress: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Jenis Ujian</label>
              <select
                value={config.examType}
                onChange={(e) => setConfig({ ...config, examType: e.target.value as any })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 bg-white font-medium"
              >
                <option value="Sumatif Akhir Semester (SAS)">Sumatif Akhir Semester (SAS)</option>
                <option value="Asesmen Sumatif Tengah Semester (ASTS)">Asesmen Sumatif Tengah Semester (ASTS)</option>
                <option value="Asesmen Akhir Jenjang (AAJ)">Asesmen Akhir Jenjang (AAJ) / US</option>
                <option value="Penilaian Harian Bersama">Penilaian Harian Bersama</option>
              </select>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Tahun Ajaran & Semester</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={config.academicYear}
                  onChange={(e) => setConfig({ ...config, academicYear: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold font-mono tabular-nums"
                  placeholder="2025/2026"
                />
                <select
                  value={config.semester}
                  onChange={(e) => setConfig({ ...config, semester: e.target.value as any })}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-semibold"
                >
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Pengaturan Logo Kiri & Kanan */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <ImageIcon className="w-4 h-4 text-indigo-600" />
            <h3 className="font-bold text-slate-900 text-sm">Logo Resmi Kop Surat</h3>
          </div>

          {/* Logo Kiri */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 text-xs">
                Logo Kiri (Pemda / Tut Wuri / Kemenag)
              </span>
              {config.leftLogoUrl && (
                <button
                  type="button"
                  onClick={() => setConfig({ ...config, leftLogoUrl: '' })}
                  className="text-[11px] text-rose-600 hover:text-rose-800 font-semibold cursor-pointer"
                >
                  Hapus
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-100 text-slate-700 rounded-lg border border-slate-300 font-semibold text-xs cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-indigo-600" />
                <span>Unggah File Logo</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        setConfig((prev) => ({ ...prev, leftLogoUrl: reader.result as string }));
                      }
                    };
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => setConfig({ ...config, leftLogoUrl: DEFAULT_LEFT_LOGO })}
                title="Gunakan Logo Default Tut Wuri Handayani"
                className="p-2 bg-white hover:bg-slate-100 rounded-lg border border-slate-300 text-slate-600 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {LOGO_PRESETS.filter((p) => p.category === 'left' || p.category === 'both').map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setConfig({ ...config, leftLogoUrl: preset.dataUrl })}
                  className={`px-2 py-1.5 text-[11px] rounded-lg border font-semibold truncate cursor-pointer text-center ${
                    config.leftLogoUrl === preset.dataUrl
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                  title={preset.description}
                >
                  {preset.name.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>

          {/* Logo Kanan */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 text-xs">
                Logo Kanan (Logo Sekolah / Madrasah)
              </span>
              {config.rightLogoUrl && (
                <button
                  type="button"
                  onClick={() => setConfig({ ...config, rightLogoUrl: '' })}
                  className="text-[11px] text-rose-600 hover:text-rose-800 font-semibold cursor-pointer"
                >
                  Hapus
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-100 text-slate-700 rounded-lg border border-slate-300 font-semibold text-xs cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-indigo-600" />
                <span>Unggah File Logo</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        setConfig((prev) => ({ ...prev, rightLogoUrl: reader.result as string }));
                      }
                    };
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => setConfig({ ...config, rightLogoUrl: DEFAULT_RIGHT_LOGO })}
                title="Gunakan Logo Default Sekolah"
                className="p-2 bg-white hover:bg-slate-100 rounded-lg border border-slate-300 text-slate-600 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {LOGO_PRESETS.filter((p) => p.category === 'right' || p.category === 'both').map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setConfig({ ...config, rightLogoUrl: preset.dataUrl })}
                  className={`px-2 py-1.5 text-[11px] rounded-lg border font-semibold truncate cursor-pointer text-center ${
                    config.rightLogoUrl === preset.dataUrl
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                  title={preset.description}
                >
                  {preset.name.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Tabel Ringkasan & Verifikasi Kop Surat */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">
              Tabel Ringkasan & Verifikasi Pengaturan Kop Surat
            </h3>
            <p className="text-xs text-slate-500">
              Pantau dan cek kelengkapan seluruh parameter kop surat sebelum mencetak dokumen.
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-600 tabular-nums">
            {summaryRows.filter((r) => r.isComplete).length} / {summaryRows.length} Lengkap
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5 w-10 text-center">No</th>
                <th className="px-4 py-2.5">Komponen Pengaturan</th>
                <th className="px-4 py-2.5">Nilai Aktif Saat Ini</th>
                <th className="px-4 py-2.5">Cakupan Dokumen</th>
                <th className="px-4 py-2.5 text-center w-32">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summaryRows.map((row, idx) => (
                <tr key={row.label} className="hover:bg-slate-50/80 transition-colors">
                  <td className="px-4 py-2.5 text-center font-mono text-slate-400 tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-slate-900">{row.label}</td>
                  <td className="px-4 py-2.5 font-medium text-slate-700 max-w-md truncate">
                    {row.value}
                  </td>
                  <td className="px-4 py-2.5 text-slate-500">{row.usedIn}</td>
                  <td className="px-4 py-2.5 text-center">
                    {row.isComplete ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Siap</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>Kosong</span>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
