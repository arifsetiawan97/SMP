import React, { useMemo, useState } from 'react';
import type { jsPDF } from 'jspdf';
import {
  FileSignature,
  Calendar,
  Eye,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { ExamTimeConfig, ExamScheduleSlot, Teacher } from '../types';
import {
  buildMasterSchedulePDFDoc,
  buildAttendanceAndBAP_PDFDoc,
  PaperOrientation,
} from '../services/exportService';
import { DocumentReviewModal } from './DocumentReviewModal';

interface LembarPengesahanPageProps {
  config: ExamTimeConfig;
  setConfig: React.Dispatch<React.SetStateAction<ExamTimeConfig>>;
  slots: ExamScheduleSlot[];
  teachers: Teacher[];
  onNavigateToSettings?: () => void;
}

function formatDateIndonesian(dateStr?: string, fallbackStartDate?: string): string {
  const source = dateStr && dateStr.trim() ? dateStr : fallbackStartDate;
  if (!source) return '-';
  try {
    const d = new Date(source.includes('T') ? source : `${source}T00:00:00`);
    return !isNaN(d.getTime())
      ? d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
      : source;
  } catch {
    return source;
  }
}

function formatBapDisplayDate(dateStr: string): string {
  if (!dateStr) return '-';
  const parts = dateStr.split(',');
  return parts.length > 1 ? parts.slice(1).join(',').trim() : dateStr;
}

export const LembarPengesahanPage: React.FC<LembarPengesahanPageProps> = ({
  config,
  setConfig,
  slots,
  teachers,
  onNavigateToSettings,
}) => {
  const [reviewState, setReviewState] = useState<{
    isOpen: boolean;
    mode: 'master' | 'bap';
    orientation: PaperOrientation;
    title: string;
    subtitle: string;
    doc: jsPDF | null;
    fileName: string;
  }>({
    isOpen: false,
    mode: 'master',
    orientation: 'landscape',
    title: '',
    subtitle: '',
    doc: null,
    fileName: '',
  });

  const resolvedMasterCity =
    config.approvalCity?.trim() ||
    (config.kabupaten ? config.kabupaten.replace(/^(PEMERINTAH\s+|KABUPATEN\s+|KOTA\s+)/i, '').trim() : 'Batang Hari');

  const resolvedBapCity = config.bapCity?.trim() || resolvedMasterCity;
  const resolvedMasterDate = formatDateIndonesian(config.approvalDate, config.startDate);

  const openDocumentPreview = (mode: 'master' | 'bap', ori?: PaperOrientation) => {
    if (slots.length === 0) {
      alert('Jadwal ujian belum dibuat. Silakan buat jadwal terlebih dahulu di Generator & Waktu.');
      return;
    }
    const targetOri: PaperOrientation = ori || (mode === 'master' ? 'landscape' : 'portrait');
    const oriLabel = targetOri === 'landscape' ? 'Lanskap' : 'Potret';
    try {
      const doc =
        mode === 'master'
          ? buildMasterSchedulePDFDoc(config, slots, teachers, targetOri)
          : buildAttendanceAndBAP_PDFDoc(config, slots, targetOri);
      setReviewState({
        isOpen: true,
        mode,
        orientation: targetOri,
        title:
          mode === 'master'
            ? 'Pratinjau Pengesahan Jadwal Master'
            : 'Pratinjau Pengesahan Berita Acara & Daftar Hadir (BAP)',
        subtitle: `${config.schoolName} · Format A4 ${oriLabel}`,
        doc,
        fileName:
          mode === 'master'
            ? `Jadwal_Master_Ujian_${config.schoolName.replace(/\s+/g, '_')}_${targetOri}.pdf`
            : `Daftar_Hadir_Pengawas_dan_BAP_${config.schoolName.replace(/\s+/g, '_')}_${targetOri}.pdf`,
      });
    } catch (err: any) {
      alert('Gagal membuat pratinjau dokumen: ' + err.message);
    }
  };

  // Group slots by unique day + session for BAP date verification table
  const bapSessionRows = useMemo(() => {
    const map = new Map<
      string,
      {
        dayIndex: number;
        dateStr: string;
        sessionIndex: number;
        timeRange: string;
        roomCount: number;
        subjects: string[];
      }
    >();

    slots.forEach((slot) => {
      const key = `${slot.dayIndex}-${slot.sessionIndex}`;
      const existing = map.get(key);
      if (existing) {
        existing.roomCount += 1;
        if (!existing.subjects.includes(slot.subjectName)) {
          existing.subjects.push(slot.subjectName);
        }
      } else {
        map.set(key, {
          dayIndex: slot.dayIndex,
          dateStr: slot.dateStr,
          sessionIndex: slot.sessionIndex,
          timeRange: `${slot.startTime} - ${slot.endTime}`,
          roomCount: 1,
          subjects: [slot.subjectName],
        });
      }
    });

    return Array.from(map.values()).sort(
      (a, b) => a.dayIndex - b.dayIndex || a.sessionIndex - b.sessionIndex
    );
  }, [slots]);

  const approvalMatrixRows = [
    {
      id: 'master' as const,
      documentName: 'Jadwal Master & Pembagian Pengawas',
      leftSigner: `Kepala ${config.schoolName} · ${config.headmasterName || '-'} (${config.headmasterIdType || 'NIP'}. ${config.headmasterNip || '-'})`,
      rightSigner: `Ketua Panitia · ${config.committeeChairmanName || '-'} (${config.committeeChairmanIdType || 'NIP'}. ${config.committeeChairmanNip || '-'})`,
      placeAndDate: `${resolvedMasterCity}, ${resolvedMasterDate}`,
      isReady: Boolean(config.headmasterName?.trim() && config.committeeChairmanName?.trim()),
    },
    {
      id: 'bap' as const,
      documentName: 'Daftar Hadir Pengawas & Berita Acara (BAP)',
      leftSigner: `Ketua Panitia · ${config.committeeChairmanName || '-'} (${config.committeeChairmanIdType || 'NIP'}. ${config.committeeChairmanNip || '-'})`,
      rightSigner: 'Petugas / Panitia Piket (NIPPPK)',
      placeAndDate: `${resolvedBapCity}, Otomatis sesuai tanggal ujian tiap sesi`,
      isReady: Boolean(config.committeeChairmanName?.trim()),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Lembar Pengesahan Dokumen Ujian</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Atur pejabat penandatangan, tempat dan tanggal pengesahan manual, serta pantau pratinjau pengesahan Jadwal Master dan BAP.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {onNavigateToSettings && (
            <button
              type="button"
              onClick={onNavigateToSettings}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              <span>Pengaturan Kop Surat</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => openDocumentPreview('master')}
            disabled={slots.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Cek PDF Jadwal Master</span>
          </button>
          <button
            type="button"
            onClick={() => openDocumentPreview('bap')}
            disabled={slots.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 disabled:opacity-40 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Cek PDF BAP</span>
          </button>
        </div>
      </div>

      {/* Section 1: Pengaturan Pejabat & Tempat/Tanggal */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Kepala Sekolah (Kiri) & Ketua Panitia (Kanan) */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <FileSignature className="w-4 h-4 text-indigo-600" />
              <h3 className="font-bold text-slate-900 text-sm">
                Pengaturan Lembar Pengesahan: Kepala Sekolah (Kiri) & Ketua Panitia (Kanan)
              </h3>
            </div>
            <span className="text-xs font-medium text-slate-500">Standar Kedinasan</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* SISI KIRI: Kepala Sekolah */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900 text-xs">
                  Kiri · Kepala Sekolah (Mengetahui)
                </span>
                <div className="flex items-center gap-0.5 bg-white p-0.5 rounded-md border border-slate-200 text-[10px]">
                  {(['NIP', 'NIPPPK', 'NUPTK'] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setConfig({ ...config, headmasterIdType: type })}
                      className={`px-2 py-0.5 rounded font-bold cursor-pointer transition-colors ${
                        (config.headmasterIdType || 'NIP') === type
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] text-slate-600 font-semibold block mb-1">
                  Nama Lengkap & Gelar
                </label>
                <input
                  type="text"
                  value={config.headmasterName}
                  onChange={(e) => setConfig({ ...config, headmasterName: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="text-[11px] text-slate-600 font-semibold block mb-1">
                  {config.headmasterIdType || 'NIP'} Kepala Sekolah
                </label>
                <input
                  type="text"
                  value={config.headmasterNip}
                  onChange={(e) => setConfig({ ...config, headmasterNip: e.target.value })}
                  placeholder={
                    config.headmasterIdType === 'NIPPPK'
                      ? '19850612 202221 1 002'
                      : config.headmasterIdType === 'NUPTK'
                      ? '4538769201948293'
                      : '19680315 199303 1 004'
                  }
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono tabular-nums focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* SISI KANAN: Ketua Panitia Ujian */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900 text-xs">
                  Kanan · Ketua Panitia Ujian
                </span>
                <div className="flex items-center gap-0.5 bg-white p-0.5 rounded-md border border-slate-200 text-[10px]">
                  {(['NIP', 'NIPPPK', 'NUPTK'] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setConfig({ ...config, committeeChairmanIdType: type })}
                      className={`px-2 py-0.5 rounded font-bold cursor-pointer transition-colors ${
                        (config.committeeChairmanIdType || 'NIP') === type
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] text-slate-600 font-semibold block mb-1">
                  Nama Lengkap & Gelar
                </label>
                <input
                  type="text"
                  value={config.committeeChairmanName}
                  onChange={(e) => setConfig({ ...config, committeeChairmanName: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="text-[11px] text-slate-600 font-semibold block mb-1">
                  {config.committeeChairmanIdType || 'NIP'} Ketua Panitia
                </label>
                <input
                  type="text"
                  value={config.committeeChairmanNip}
                  onChange={(e) => setConfig({ ...config, committeeChairmanNip: e.target.value })}
                  placeholder={
                    config.committeeChairmanIdType === 'NIPPPK'
                      ? '19880914 202321 2 005'
                      : config.committeeChairmanIdType === 'NUPTK'
                      ? '7845129304918234'
                      : '19750820 200012 2 002'
                  }
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono tabular-nums focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right: Tempat & Tanggal Pengesahan Dokumen (Manual Sesuai Kebutuhan) */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Calendar className="w-4 h-4 text-indigo-600" />
            <h3 className="font-bold text-slate-900 text-sm">
              Tempat & Tanggal Pengesahan Dokumen (Manual Sesuai Kebutuhan)
            </h3>
          </div>

          <div className="space-y-4">
            {/* 1. Jadwal Master & SK */}
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">1. Jadwal Master & SK</span>
                <span className="text-[11px] text-slate-500">Kepala Sekolah & Ketua</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] text-slate-600 font-semibold block mb-1">
                    Tempat / Kota Pengesahan
                  </label>
                  <input
                    type="text"
                    value={config.approvalCity || ''}
                    onChange={(e) => setConfig({ ...config, approvalCity: e.target.value })}
                    placeholder="Contoh: Batang Hari"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-600 font-semibold block mb-1">
                    Tanggal Pengesahan Jadwal
                  </label>
                  <input
                    type="date"
                    value={config.approvalDate || ''}
                    onChange={(e) => setConfig({ ...config, approvalDate: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium font-mono tabular-nums focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
            </div>

            {/* 2. Berita Acara & Daftar Hadir (BAP) */}
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">2. Berita Acara & Daftar Hadir (BAP)</span>
                <span className="text-[11px] text-slate-500">Ketua (Kiri) & Piket NIPPPK (Kanan)</span>
              </div>
              <div>
                <label className="text-[11px] text-slate-600 font-semibold block mb-1">
                  Tempat Tanda Tangan BAP
                </label>
                <input
                  type="text"
                  value={config.bapCity || ''}
                  onChange={(e) => setConfig({ ...config, bapCity: e.target.value })}
                  placeholder="Contoh: Batang Hari"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <p className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 leading-relaxed">
                <strong>Tanggal Pengesahan BAP Otomatis:</strong> Tanggal pada lembar pengesahan BAP menyesuaikan tanggal jadwal ujian tiap sesi (ujian tanggal 7 otomatis disahkan tanggal 7, dst).
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: Pratinjau Visual Pengesahan Jadwal Master & BAP */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pratinjau Pengesahan Jadwal Master */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Pratinjau Pengesahan Jadwal Master</h3>
              <p className="text-[11px] text-slate-500">Kepala Sekolah (Kiri) · Ketua Panitia (Kanan)</p>
            </div>
            <button
              type="button"
              onClick={() => openDocumentPreview('master')}
              disabled={slots.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-indigo-600" />
              <span>Pratinjau PDF</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4 text-center py-4 px-3 bg-slate-50 rounded-lg border border-slate-200 text-xs">
            {/* Sisi Kiri: Kepala Sekolah */}
            <div className="border-r border-slate-200 pr-3 flex flex-col justify-between">
              <div>
                <p className="text-slate-500 text-[11px]">Mengetahui,</p>
                <p className="font-semibold text-slate-800 text-[11px] mt-0.5">
                  Kepala {config.schoolName}
                </p>
              </div>
              <div className="my-6 text-slate-400 italic text-[10px]">[Tanda Tangan & Cap Sekolah]</div>
              <div>
                <p className="font-bold text-slate-900 underline text-xs">
                  {config.headmasterName || 'Nama Kepala Sekolah'}
                </p>
                <p className="text-[11px] text-slate-600 font-mono tabular-nums mt-0.5">
                  {config.headmasterIdType || 'NIP'}. {config.headmasterNip || '-'}
                </p>
              </div>
            </div>

            {/* Sisi Kanan: Ketua Panitia */}
            <div className="pl-3 flex flex-col justify-between">
              <div>
                <p className="text-slate-700 text-[11px] font-medium">
                  Ditetapkan di: {resolvedMasterCity}
                </p>
                <p className="text-slate-500 text-[11px]">
                  Pada tanggal: {resolvedMasterDate}
                </p>
                <p className="font-semibold text-slate-800 text-[11px] mt-1">Ketua Panitia Ujian</p>
              </div>
              <div className="my-5 text-slate-400 italic text-[10px]">[Tanda Tangan]</div>
              <div>
                <p className="font-bold text-slate-900 underline text-xs">
                  {config.committeeChairmanName || 'Nama Ketua Panitia'}
                </p>
                <p className="text-[11px] text-slate-600 font-mono tabular-nums mt-0.5">
                  {config.committeeChairmanIdType || 'NIP'}. {config.committeeChairmanNip || '-'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Pratinjau Pengesahan Berita Acara & Daftar Hadir (BAP) */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Pratinjau Pengesahan Berita Acara & Daftar Hadir (BAP)
              </h3>
              <p className="text-[11px] text-slate-500">
                Ketua Panitia (Kiri) · Petugas / Panitia Piket NIPPPK (Kanan)
              </p>
            </div>
            <button
              type="button"
              onClick={() => openDocumentPreview('bap')}
              disabled={slots.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-indigo-600" />
              <span>Pratinjau PDF</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4 text-center py-4 px-3 bg-slate-50 rounded-lg border border-slate-200 text-xs">
            {/* Sisi Kiri: Ketua Panitia */}
            <div className="border-r border-slate-200 pr-3 flex flex-col justify-between">
              <div>
                <p className="text-slate-500 text-[11px]">Mengetahui,</p>
                <p className="font-semibold text-slate-800 text-[11px] mt-0.5">
                  Ketua Panitia {config.examType || 'SAS'}
                </p>
              </div>
              <div className="my-6 text-slate-400 italic text-[10px]">[Tanda Tangan]</div>
              <div>
                <p className="font-bold text-slate-900 underline text-xs">
                  {config.committeeChairmanName || 'Nama Ketua Panitia'}
                </p>
                <p className="text-[11px] text-slate-600 font-mono tabular-nums mt-0.5">
                  {config.committeeChairmanIdType || 'NIP'}. {config.committeeChairmanNip || '-'}
                </p>
              </div>
            </div>

            {/* Sisi Kanan: Petugas / Panitia Piket (NIPPPK) */}
            <div className="pl-3 flex flex-col justify-between">
              <div>
                <p className="text-slate-700 text-[11px] font-semibold">
                  {resolvedBapCity}, [Sesuai Tanggal Ujian Tiap Sesi]
                </p>
                <p className="text-[10px] text-emerald-700 font-medium">
                  Contoh: Ujian tgl 7 &rarr; 7 Juni 2026
                </p>
                <p className="font-semibold text-slate-800 text-[11px] mt-1">
                  Petugas / Panitia Piket
                </p>
              </div>
              <div className="my-5 text-slate-400 italic text-[10px]">[Tanda Tangan]</div>
              <div>
                <p className="font-bold text-slate-900 underline text-xs">
                  ( .................................................... )
                </p>
                <p className="text-[11px] text-slate-600 font-mono tabular-nums mt-0.5">
                  NIPPPK. ...............................................
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Section 3: Tabel Monitoring & Verifikasi Lembar Pengesahan */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">
              Tabel Matriks Pemantauan Lembar Pengesahan Dokumen
            </h3>
            <p className="text-xs text-slate-500">
              Cek posisi tanda tangan, nomor identitas, serta tempat & tanggal pengesahan pada dokumen resmi.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5 w-10 text-center">No</th>
                <th className="px-4 py-2.5">Jenis Dokumen</th>
                <th className="px-4 py-2.5">Penandatangan Kiri</th>
                <th className="px-4 py-2.5">Penandatangan Kanan</th>
                <th className="px-4 py-2.5">Tempat & Tanggal Pengesahan</th>
                <th className="px-4 py-2.5 text-center">Status</th>
                <th className="px-4 py-2.5 text-center w-32">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {approvalMatrixRows.map((row, idx) => (
                <tr key={row.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="px-4 py-3 text-center font-mono text-slate-400 tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="px-4 py-3 font-bold text-slate-900">{row.documentName}</td>
                  <td className="px-4 py-3 text-slate-700">{row.leftSigner}</td>
                  <td className="px-4 py-3 text-slate-700">{row.rightSigner}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">{row.placeAndDate}</td>
                  <td className="px-4 py-3 text-center">
                    {row.isReady ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Lengkap</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>Periksa Nama</span>
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      type="button"
                      onClick={() => openDocumentPreview(row.id)}
                      disabled={slots.length === 0}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold text-xs border border-indigo-200 disabled:opacity-40 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Cek PDF</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 4: Tabel Verifikasi Tanggal Pengesahan BAP per Sesi Ujian */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">
              Tabel Verifikasi Tempat & Tanggal Pengesahan BAP per Sesi Ujian
            </h3>
            <p className="text-xs text-slate-500">
              Memastikan tanggal pengesahan pada setiap lembar Daftar Hadir & BAP sama persis dengan tanggal pelaksanaan ujian.
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-600 tabular-nums">
            {bapSessionRows.length} Lembar Sesi BAP
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5 w-10 text-center">No</th>
                <th className="px-4 py-2.5">Hari & Tanggal Ujian</th>
                <th className="px-4 py-2.5">Sesi & Jam</th>
                <th className="px-4 py-2.5">Mata Pelajaran</th>
                <th className="px-4 py-2.5 text-center">Ruang</th>
                <th className="px-4 py-2.5">Tempat & Tanggal di Lembar BAP</th>
                <th className="px-4 py-2.5">Label Petugas Kanan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bapSessionRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    Belum ada jadwal ujian yang dibuat. Buat jadwal terlebih dahulu pada menu Generator & Waktu.
                  </td>
                </tr>
              ) : (
                bapSessionRows.map((row, idx) => (
                  <tr key={`${row.dayIndex}-${row.sessionIndex}`} className="hover:bg-slate-50/80">
                    <td className="px-4 py-2.5 text-center font-mono text-slate-400 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                      {row.dateStr}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums whitespace-nowrap">
                      Sesi {row.sessionIndex} · {row.timeRange}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">
                      {row.subjects.join(', ')}
                    </td>
                    <td className="px-4 py-2.5 text-center font-mono tabular-nums">
                      {row.roomCount}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-emerald-700 whitespace-nowrap">
                      {resolvedBapCity}, {formatBapDisplayDate(row.dateStr)}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-600 whitespace-nowrap">
                      Petugas Piket (NIPPPK)
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Interactive PDF Review Modal */}
      <DocumentReviewModal
        isOpen={reviewState.isOpen}
        onClose={() => setReviewState((prev) => ({ ...prev, isOpen: false }))}
        title={reviewState.title}
        subtitle={reviewState.subtitle}
        doc={reviewState.doc}
        fileName={reviewState.fileName}
        orientation={reviewState.orientation}
        onChangeOrientation={(ori) => openDocumentPreview(reviewState.mode, ori)}
        onDownloaded={() => confetti({ particleCount: 50, spread: 60 })}
      />
    </div>
  );
};
