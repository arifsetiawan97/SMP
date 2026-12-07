import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  ExamTimeConfig,
  ExamScheduleSlot,
  Teacher,
  Subject,
  ClassRoom,
  ExamRoom,
  TeacherWorkloadStats,
  Student,
} from '../types';
import { DEFAULT_LEFT_LOGO, DEFAULT_RIGHT_LOGO, LOGO_PRESETS } from '../data/logoPresets';

const svgPngCache = new Map<string, string>();

/**
 * Rasterize SVG data URLs to crisp PNG data URLs in browser so jsPDF embeds logos reliably
 */
export function precacheLogoUrl(imgData?: string): void {
  if (
    !imgData ||
    typeof imgData !== 'string' ||
    !imgData.startsWith('data:image/svg+xml') ||
    svgPngCache.has(imgData) ||
    typeof window === 'undefined' ||
    typeof document === 'undefined'
  ) {
    return;
  }

  try {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 200;
        canvas.height = 200;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, 200, 200);
          ctx.drawImage(img, 0, 0, 200, 200);
          const pngUrl = canvas.toDataURL('image/png');
          svgPngCache.set(imgData, pngUrl);
        }
      } catch {
        // ignore rasterize failure
      }
    };
    img.src = imgData;
  } catch {
    // ignore
  }
}

export function precacheConfigLogos(config: ExamTimeConfig): void {
  precacheLogoUrl(config.leftLogoUrl);
  precacheLogoUrl(config.rightLogoUrl);
}

// Eagerly precache preset logos on module load
if (typeof window !== 'undefined') {
  precacheLogoUrl(DEFAULT_LEFT_LOGO);
  precacheLogoUrl(DEFAULT_RIGHT_LOGO);
  LOGO_PRESETS.forEach((p) => precacheLogoUrl(p.dataUrl));
}

/**
 * Safely embed logo into jsPDF document
 */
function embedLogoSafely(
  doc: jsPDF,
  imgData: string | undefined,
  x: number,
  y: number,
  width: number,
  height: number
) {
  if (!imgData || typeof imgData !== 'string') return;
  const resolvedData = imgData.startsWith('data:image/svg+xml')
    ? svgPngCache.get(imgData)
    : imgData;
  if (!resolvedData) return;

  try {
    // If it's a PNG/JPEG data URI
    doc.addImage(resolvedData, 'PNG', x, y, width, height, undefined, 'FAST');
  } catch {
    try {
      doc.addImage(resolvedData, 'JPEG', x, y, width, height, undefined, 'FAST');
    } catch {
      try {
        doc.addImage(resolvedData, x, y, width, height);
      } catch {
        // Silently skip if the string is not a valid renderable image
      }
    }
  }
}

/**
 * Standard Indonesian Official Letterhead (KOP SURAT) with Left & Right Logos, Kabupaten, and School identity
 */
export function drawOfficialLetterhead(
  doc: jsPDF,
  config: ExamTimeConfig,
  pageWidth: number,
  options: {
    startY?: number;
    documentTitle?: string;
    documentSubtitle?: string;
    compact?: boolean;
  } = {}
): number {
  const startY = options.startY || 8;
  const isLandscape = pageWidth > 250;
  const margin = isLandscape ? 14 : 15;
  const logoSize = options.compact ? 16 : isLandscape ? 22 : 20;
  const centerX = pageWidth / 2;

  // Draw Left Logo (Pemda / Kemdikbud / Kemenag)
  if (config.leftLogoUrl) {
    embedLogoSafely(doc, config.leftLogoUrl, margin, startY, logoSize, logoSize);
  }

  // Draw Right Logo (School / Madrasah Logo)
  if (config.rightLogoUrl) {
    embedLogoSafely(doc, config.rightLogoUrl, pageWidth - margin - logoSize, startY, logoSize, logoSize);
  }

  // Text Hierarchy
  let currentY = startY + (options.compact ? 3.5 : 4.5);
  doc.setTextColor(30, 41, 59);

  // 1. Kabupaten / Kota / Provinsi
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(isLandscape ? 12 : 10.5);
  const kabupatenText = (config.kabupaten || 'KABUPATEN BATANG HARI').toUpperCase();
  doc.text(kabupatenText, centerX, currentY, { align: 'center' });

  // 2. Dinas Pendidikan / Instansi Terkait
  currentY += isLandscape ? 5.5 : 4.8;
  doc.setFontSize(isLandscape ? 10.5 : 9.5);
  const dinasText = (config.dinasPendidikan || 'DINAS PENDIDIKAN DAN KEBUDAYAN').toUpperCase();
  doc.text(dinasText, centerX, currentY, { align: 'center' });

  // 3. Nama Sekolah / Madrasah (Besar & Jelas)
  currentY += isLandscape ? 6.5 : 5.8;
  doc.setFontSize(isLandscape ? 15 : 13);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(config.schoolName.toUpperCase(), centerX, currentY, { align: 'center' });

  // 4. Alamat & Kontak / Identitas NPSN
  currentY += isLandscape ? 4.8 : 4.2;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(isLandscape ? 8.5 : 7.8);
  doc.setTextColor(71, 85, 105);
  const addressText =
    config.schoolAddress ||
    `NPSN: ${config.schoolNpsn} | Tahun Ajaran: ${config.academicYear} | Semester: ${config.semester}`;
  doc.text(addressText, centerX, currentY, { align: 'center' });

  // Double Border (Garis Tebal & Tipis KOP Surat Resmi)
  currentY += 3.8;
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.8);
  doc.line(margin, currentY, pageWidth - margin, currentY);
  doc.setLineWidth(0.25);
  doc.line(margin, currentY + 1.2, pageWidth - margin, currentY + 1.2);

  currentY += 3.5;

  // Optional Document Title
  if (options.documentTitle) {
    currentY += 3.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isLandscape ? 12 : 11);
    doc.setTextColor(15, 23, 42);
    doc.text(options.documentTitle, centerX, currentY, { align: 'center' });

    if (options.documentSubtitle) {
      currentY += 4.5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(71, 85, 105);
      doc.text(options.documentSubtitle, centerX, currentY, { align: 'center' });
    }
    currentY += 2.5;
  }

  return currentY;
}

/**
 * Generate Master PDF Schedule
 */
export type PaperOrientation = 'portrait' | 'landscape';

/**
 * Helper to get Blob URL from jsPDF document for in-app preview/review
 */
export function getPdfBlobUrl(doc: jsPDF): string {
  const blob = doc.output('blob');
  return URL.createObjectURL(blob);
}

/**
 * Build Master Schedule PDF Document (Portrait or Landscape A4)
 */
export function buildMasterSchedulePDFDoc(
  config: ExamTimeConfig,
  slots: ExamScheduleSlot[],
  teachers: Teacher[],
  orientation: PaperOrientation = 'landscape'
): jsPDF {
  const isLandscape = orientation === 'landscape';
  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = isLandscape ? 297 : 210;
  const pageHeight = isLandscape ? 210 : 297;

  const startTableY = drawOfficialLetterhead(doc, config, pageWidth, {
    documentTitle: `JADWAL PELAKSANAAN & PEMBAGIAN PENGAWAS ${config.examType.toUpperCase()}`,
    documentSubtitle: `Tahun Ajaran ${config.academicYear} - Semester ${config.semester}`,
    compact: !isLandscape,
  });

  // Prepare table data grouped by Day & Session & Room (TANPA KELAS)
  const tableRows = slots.map((s, idx) => [
    idx + 1,
    s.dateStr,
    `Sesi ${s.sessionIndex}\n(${s.startTime} - ${s.endTime})`,
    s.roomName,
    s.subjectName,
    s.invigilator1Name || '(Belum Dialokasikan)',
    config.invigilatorsPerRoom === 2 ? (s.invigilator2Name || '-') : '1 Pengawas/Ruang',
  ]);

  autoTable(doc, {
    startY: startTableY + 2,
    margin: isLandscape ? { left: 14, right: 14 } : { left: 12, right: 12 },
    head: [[
      'No',
      'Hari & Tanggal',
      'Waktu / Sesi',
      'Ruang Ujian',
      'Mata Pelajaran',
      config.invigilatorsPerRoom === 2 ? 'Pengawas 1' : 'Pengawas Ruang',
      config.invigilatorsPerRoom === 2 ? 'Pengawas 2' : 'Keterangan',
    ]],
    body: tableRows,
    theme: 'grid',
    styles: {
      fontSize: isLandscape ? 8.5 : 7.5,
      cellPadding: isLandscape ? 2 : 1.7,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [30, 41, 59], // Slate 800
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center',
      fontSize: isLandscape ? 8.5 : 7.5,
    },
    columnStyles: isLandscape
      ? {
          0: { cellWidth: 10, halign: 'center' },
          1: { cellWidth: 42 },
          2: { cellWidth: 32, halign: 'center' },
          3: { cellWidth: 32, halign: 'center' },
          4: { cellWidth: 60 },
          5: { cellWidth: 50 },
          6: { cellWidth: 43 },
        }
      : {
          0: { cellWidth: 8, halign: 'center' },
          1: { cellWidth: 30 },
          2: { cellWidth: 24, halign: 'center' },
          3: { cellWidth: 22, halign: 'center' },
          4: { cellWidth: 38 },
          5: { cellWidth: 32 },
          6: { cellWidth: 32 },
        },
  });

  // Footer / Lembar Pengesahan (Kepala Sekolah Kiri, Ketua Panitia Kanan)
  // @ts-expect-error jspdf-autotable adds lastAutoTable to doc
  let finalY = (doc.lastAutoTable?.finalY || 160) + 10;

  let addedSignaturePage = false;
  const maxSignatureStartY = pageHeight - 45;
  if (finalY > maxSignatureStartY) {
    doc.addPage('a4', orientation);
    finalY = 28;
    addedSignaturePage = true;
  }

  const signatureY = addedSignaturePage
    ? 28
    : Math.max(finalY, isLandscape ? 148 : 210);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');

  const chairmanIdLabel = config.committeeChairmanIdType || 'NIP';
  const headmasterIdLabel = config.headmasterIdType || 'NIP';

  // Tempat penetapan manual atau otomatis dari kabupaten
  const city = (config.approvalCity && config.approvalCity.trim())
    ? config.approvalCity.trim()
    : config.kabupaten
    ? config.kabupaten.replace(/^(PEMERINTAH\s+|KABUPATEN\s+|KOTA\s+)/i, '').trim()
    : 'Sekolah';

  // Tanggal penetapan manual atau otomatis dari startDate
  let examDateStr = '';
  if (config.approvalDate && config.approvalDate.trim()) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(config.approvalDate.trim())) {
      const [y, m, d] = config.approvalDate.trim().split('-').map(Number);
      examDateStr = new Date(y, m - 1, d).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    } else {
      examDateStr = config.approvalDate.trim();
    }
  } else if (config.startDate) {
    examDateStr = new Date(config.startDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  const leftSigX = isLandscape ? 30 : 18;
  const rightSigX = isLandscape ? 200 : 128;

  // KIRI: Kepala Sekolah (Penandatangan & Pengesahan Utama)
  doc.text(`Mengetahui,`, leftSigX, signatureY);
  doc.text(`Kepala ${config.schoolName},`, leftSigX, signatureY + 5);
  doc.setFont('helvetica', 'bold');
  doc.text(config.headmasterName, leftSigX, signatureY + 25);
  doc.setFont('helvetica', 'normal');
  doc.text(`${headmasterIdLabel}. ${config.headmasterNip || '-'}`, leftSigX, signatureY + 30);

  // KANAN: Ketua Panitia Ujian (Pelaksana)
  doc.text(`Ditetapkan di: ${city}`, rightSigX, signatureY);
  if (examDateStr) {
    doc.text(`Pada tanggal: ${examDateStr}`, rightSigX, signatureY + 4);
    doc.text(`Ketua Panitia Ujian,`, rightSigX, signatureY + 9);
    doc.setFont('helvetica', 'bold');
    doc.text(config.committeeChairmanName, rightSigX, signatureY + 29);
    doc.setFont('helvetica', 'normal');
    doc.text(`${chairmanIdLabel}. ${config.committeeChairmanNip || '-'}`, rightSigX, signatureY + 34);
  } else {
    doc.text(`Ketua Panitia Ujian,`, rightSigX, signatureY + 5);
    doc.setFont('helvetica', 'bold');
    doc.text(config.committeeChairmanName, rightSigX, signatureY + 25);
    doc.setFont('helvetica', 'normal');
    doc.text(`${chairmanIdLabel}. ${config.committeeChairmanNip || '-'}`, rightSigX, signatureY + 30);
  }

  return doc;
}

export function generateMasterSchedulePDF(
  config: ExamTimeConfig,
  slots: ExamScheduleSlot[],
  teachers: Teacher[],
  orientation: PaperOrientation = 'landscape'
): void {
  const doc = buildMasterSchedulePDFDoc(config, slots, teachers, orientation);
  doc.save(`Jadwal_Master_${config.schoolName.replace(/\s+/g, '_')}_${config.semester}_${orientation}.pdf`);
}

/**
 * Build PDF Slips per Teacher Document (Portrait or Landscape A4)
 */
export function buildTeacherSlipsPDFDoc(
  config: ExamTimeConfig,
  teachers: Teacher[],
  slots: ExamScheduleSlot[],
  orientation: PaperOrientation = 'portrait'
): jsPDF {
  const isLandscape = orientation === 'landscape';
  const pageWidth = isLandscape ? 297 : 210;
  const pageHeight = isLandscape ? 210 : 297;

  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
  });

  const activeTeachers = teachers.filter((t) => t.isAvailable);

  const teacherSlipCity = (config.approvalCity && config.approvalCity.trim())
    ? config.approvalCity.trim()
    : config.kabupaten
    ? config.kabupaten.replace(/^(PEMERINTAH\s+|KABUPATEN\s+|KOTA\s+)/i, '').trim()
    : 'Sekolah';

  let examDateStr = '';
  if (config.approvalDate && config.approvalDate.trim()) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(config.approvalDate.trim())) {
      const [y, m, d] = config.approvalDate.trim().split('-').map(Number);
      examDateStr = new Date(y, m - 1, d).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    } else {
      examDateStr = config.approvalDate.trim();
    }
  } else if (config.startDate) {
    examDateStr = new Date(config.startDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  activeTeachers.forEach((teacher, tIdx) => {
    if (tIdx > 0) doc.addPage('a4', orientation);

    // Teacher specific slots
    const teacherSlots = slots.filter(
      (s) => s.invigilator1Id === teacher.id || s.invigilator2Id === teacher.id
    );

    // KOP Header with Logos & Kabupaten
    const startContentY = drawOfficialLetterhead(doc, config, pageWidth, {
      documentTitle: 'SURAT TUGAS & JADWAL PENGAWAS UJIAN',
      documentSubtitle: `${config.examType} - Tahun Ajaran ${config.academicYear}`,
      compact: true,
    });

    // Teacher Info Box
    const teacherIdLabel = teacher.idType || (teacher.employeeStatus === 'PPPK' ? 'NIPPPK' : teacher.employeeStatus === 'Honorer' ? 'NUPTK' : 'NIP');
    const headmasterIdLabel = config.headmasterIdType || 'NIP';

    const infoBoxY = startContentY + 2;
    const boxWidth = pageWidth - 30;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(15, infoBoxY, boxWidth, 24, 2, 2, 'FD');
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 41, 59);
    doc.text(`Nama Guru / ${teacherIdLabel}`, 20, infoBoxY + 6.5);
    doc.text(`Mata Pelajaran Diampu`, 20, infoBoxY + 12.5);
    doc.text(`Total Tugas Mengawas`, 20, infoBoxY + 18.5);

    doc.setFont('helvetica', 'normal');
    doc.text(`: ${teacher.name} (${teacherIdLabel}. ${teacher.nip || '-'})`, 68, infoBoxY + 6.5);
    doc.text(`: ${teacher.subjects.join(', ') || '-'}`, 68, infoBoxY + 12.5);
    doc.text(`: ${teacherSlots.length} Sesi (${teacherSlots.length * config.sessionDurationMinutes} Menit)`, 68, infoBoxY + 18.5);

    // Table of assigned duties (Tanpa Kelas)
    const tableData = teacherSlots.map((s, idx) => [
      idx + 1,
      s.dateStr,
      `Sesi ${s.sessionIndex}\n(${s.startTime} - ${s.endTime})`,
      s.roomName,
      s.subjectName,
      s.invigilator1Id === teacher.id
        ? (config.invigilatorsPerRoom === 2 ? 'Pengawas 1' : 'Pengawas Ruang')
        : 'Pengawas 2',
    ]);

    autoTable(doc, {
      startY: infoBoxY + 28,
      margin: { left: 15, right: 15 },
      head: [['No', 'Hari & Tanggal', 'Waktu / Sesi', 'Ruang', 'Mata Pelajaran', 'Peran']],
      body: tableData.length > 0 ? tableData : [['-', 'Tidak ada jadwal', '-', '-', '-', '-']],
      theme: 'grid',
      styles: { fontSize: 8.5, cellPadding: isLandscape ? 2 : 2.5, valign: 'middle' },
      headStyles: { fillColor: [44, 62, 80], textColor: [255, 255, 255], halign: 'center' },
      columnStyles: isLandscape
        ? {
            0: { cellWidth: 12, halign: 'center' },
            1: { cellWidth: 58 },
            2: { cellWidth: 42, halign: 'center' },
            3: { cellWidth: 40, halign: 'center' },
            4: { cellWidth: 75 },
            5: { cellWidth: 40, halign: 'center' },
          }
        : {
            0: { cellWidth: 10, halign: 'center' },
            1: { cellWidth: 40 },
            2: { cellWidth: 32, halign: 'center' },
            3: { cellWidth: 30, halign: 'center' },
            4: { cellWidth: 43 },
            5: { cellWidth: 25, halign: 'center' },
          },
    });

    // Instructions Box
    // @ts-expect-error jspdf-autotable
    let afterTableY = (doc.lastAutoTable?.finalY || 140) + 7;
    if (afterTableY + 48 > pageHeight - 10) {
      doc.addPage('a4', orientation);
      afterTableY = 20;
    }

    doc.setFontSize(8);
    doc.setFont('helvetica', 'italic');
    doc.text('Catatan Penting Pengawas:', 15, afterTableY);
    doc.text('1. Hadir 15 menit sebelum sesi ujian dimulai di Ruang Sekretariat / Panitia.', 15, afterTableY + 4);
    doc.text('2. Memeriksa kesiapan lembar soal & lembar jawaban, presensi siswa, dan tata tertib.', 15, afterTableY + 8);
    doc.text('3. Apabila berhalangan hadir karena sakit/tugas dinas, wajib mengonfirmasi panitia H-1 untuk penggantian.', 15, afterTableY + 12);

    // Signature
    const sigY = afterTableY + 21;
    const sigX = isLandscape ? 195 : 130;
    if (sigY + 26 < pageHeight) {
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text(`${teacherSlipCity}, ${examDateStr || '........................'}`, sigX, sigY - 5);
      doc.text(`Kepala ${config.schoolName},`, sigX, sigY);
      doc.setFont('helvetica', 'bold');
      doc.text(config.headmasterName, sigX, sigY + 18);
      doc.setFont('helvetica', 'normal');
      doc.text(`${headmasterIdLabel}. ${config.headmasterNip || '-'}`, sigX, sigY + 22);
    }
  });

  return doc;
}

export function generateTeacherSlipsPDF(
  config: ExamTimeConfig,
  teachers: Teacher[],
  slots: ExamScheduleSlot[],
  orientation: PaperOrientation = 'portrait'
): void {
  const doc = buildTeacherSlipsPDFDoc(config, teachers, slots, orientation);
  doc.save(`Slip_Jadwal_Pengawas_Semua_Guru_${config.schoolName.replace(/\s+/g, '_')}_${orientation}.pdf`);
}

/**
 * Format any session date string into formal Indonesian signature date without day name
 * Example: "Senin, 06 Jun 2026" -> "6 Juni 2026"
 *          "Selasa, 07 Jun 2026" -> "7 Juni 2026"
 *          "Rabu, 08 Jun 2026" -> "8 Juni 2026"
 */
export function formatFormalIndonesianDate(
  inputDateStr?: string,
  fallbackDate?: Date
): string {
  if (!inputDateStr || !inputDateStr.trim()) {
    if (fallbackDate && !isNaN(fallbackDate.getTime())) {
      return fallbackDate.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    }
    return '';
  }

  const clean = inputDateStr.trim();

  // 1. ISO format: YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const [y, m, d] = clean.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    if (!isNaN(dateObj.getTime())) {
      return dateObj.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    }
  }

  const monthMap: Record<string, string> = {
    jan: 'Januari', januari: 'Januari',
    feb: 'Februari', februari: 'Februari',
    mar: 'Maret', maret: 'Maret',
    apr: 'April', april: 'April',
    mei: 'Mei',
    jun: 'Juni', juni: 'Juni',
    jul: 'Juli', juli: 'Juli',
    agu: 'Agustus', ags: 'Agustus', agustus: 'Agustus',
    sep: 'September', september: 'September',
    okt: 'Oktober', oktober: 'Oktober',
    nov: 'November', november: 'November',
    des: 'Desember', desember: 'Desember',
  };

  // 2. Pattern with day number, month name, and 4-digit year (e.g. "Senin, 06 Jun 2026", "Sabtu, 06 Juni 2026", "6 Juni 2026")
  const wordMonthRegex = /(?:[A-Za-z]+,\s*)?(\b\d{1,2}\b)[\s\/\-]+([A-Za-z]+)[\s\/\-]+(\b\d{4}\b)/;
  const wordMatch = clean.match(wordMonthRegex);
  if (wordMatch) {
    const dayNum = parseInt(wordMatch[1], 10);
    const rawMonth = wordMatch[2].toLowerCase();
    const year = wordMatch[3];
    const monthName = monthMap[rawMonth] || (rawMonth.charAt(0).toUpperCase() + rawMonth.slice(1));
    return `${dayNum} ${monthName} ${year}`;
  }

  // 3. Pattern with numeric date: DD/MM/YYYY or DD-MM-YYYY
  const numDateRegex = /(?:[A-Za-z]+,\s*)?(\b\d{1,2}\b)[\s\/\-](\b\d{1,2}\b)[\s\/\-](\b\d{4}\b)/;
  const numMatch = clean.match(numDateRegex);
  if (numMatch) {
    const dayNum = parseInt(numMatch[1], 10);
    const mNum = parseInt(numMatch[2], 10);
    const year = numMatch[3];
    const months = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
    ];
    if (mNum >= 1 && mNum <= 12) {
      return `${dayNum} ${months[mNum - 1]} ${year}`;
    }
  }

  // 4. Try JS Date parsing
  try {
    const parsed = new Date(clean);
    if (!isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    }
  } catch {
    // ignore
  }

  // Fallback: strip leading day name (e.g., "Senin, ")
  return clean.replace(/^[A-Za-z]+,\s*/, '');
}

/**
 * Generate Berita Acara & Daftar Hadir Pengawas (Official Exam Documents)
 */
/**
 * Build Berita Acara & Daftar Hadir Pengawas Document
 */
export function buildAttendanceAndBAP_PDFDoc(
  config: ExamTimeConfig,
  slots: ExamScheduleSlot[],
  orientation: PaperOrientation = 'portrait'
): jsPDF {
  const isLandscape = orientation === 'landscape';
  const pageWidth = isLandscape ? 297 : 210;
  const pageHeight = isLandscape ? 210 : 297;

  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
  });

  // Group slots by date and session to generate BAP per room/session
  const uniqueSessions: { dateStr: string; sessionIndex: number; startTime: string; endTime: string; dayIndex: number }[] = [];
  slots.forEach((s) => {
    if (!uniqueSessions.some((u) => u.dateStr === s.dateStr && u.sessionIndex === s.sessionIndex)) {
      uniqueSessions.push({
        dateStr: s.dateStr,
        sessionIndex: s.sessionIndex,
        startTime: s.startTime,
        endTime: s.endTime,
        dayIndex: typeof s.dayIndex === 'number' ? s.dayIndex : 0,
      });
    }
  });

  // Sort sessions chronologically by dayIndex and sessionIndex
  uniqueSessions.sort((a, b) => {
    if (a.dayIndex !== b.dayIndex) return a.dayIndex - b.dayIndex;
    return a.sessionIndex - b.sessionIndex;
  });

  uniqueSessions.forEach((sess, idx) => {
    if (idx > 0) doc.addPage('a4', orientation);

    const sessionSlots = slots.filter(
      (s) => s.dateStr === sess.dateStr && s.sessionIndex === sess.sessionIndex
    );

    // Sort slots by room name (Ruang 01, Ruang 02...)
    sessionSlots.sort((a, b) => a.roomName.localeCompare(b.roomName, undefined, { numeric: true }));

    // Detect if this session requires 2 invigilators per room
    const hasTwoInvigilators =
      config.invigilatorsPerRoom === 2 ||
      sessionSlots.some((s) => Boolean(s.invigilator2Name && s.invigilator2Name !== '-'));

    // KOP Header with Logos & Kabupaten (Compact height ~36-40mm)
    const startTableY = drawOfficialLetterhead(doc, config, pageWidth, {
      documentTitle: 'DAFTAR HADIR PENGAWAS & BERITA ACARA UJIAN',
      documentSubtitle: `Hari/Tanggal: ${sess.dateStr} | Sesi ${sess.sessionIndex} (${sess.startTime} - ${sess.endTime} WIB)`,
      compact: true,
    });

    if (hasTwoInvigilators) {
      // 2 Pengawas per Ruang: Pengawas 1, TTD 1, Pengawas 2, TTD 2 (TANPA KELAS)
      const sigDots = isLandscape ? '..............................' : '...................';
      const rows = sessionSlots.map((s, sIdx) => [
        sIdx + 1,
        s.roomName,
        s.subjectName,
        s.invigilator1Name || '-',
        `${sIdx + 1}. ${sigDots}`,
        s.invigilator2Name || '-',
        `${sIdx + 1}. ${sigDots}`,
      ]);

      autoTable(doc, {
        startY: startTableY + 3,
        head: [['No', 'Ruang Ujian', 'Mata Pelajaran', 'Nama Pengawas 1', 'Tanda Tangan 1', 'Nama Pengawas 2', 'Tanda Tangan 2']],
        body: rows,
        theme: 'grid',
        margin: { left: 10, right: 10 },
        styles: {
          fontSize: isLandscape ? 8.5 : 7.8,
          cellPadding: { top: 2.5, bottom: 2.5, left: 2, right: 2 },
          minCellHeight: isLandscape ? 14 : 13,
          valign: 'middle',
          textColor: [15, 23, 42],
        },
        headStyles: {
          fillColor: [30, 41, 59],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          halign: 'center',
          valign: 'middle',
          minCellHeight: 8,
          fontSize: isLandscape ? 8.5 : 7.8,
        },
        columnStyles: isLandscape
          ? {
              0: { cellWidth: 9, halign: 'center' },
              1: { cellWidth: 23, halign: 'center', fontStyle: 'bold' },
              2: { cellWidth: 49 },
              3: { cellWidth: 48 },
              4: { cellWidth: 50, halign: 'left', valign: 'bottom', fontSize: 7.5 },
              5: { cellWidth: 48 },
              6: { cellWidth: 50, halign: 'left', valign: 'bottom', fontSize: 7.5 },
            }
          : {
              0: { cellWidth: 7, halign: 'center' },
              1: { cellWidth: 18, halign: 'center', fontStyle: 'bold' },
              2: { cellWidth: 31 },
              3: { cellWidth: 33 },
              4: { cellWidth: 34, halign: 'left', valign: 'bottom', fontSize: 7.2 },
              5: { cellWidth: 33 },
              6: { cellWidth: 34, halign: 'left', valign: 'bottom', fontSize: 7.2 },
            },
      });
    } else {
      // 1 Pengawas per Ruang: Nama Pengawas Ruang, Tanda Tangan (TANPA KELAS)
      const sigDots = isLandscape ? '......................................................' : '....................................';
      const rows = sessionSlots.map((s, sIdx) => [
        sIdx + 1,
        s.roomName,
        s.subjectName,
        s.invigilator1Name || '-',
        `${sIdx + 1}. ${sigDots}`,
      ]);

      autoTable(doc, {
        startY: startTableY + 3,
        head: [['No', 'Ruang Ujian', 'Mata Pelajaran', 'Nama Pengawas Ruang', 'Tanda Tangan']],
        body: rows,
        theme: 'grid',
        margin: { left: 10, right: 10 },
        styles: {
          fontSize: 8.5,
          cellPadding: { top: 2.5, bottom: 2.5, left: 2.2, right: 2.2 },
          minCellHeight: isLandscape ? 14 : 13,
          valign: 'middle',
          textColor: [15, 23, 42],
        },
        headStyles: {
          fillColor: [30, 41, 59],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          halign: 'center',
          valign: 'middle',
          minCellHeight: 8,
          fontSize: 8.5,
        },
        columnStyles: isLandscape
          ? {
              0: { cellWidth: 10, halign: 'center' },
              1: { cellWidth: 32, halign: 'center', fontStyle: 'bold' },
              2: { cellWidth: 69 },
              3: { cellWidth: 76 },
              4: { cellWidth: 90, halign: 'left', valign: 'bottom', fontSize: 8 },
            }
          : {
              0: { cellWidth: 9, halign: 'center' },
              1: { cellWidth: 25, halign: 'center', fontStyle: 'bold' },
              2: { cellWidth: 46 },
              3: { cellWidth: 52 },
              4: { cellWidth: 58, halign: 'left', valign: 'bottom', fontSize: 7.8 },
            },
      });
    }

    // @ts-expect-error jspdf-autotable
    const finalTableY = doc.lastAutoTable?.finalY || 140;

    // Check if Catatan Berita Acara & Signatures fit on current page cleanly
    let titleY = finalTableY + 8;
    const maxContentBottom = pageHeight - 18;
    if (titleY + 64 > maxContentBottom) {
      doc.addPage('a4', orientation);
      titleY = 20;
    }

    // 1. Heading CATATAN BERITA ACARA (Clearly spaced above the box)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);
    doc.text('CATATAN BERITA ACARA KEJADIAN PENTING:', 10, titleY);

    // 2. Kotak Catatan (Starts 5mm below heading text baseline, stroke only without opaque fill)
    const boxTop = titleY + 5;
    const boxHeight = isLandscape ? 19 : 22;
    const boxWidth = pageWidth - 20;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
    doc.roundedRect(10, boxTop, boxWidth, boxHeight, 1.5, 1.5, 'D');

    // 3. Kalimat Keterangan di Dalam Kotak (Clearly inside the box, 6mm below boxTop)
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      '(Catatan khusus bila ada lembar soal/LJK rusak atau kurang, siswa izin/sakit, pergantian pengawas, dll.)',
      14,
      boxTop + 6
    );

    // Ruang catatan tulisan tangan (garis putus-putus)
    doc.setDrawColor(226, 232, 240);
    doc.setLineDashPattern([1.5, 1.5], 0);
    doc.line(14, boxTop + 11.5, pageWidth - 14, boxTop + 11.5);
    doc.line(14, boxTop + 16, pageWidth - 14, boxTop + 16);
    doc.setLineDashPattern([], 0);

    // 4. Lembar Pengesahan: KETUA PANITIA di KIRI, PETUGAS / PANITIA PIKET di KANAN
    const sigY = boxTop + boxHeight + 8;
    const chairmanIdLabel = config.committeeChairmanIdType || 'NIP';

    // Tempat pengesahan BAP (manual atau fallback ke approvalCity / kabupaten)
    const bapCity = (config.bapCity && config.bapCity.trim())
      ? config.bapCity.trim()
      : (config.approvalCity && config.approvalCity.trim())
      ? config.approvalCity.trim()
      : config.kabupaten
      ? config.kabupaten.replace(/^(PEMERINTAH\s+|KABUPATEN\s+|KOTA\s+)/i, '').trim()
      : 'Sekolah';

    // Tanggal Lembar Pengesahan BAP:
    // SELALU disesuaikan secara dinamis dengan tanggal jadwal ujian sesi terkait:
    // Misalnya ujian di tanggal 7 maka lembar pengesahan di tanggal 7,
    // ujian di tanggal 8 maka tanggal lembar pengesahan 8, dan seterusnya.
    let dateFormatted = formatFormalIndonesianDate(sess.dateStr);

    // Fallback jika sess.dateStr kosong: hitung dari config.startDate + sess.dayIndex
    if (!dateFormatted && config.startDate) {
      try {
        const parts = config.startDate.split('-').map(Number);
        const baseDate = new Date(parts[0] || 2026, (parts[1] || 6) - 1, (parts[2] || 8) + (sess.dayIndex || 0));
        dateFormatted = formatFormalIndonesianDate('', baseDate);
      } catch {
        // ignore
      }
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);

    const leftSigX = isLandscape ? 32 : 25;
    const rightSigX = isLandscape ? 195 : 135;

    // SISI KIRI: Ketua Panitia Ujian
    doc.text('Mengetahui,', leftSigX, sigY);
    doc.text('Ketua Panitia Ujian,', leftSigX, sigY + 4.5);
    doc.setFont('helvetica', 'bold');
    doc.text(config.committeeChairmanName || 'Ketua Panitia Ujian', leftSigX, sigY + 21);
    doc.setFont('helvetica', 'normal');
    doc.text(`${chairmanIdLabel}. ${config.committeeChairmanNip || '-'}`, leftSigX, sigY + 25.5);

    // SISI KANAN: Petugas / Panitia Piket (menggunakan NIPPPK)
    doc.text(`${bapCity}, ${dateFormatted}`, rightSigX, sigY);
    doc.text('Petugas / Panitia Piket,', rightSigX, sigY + 4.5);
    doc.setFont('helvetica', 'bold');
    doc.text('( .................................................... )', rightSigX, sigY + 21);
    doc.setFont('helvetica', 'normal');
    doc.text('NIPPPK. ............................................', rightSigX, sigY + 25.5);
  });

  return doc;
}

export function generateAttendanceAndBAP_PDF(
  config: ExamTimeConfig,
  slots: ExamScheduleSlot[],
  orientation: PaperOrientation = 'portrait'
): void {
  const doc = buildAttendanceAndBAP_PDFDoc(config, slots, orientation);
  doc.save(`Daftar_Hadir_Pengawas_dan_BAP_${config.schoolName.replace(/\s+/g, '_')}_${orientation}.pdf`);
}

/**
 * Generate Comprehensive Multi-Sheet Excel Workbook
 */
export function generateComprehensiveExcel(
  config: ExamTimeConfig,
  slots: ExamScheduleSlot[],
  teachers: Teacher[],
  teacherStats: TeacherWorkloadStats[],
  classes: ClassRoom[],
  rooms: ExamRoom[]
): void {
  const wb = XLSX.utils.book_new();

  // Sheet 1: JADWAL UTAMA UJIAN (TANPA KELAS)
  const masterData = slots.map((s, idx) => ({
    No: idx + 1,
    'Hari & Tanggal': s.dateStr,
    Sesi: `Sesi ${s.sessionIndex}`,
    'Waktu Mulai': s.startTime,
    'Waktu Selesai': s.endTime,
    Ruang: s.roomName,
    'Mata Pelajaran': s.subjectName,
    'Jumlah Siswa': s.studentCount,
    'Pengawas 1': s.invigilator1Name || '-',
    'Pengawas 2': s.invigilator2Name || '-',
    Catatan: s.notes || '',
  }));
  const wsMaster = XLSX.utils.json_to_sheet(masterData);
  wsMaster['!cols'] = [
    { wch: 6 }, // No
    { wch: 22 }, // Hari & Tanggal
    { wch: 10 }, // Sesi
    { wch: 12 }, // Jam Mulai
    { wch: 12 }, // Jam Selesai
    { wch: 14 }, // Ruang
    { wch: 30 }, // Mapel
    { wch: 14 }, // Jml Siswa
    { wch: 32 }, // Pengawas 1
    { wch: 32 }, // Pengawas 2
    { wch: 20 }, // Catatan
  ];
  XLSX.utils.book_append_sheet(wb, wsMaster, 'Jadwal_Master_Ujian');

  // Sheet 2: REKAP BEBAN GURU & AUDIT
  const statsData = teacherStats.map((stat, idx) => ({
    No: idx + 1,
    'Nama Guru': stat.teacherName,
    NIP: stat.nip || '-',
    Kode: stat.code,
    'Total Sesi Mengawas': stat.totalSessions,
    'Total Durasi (Menit)': stat.totalDurationMinutes,
    'Total Jam (Jam:Menit)': `${Math.floor(stat.totalDurationMinutes / 60)}j ${stat.totalDurationMinutes % 60}m`,
    'Status Beban': stat.totalSessions === 0 ? 'Tidak Bertugas' : 'Sesuai Kuota',
    'Catatan Konflik Mapel': stat.hasSubjectConflictWarning ? 'ADA PERINGATAN MAPEL' : 'Aman',
    'Catatan Anti-Kelelahan': stat.hasConsecutiveWarning ? 'Mengawas Berurutan' : 'Normal',
  }));
  const wsStats = XLSX.utils.json_to_sheet(statsData);
  wsStats['!cols'] = [
    { wch: 6 },
    { wch: 32 },
    { wch: 24 },
    { wch: 8 },
    { wch: 20 },
    { wch: 20 },
    { wch: 22 },
    { wch: 16 },
    { wch: 24 },
    { wch: 24 },
  ];
  XLSX.utils.book_append_sheet(wb, wsStats, 'Rekap_Beban_Tugas_Guru');

  // Sheet 3: DATA GURU & MAPEL AMPU
  const teacherData = teachers.map((t, idx) => ({
    No: idx + 1,
    'Nama Guru': t.name,
    NIP: t.nip || '-',
    Kode: t.code,
    Gender: t.gender === 'L' ? 'Laki-laki' : 'Perempuan',
    No_HP: t.phone || '-',
    Email: t.email || '-',
    'Mata Pelajaran Diampu': t.subjects.join(', '),
    'Kelas Diajar': t.classesTaught.join(', '),
    'Status Aktif Mengawas': t.isAvailable ? 'Aktif' : 'Nonaktif',
  }));
  const wsTeachers = XLSX.utils.json_to_sheet(teacherData);
  wsTeachers['!cols'] = [
    { wch: 6 },
    { wch: 32 },
    { wch: 24 },
    { wch: 8 },
    { wch: 14 },
    { wch: 16 },
    { wch: 28 },
    { wch: 30 },
    { wch: 22 },
    { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(wb, wsTeachers, 'Master_Data_Guru');

  // Sheet 4: ALOKASI RUANG & KELAS
  const roomData = classes.map((cls, idx) => {
    const room = rooms[idx % rooms.length];
    return {
      No: idx + 1,
      'Nama Kelas': cls.name,
      Tingkat: `Kelas ${cls.grade}`,
      'Jumlah Siswa': cls.studentCount,
      'Ruang Ujian': room?.name || `Ruang ${idx + 1}`,
      Lokasi: room?.location || '-',
      Kapasitas: room?.capacity || 34,
    };
  });
  const wsRooms = XLSX.utils.json_to_sheet(roomData);
  wsRooms['!cols'] = [
    { wch: 6 },
    { wch: 14 },
    { wch: 12 },
    { wch: 14 },
    { wch: 16 },
    { wch: 24 },
    { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, wsRooms, 'Alokasi_Ruang_Siswa');

  // Sheet 5: LEMBAR PENGESAHAN RESMI (Kepala Sekolah Kiri, Ketua Panitia Kanan)
  const chairmanIdLabel = config.committeeChairmanIdType || 'NIP';
  const headmasterIdLabel = config.headmasterIdType || 'NIP';
  const city = (config.approvalCity && config.approvalCity.trim())
    ? config.approvalCity.trim()
    : (config.kabupaten ? config.kabupaten.replace(/^(PEMERINTAH\s+|KABUPATEN\s+|KOTA\s+)/i, '') : 'Sekolah');
  const examDateStr = (config.approvalDate && config.approvalDate.trim())
    ? (() => {
        try {
          const d = new Date(config.approvalDate.includes('T') ? config.approvalDate : `${config.approvalDate}T00:00:00`);
          return !isNaN(d.getTime())
            ? d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
            : config.approvalDate;
        } catch {
          return config.approvalDate;
        }
      })()
    : (config.startDate
        ? new Date(config.startDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
        : '');

  const pengesahanRows = [
    { A: 'LEMBAR PENGESAHAN JADWAL UJIAN DAN PENGAWAS RUANG' },
    { A: `${config.schoolName.toUpperCase()}` },
    { A: `Tahun Ajaran ${config.academicYear} - Semester ${config.semester} (${config.examType})` },
    { A: '' },
    { A: 'Jadwal dan pembagian tugas pengawas ujian ini telah diteliti, disetujui, dan disahkan untuk dilaksanakan dengan penuh tanggung jawab.' },
    { A: '' },
    {
      A: '',
      B: 'Mengetahui,',
      C: '',
      D: '',
      E: `Ditetapkan di: ${city}`,
    },
    {
      A: '',
      B: `Kepala ${config.schoolName},`,
      C: '',
      D: '',
      E: `Pada tanggal: ${examDateStr || '-'}`,
    },
    {
      A: '',
      B: '',
      C: '',
      D: '',
      E: 'Ketua Panitia Ujian,',
    },
    { A: '' },
    { A: '' },
    { A: '' },
    {
      A: '',
      B: config.headmasterName,
      C: '',
      D: '',
      E: config.committeeChairmanName,
    },
    {
      A: '',
      B: `${headmasterIdLabel}. ${config.headmasterNip || '-'}`,
      C: '',
      D: '',
      E: `${chairmanIdLabel}. ${config.committeeChairmanNip || '-'}`,
    },
  ];

  const wsPengesahan = XLSX.utils.json_to_sheet(pengesahanRows, { skipHeader: true });
  wsPengesahan['!cols'] = [
    { wch: 4 },
    { wch: 40 }, // Kolom Kiri: Kepala Sekolah
    { wch: 6 },
    { wch: 6 },
    { wch: 40 }, // Kolom Kanan: Ketua Panitia
  ];
  XLSX.utils.book_append_sheet(wb, wsPengesahan, 'Lembar_Pengesahan');

  // Write and download
  XLSX.writeFile(wb, `Jadwal_Ujian_Lengkap_${config.schoolName.replace(/\s+/g, '_')}_${config.academicYear.replace(/\//g, '-')}.xlsx`);
}

/**
 * Synchronize Schedule to Google Sheets via Google Sheets API v4
 */
export async function syncScheduleToGoogleSheets(
  accessToken: string,
  config: ExamTimeConfig,
  slots: ExamScheduleSlot[],
  teacherStats: TeacherWorkloadStats[]
): Promise<{ spreadsheetId: string; spreadsheetUrl: string }> {
  // 1. Create a new Spreadsheet
  const title = `Jadwal & Pengawas Ujian SMP - ${config.schoolName} (${config.semester} ${config.academicYear})`;
  
  const createResponse = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: {
        title,
      },
      sheets: [
        { properties: { title: 'Jadwal_Master_Ujian' } },
        { properties: { title: 'Rekap_Beban_Pengawas' } },
      ],
    }),
  });

  if (!createResponse.ok) {
    const errText = await createResponse.text();
    throw new Error(`Gagal membuat Google Spreadsheet: ${errText}`);
  }

  const sheetData = await createResponse.json();
  const spreadsheetId = sheetData.spreadsheetId;
  const spreadsheetUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;

  // 2. Prepare Master Rows
  const masterValues = [
    [`JADWAL PELAKSANAAN & DISTRIBUSI PENGAWAS UJIAN`],
    [config.schoolName, `Tahun Ajaran: ${config.academicYear}`, `Semester: ${config.semester}`],
    [],
    [
      'No',
      'Hari & Tanggal',
      'Sesi',
      'Waktu Mulai',
      'Waktu Selesai',
      'Ruang',
      'Mata Pelajaran',
      'Jumlah Siswa',
      'Pengawas 1',
      'Pengawas 2',
      'Catatan',
    ],
    ...slots.map((s, idx) => [
      idx + 1,
      s.dateStr,
      `Sesi ${s.sessionIndex}`,
      s.startTime,
      s.endTime,
      s.roomName,
      s.subjectName,
      s.studentCount,
      s.invigilator1Name || '-',
      s.invigilator2Name || '-',
      s.notes || '',
    ]),
  ];

  // 3. Prepare Stats Rows
  const statsValues = [
    [`REKAPITULASI BEBAN TUGAS PENGAWAS UJIAN GURU`],
    [config.schoolName, `Total Guru: ${teacherStats.length}`],
    [],
    [
      'No',
      'Nama Guru',
      'NIP',
      'Kode Guru',
      'Total Sesi',
      'Total Menit',
      'Status Beban',
      'Status Peringatan Mapel',
      'Status Anti-Kelelahan',
    ],
    ...teacherStats.map((st, idx) => [
      idx + 1,
      st.teacherName,
      st.nip || '-',
      st.code,
      st.totalSessions,
      st.totalDurationMinutes,
      st.totalSessions > 0 ? 'Aktif' : 'Nihil',
      st.hasSubjectConflictWarning ? 'Peringatan Mapel' : 'Aman',
      st.hasConsecutiveWarning ? 'Mengawas Berurutan' : 'Normal',
    ]),
  ];

  // 4. Batch update data to Google Sheets
  const updateResponse = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          {
            range: 'Jadwal_Master_Ujian!A1',
            values: masterValues,
          },
          {
            range: 'Rekap_Beban_Pengawas!A1',
            values: statsValues,
          },
        ],
      }),
    }
  );

  if (!updateResponse.ok) {
    const errText = await updateResponse.text();
    throw new Error(`Gagal mengisi data Google Sheets: ${errText}`);
  }

  return { spreadsheetId, spreadsheetUrl };
}

/**
 * Generate Student Exam Cards (Kartu Peserta Ujian Siswa) in PDF
 * Standard Kartu Ujian size ready to print & cut:
 * - Portrait A4 (210x297mm): 2 cols x 4 rows = 8 cards/page (94mm x 65mm each)
 * - Landscape A4 (297x210mm): 3 cols x 3 rows = 9 cards/page (90mm x 62mm each)
 */
export function buildExamCardsPDFDoc(
  config: ExamTimeConfig,
  students: Student[],
  _slots: ExamScheduleSlot[],
  filterClassId?: string,
  orientation: PaperOrientation = 'portrait'
): jsPDF {
  const targetStudents = filterClassId && filterClassId !== 'all'
    ? students.filter((s) => s.classId === filterClassId)
    : students;

  if (targetStudents.length === 0) {
    throw new Error('Tidak ada data siswa untuk dicetak kartu ujiannya.');
  }

  const isLandscape = orientation === 'landscape';
  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
  });

  const cols = isLandscape ? 3 : 2;
  const rows = isLandscape ? 3 : 4;
  const cardsPerPage = cols * rows; // 9 (landscape) or 8 (portrait)

  const cardWidth = isLandscape ? 90 : 94;
  const cardHeight = isLandscape ? 62 : 65;
  const marginX = isLandscape ? 8.5 : 8;
  const marginY = isLandscape ? 7 : 10;
  const gapX = isLandscape ? 5 : 6;
  const gapY = isLandscape ? 5 : 5.5;

  const pageWidth = isLandscape ? 297 : 210;
  const pageHeight = isLandscape ? 210 : 297;

  const city = (config.approvalCity && config.approvalCity.trim())
    ? config.approvalCity.trim()
    : config.kabupaten
    ? config.kabupaten.replace(/^(PEMERINTAH\s+|KABUPATEN\s+|KOTA\s+)/i, '').trim()
    : 'Batang Hari';

  const approvalDateText = formatFormalIndonesianDate(config.approvalDate || config.startDate);
  const headmasterIdLabel = config.headmasterIdType || 'NIP';

  const drawCutGuides = () => {
    doc.setDrawColor(180, 190, 204);
    doc.setLineWidth(0.2);
    doc.setLineDashPattern([1.5, 1.5], 0);
    // Vertical cut lines between columns
    for (let c = 1; c < cols; c++) {
      const cutX = marginX + c * cardWidth + (c - 0.5) * gapX;
      doc.line(cutX, 4, cutX, pageHeight - 4);
    }
    // Horizontal cut lines between rows
    for (let r = 1; r < rows; r++) {
      const cutY = marginY + r * cardHeight + (r - 0.5) * gapY;
      doc.line(4, cutY, pageWidth - 4, cutY);
    }
    doc.setLineDashPattern([], 0);
  };

  drawCutGuides();

  targetStudents.forEach((student, sIdx) => {
    const posOnPage = sIdx % cardsPerPage;

    if (sIdx > 0 && posOnPage === 0) {
      doc.addPage('a4', orientation);
      drawCutGuides();
    }

    const colIdx = posOnPage % cols;
    const rowIdx = Math.floor(posOnPage / cols);

    const startX = marginX + colIdx * (cardWidth + gapX);
    const startY = marginY + rowIdx * (cardHeight + gapY);

    // 1. Crisp Outer Card Border
    doc.setDrawColor(30, 41, 59); // Slate 800
    doc.setLineWidth(0.4);
    doc.roundedRect(startX, startY, cardWidth, cardHeight, 1.5, 1.5, 'S');

    // 2. Mini KOP Header
    const logoSize = isLandscape ? 8.5 : 9;
    if (config.leftLogoUrl) {
      embedLogoSafely(doc, config.leftLogoUrl, startX + 2.5, startY + 2.2, logoSize, logoSize);
    }
    if (config.rightLogoUrl) {
      embedLogoSafely(doc, config.rightLogoUrl, startX + cardWidth - logoSize - 2.5, startY + 2.2, logoSize, logoSize);
    }

    const cardCenterX = startX + cardWidth / 2;
    const maxHeaderW = cardWidth - 24;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.2);
    doc.setTextColor(51, 65, 85);
    const kabText = (config.kabupaten || 'KABUPATEN BATANG HARI').toUpperCase();
    doc.text(doc.splitTextToSize(kabText, maxHeaderW)[0] || kabText, cardCenterX, startY + 3.8, { align: 'center' });

    doc.setFontSize(4.9);
    const dinasText = (config.dinasPendidikan || 'DINAS PENDIDIKAN DAN KEBUDAYAN').toUpperCase();
    doc.text(doc.splitTextToSize(dinasText, maxHeaderW)[0] || dinasText, cardCenterX, startY + 6.1, { align: 'center' });

    doc.setFontSize(6.6);
    doc.setTextColor(15, 23, 42);
    const schoolText = config.schoolName.toUpperCase();
    doc.text(doc.splitTextToSize(schoolText, maxHeaderW)[0] || schoolText, cardCenterX, startY + 8.8, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(4.4);
    doc.setTextColor(100, 116, 139);
    const addrText =
      config.schoolAddress ||
      `NPSN: ${config.schoolNpsn} • Tahun Ajaran ${config.academicYear}`;
    doc.text(doc.splitTextToSize(addrText, maxHeaderW)[0] || addrText, cardCenterX, startY + 11.1, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.6);
    doc.setTextColor(55, 48, 163);
    const cardTitle = `KARTU PESERTA ${config.examType.toUpperCase()}`;
    doc.text(doc.splitTextToSize(cardTitle, maxHeaderW)[0] || cardTitle, cardCenterX, startY + 13.7, { align: 'center' });

    // Double Line below KOP
    const kopLineY = startY + 15.1;
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.45);
    doc.line(startX + 2.5, kopLineY, startX + cardWidth - 2.5, kopLineY);
    doc.setLineWidth(0.15);
    doc.line(startX + 2.5, kopLineY + 0.7, startX + cardWidth - 2.5, kopLineY + 0.7);

    // 3. Left Column: Pas Foto (2x3 cm proportional) + Room & Seat Highlight
    const leftColX = startX + 3;
    const photoY = startY + 17.5;
    const photoW = 19;
    const photoH = isLandscape ? 25 : 26.5;

    doc.setDrawColor(148, 163, 184);
    doc.setFillColor(248, 250, 252);
    doc.setLineWidth(0.3);
    doc.roundedRect(leftColX, photoY, photoW, photoH, 1, 1, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.5);
    doc.setTextColor(148, 163, 184);
    doc.text('PAS FOTO', leftColX + photoW / 2, photoY + photoH / 2 - 1, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5);
    doc.text('2 x 3 cm', leftColX + photoW / 2, photoY + photoH / 2 + 2.8, { align: 'center' });

    // Highlighted Room & Seat Box directly under photo
    const roomBoxY = photoY + photoH + 1.5;
    const roomBoxW = 22;
    const roomBoxH = cardHeight - (roomBoxY - startY) - 2.2;

    doc.setFillColor(238, 242, 255);
    doc.setDrawColor(165, 180, 252);
    doc.setLineWidth(0.3);
    doc.roundedRect(leftColX, roomBoxY, roomBoxW, roomBoxH, 1, 1, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(4.5);
    doc.setTextColor(67, 56, 202);
    doc.text('RUANG / MEJA', leftColX + roomBoxW / 2, roomBoxY + 3.4, { align: 'center' });

    doc.setFontSize(6.6);
    doc.setTextColor(30, 27, 75);
    const roomLabel = student.roomName || 'Ruang 01';
    doc.text(doc.splitTextToSize(roomLabel, roomBoxW - 2)[0] || roomLabel, leftColX + roomBoxW / 2, roomBoxY + 7.2, { align: 'center' });

    doc.setFontSize(6.2);
    doc.setTextColor(67, 56, 202);
    doc.text(`NO. ${String(student.seatNumber).padStart(2, '0')}`, leftColX + roomBoxW / 2, roomBoxY + 11.2, { align: 'center' });

    // 4. Right Column: Student Identity Table
    const infoX = startX + 27;
    const colonX = infoX + 15.5;
    const valX = colonX + 1.8;
    const maxValW = startX + cardWidth - 3 - valX;

    let infoY = startY + 19.8;
    const rowStep = isLandscape ? 4.3 : 4.6;

    const studentFields = [
      { label: 'Nama', val: student.name, bold: true },
      { label: 'NISN / NIS', val: `${student.nisn || '-'} / ${student.nis || '-'}`, bold: false },
      { label: 'Kelas / JK', val: `Kelas ${student.className} (${student.gender === 'P' ? 'P' : 'L'})`, bold: true },
      { label: 'Semester', val: `${config.semester} ${config.academicYear}`, bold: false },
    ];

    studentFields.forEach((field) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.4);
      doc.setTextColor(71, 85, 105);
      doc.text(field.label, infoX, infoY);
      doc.text(':', colonX, infoY);

      doc.setFont('helvetica', field.bold ? 'bold' : 'normal');
      doc.setFontSize(field.bold ? 5.8 : 5.4);
      doc.setTextColor(15, 23, 42);
      const fitted = doc.splitTextToSize(field.val, maxValW)[0] || field.val;
      doc.text(fitted, valX, infoY);
      infoY += rowStep;
    });

    // Divider above notes & signature
    const footerTopY = startY + (isLandscape ? 37.5 : 39.2);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(infoX, footerTopY, startX + cardWidth - 3, footerTopY);

    // 5. Mini Tata Tertib (Bottom-Middle) & Kepala Sekolah Signature (Bottom-Right)
    const notesY = footerTopY + 3.2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(4.7);
    doc.setTextColor(51, 65, 85);
    doc.text('Tata Tertib:', infoX, notesY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(4.3);
    doc.setTextColor(100, 116, 139);
    doc.text('1. Bawa kartu tiap sesi.', infoX, notesY + 3.2);
    doc.text('2. Duduk sesuai no. meja.', infoX, notesY + 6.1);
    doc.text('3. Hadir 15 mnt sblm ujian.', infoX, notesY + 9.0);
    doc.text('4. Seragam rapi & tertib.', infoX, notesY + 11.9);

    const sigX = startX + cardWidth - 33.5;
    const maxSigW = 31;
    const sigDateLine = approvalDateText ? `${city}, ${approvalDateText}` : city;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(4.7);
    doc.setTextColor(51, 65, 85);
    doc.text(doc.splitTextToSize(sigDateLine, maxSigW)[0] || sigDateLine, sigX, notesY);
    doc.text('Kepala Sekolah,', sigX, notesY + 3.1);

    const sigNameY = startY + cardHeight - 5.2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.0);
    doc.setTextColor(15, 23, 42);
    const hmName = doc.splitTextToSize(config.headmasterName || '-', maxSigW)[0] || config.headmasterName;
    doc.text(hmName, sigX, sigNameY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(4.4);
    doc.setTextColor(71, 85, 105);
    const nipText = `${headmasterIdLabel}. ${config.headmasterNip || '-'}`;
    doc.text(doc.splitTextToSize(nipText, maxSigW)[0] || nipText, sigX, sigNameY + 2.8);
  });

  return doc;
}

export function generateExamCardsPDF(
  config: ExamTimeConfig,
  students: Student[],
  slots: ExamScheduleSlot[],
  filterClassId?: string,
  orientation: PaperOrientation = 'portrait'
): void {
  const doc = buildExamCardsPDFDoc(config, students, slots, filterClassId, orientation);
  doc.save(`Kartu_Ujian_Siswa_${config.schoolName.replace(/\s+/g, '_')}_${filterClassId || 'Semua_Kelas'}_${orientation}.pdf`);
}

/**
 * Generate Single Student Exam Card PDF
 */
export function generateSingleStudentCardPDF(
  config: ExamTimeConfig,
  student: Student,
  slots: ExamScheduleSlot[],
  orientation: PaperOrientation = 'portrait'
): void {
  generateExamCardsPDF(config, [student], slots, undefined, orientation);
}

/**
 * Download sample import templates (.xlsx)
 */
export function downloadTemplateXLSX(type: 'teachers' | 'rooms' | 'classes' | 'subjects' | 'students'): void {
  const wb = XLSX.utils.book_new();

  if (type === 'teachers') {
    const sampleData = [
      {
        'Nama Lengkap & Gelar': 'Drs. Bambang Sudarsono, M.Pd.',
        NIP: '19680315 199303 1 004',
        'Kode Singkatan': 'BMB',
        Gender: 'L',
        'No WhatsApp': '081234567801',
        Email: 'bambang@sekolah.sch.id',
        'Mapel Diampu (Pisahkan koma)': 'Bahasa Indonesia, Seni Budaya',
        'Kelas Ajar (Pisahkan koma)': 'VII-A, VII-B, VIII-A',
        'Max Sesi Per Hari': 2,
        'Status Aktif (Y/T)': 'Y',
      },
      {
        'Nama Lengkap & Gelar': 'Sri Wahyuni, S.Pd., M.Si.',
        NIP: '19750820 200012 2 002',
        'Kode Singkatan': 'SRI',
        Gender: 'P',
        'No WhatsApp': '081234567802',
        Email: 'sri@sekolah.sch.id',
        'Mapel Diampu (Pisahkan koma)': 'Matematika, IPA',
        'Kelas Ajar (Pisahkan koma)': 'VII-B, VII-C, IX-A',
        'Max Sesi Per Hari': 2,
        'Status Aktif (Y/T)': 'Y',
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleData);
    XLSX.utils.book_append_sheet(wb, ws, 'Template_Guru');
    XLSX.writeFile(wb, 'Template_Impor_Guru_SMP.xlsx');
  } else if (type === 'rooms') {
    const sampleData = [
      { 'Nama Ruang': 'Ruang 01', Kode: 'R-01', Kapasitas: 34, Lokasi: 'Gedung A - Lt. 1', 'Status Aktif (Y/T)': 'Y' },
      { 'Nama Ruang': 'Ruang 02', Kode: 'R-02', Kapasitas: 34, Lokasi: 'Gedung A - Lt. 1', 'Status Aktif (Y/T)': 'Y' },
      { 'Nama Ruang': 'Lab Komputer 1', Kode: 'LAB-1', Kapasitas: 36, Lokasi: 'Gedung B - Lt. 2', 'Status Aktif (Y/T)': 'Y' },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleData);
    XLSX.utils.book_append_sheet(wb, ws, 'Template_Ruang');
    XLSX.writeFile(wb, 'Template_Impor_Ruang_Ujian_SMP.xlsx');
  } else if (type === 'classes') {
    const sampleData = [
      { 'Nama Kelas': 'VII-A', Tingkat: 7, 'Jumlah Siswa': 32 },
      { 'Nama Kelas': 'VII-B', Tingkat: 7, 'Jumlah Siswa': 32 },
      { 'Nama Kelas': 'VIII-A', Tingkat: 8, 'Jumlah Siswa': 32 },
      { 'Nama Kelas': 'IX-A', Tingkat: 9, 'Jumlah Siswa': 32 },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleData);
    XLSX.utils.book_append_sheet(wb, ws, 'Template_Kelas');
    XLSX.writeFile(wb, 'Template_Impor_Kelas_SMP.xlsx');
  } else if (type === 'subjects') {
    const sampleData = [
      { 'Nama Mata Pelajaran': 'Bahasa Indonesia', Kode: 'BIN', Kategori: 'Bahasa', 'Durasi Menit': 90, 'Tingkat (7/8/9/all)': 'all' },
      { 'Nama Mata Pelajaran': 'Matematika', Kode: 'MTK', Kategori: 'MIPA', 'Durasi Menit': 90, 'Tingkat (7/8/9/all)': 'all' },
      { 'Nama Mata Pelajaran': 'Ilmu Pengetahuan Alam (IPA)', Kode: 'IPA', Kategori: 'MIPA', 'Durasi Menit': 90, 'Tingkat (7/8/9/all)': 'all' },
      { 'Nama Mata Pelajaran': 'Bahasa Inggris', Kode: 'BIG', Kategori: 'Bahasa', 'Durasi Menit': 90, 'Tingkat (7/8/9/all)': 'all' },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleData);
    XLSX.utils.book_append_sheet(wb, ws, 'Template_Mapel');
    XLSX.writeFile(wb, 'Template_Impor_Mapel_SMP.xlsx');
  } else if (type === 'students') {
    const sampleData = [
      { 'Nama Lengkap': 'Aditya Pratama Putra', NISN: '0078123451', NIS: '25267001', Kelas: 'VII-A', Ruang: 'Ruang 01', 'Nomor Kursi': 1, Gender: 'L' },
      { 'Nama Lengkap': 'Aisyah Nur Ramadhani', NISN: '0078123452', NIS: '25267002', Kelas: 'VII-A', Ruang: 'Ruang 01', 'Nomor Kursi': 2, Gender: 'P' },
      { 'Nama Lengkap': 'Bagas Satria Wibowo', NISN: '0088123453', NIS: '25268001', Kelas: 'VIII-A', Ruang: 'Ruang 04', 'Nomor Kursi': 1, Gender: 'L' },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleData);
    XLSX.utils.book_append_sheet(wb, ws, 'Template_Siswa');
    XLSX.writeFile(wb, 'Template_Impor_Data_Siswa_SMP.xlsx');
  }
}

/**
 * Export Teacher Master Data to XLSX
 */
export function exportTeachersToXLSX(teachers: Teacher[], schoolName: string): void {
  const wb = XLSX.utils.book_new();
  const data = teachers.map((t, idx) => ({
    No: idx + 1,
    'Nama Lengkap & Gelar': t.name,
    NIP: t.nip || '-',
    'Kode Singkatan': t.code,
    Gender: t.gender,
    'No WhatsApp': t.phone,
    Email: t.email,
    'Mapel Diampu (Pisahkan koma)': t.subjects.join(', '),
    'Kelas Ajar (Pisahkan koma)': t.classesTaught.join(', '),
    'Max Sesi Per Hari': t.maxSessionsPerDay,
    'Status Aktif (Y/T)': t.isAvailable ? 'Y' : 'T',
  }));

  const ws = XLSX.utils.json_to_sheet(data);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 32 },
    { wch: 24 },
    { wch: 16 },
    { wch: 10 },
    { wch: 18 },
    { wch: 28 },
    { wch: 35 },
    { wch: 25 },
    { wch: 18 },
    { wch: 16 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Data_Guru');
  XLSX.writeFile(wb, `Data_Guru_${schoolName.replace(/\s+/g, '_')}.xlsx`);
}

/**
 * Export Student Master Data to XLSX
 */
export function exportStudentsToXLSX(students: Student[], schoolName: string): void {
  const wb = XLSX.utils.book_new();
  const data = students.map((s, idx) => ({
    No: idx + 1,
    'Nama Lengkap': s.name,
    NISN: s.nisn || '-',
    NIS: s.nis || '-',
    Kelas: s.className,
    'Ruang Ujian': s.roomName || 'Ruang 01',
    'Nomor Kursi': s.seatNumber,
    'Jenis Kelamin': s.gender === 'P' ? 'Perempuan (P)' : 'Laki-Laki (L)',
  }));

  const ws = XLSX.utils.json_to_sheet(data);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 32 },
    { wch: 18 },
    { wch: 16 },
    { wch: 14 },
    { wch: 18 },
    { wch: 14 },
    { wch: 20 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Data_Siswa');
  XLSX.writeFile(wb, `Data_Siswa_${schoolName.replace(/\s+/g, '_')}.xlsx`);
}

/**
 * Build Daftar Hadir Peserta Ujian & Denah Duduk per Ruangan PDF Document
 */
export function buildRoomAttendancePDFDoc(
  config: ExamTimeConfig,
  students: Student[],
  roomName?: string,
  orientation: PaperOrientation = 'portrait'
): jsPDF {
  const isLandscape = orientation === 'landscape';
  const pageWidth = isLandscape ? 297 : 210;
  const pageHeight = isLandscape ? 210 : 297;

  const targetRoomNames = roomName
    ? [roomName]
    : Array.from(new Set(students.map((s) => s.roomName || 'Ruang 01'))).sort((a, b) =>
        a.localeCompare(b, undefined, { numeric: true })
      );

  if (targetRoomNames.length === 0) {
    throw new Error('Tidak ada ruangan/siswa untuk dibuat daftar hadirnya.');
  }

  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
  });

  targetRoomNames.forEach((rmName, rIdx) => {
    const roomStudents = students
      .filter((s) => (s.roomName || 'Ruang 01') === rmName)
      .sort((a, b) => a.seatNumber - b.seatNumber);

    if (roomStudents.length === 0) {
      if (targetRoomNames.length === 1) {
        throw new Error(`Tidak ada peserta ujian di ${rmName}`);
      }
      return;
    }

    if (rIdx > 0) doc.addPage('a4', orientation);

    // KOP SURAT
    const startTableY = drawOfficialLetterhead(doc, config, pageWidth, {
      documentTitle: `DAFTAR HADIR & DENAH PESERTA UJIAN`,
      documentSubtitle: `Tahun Ajaran ${config.academicYear} • Semester ${config.semester} • ${config.examType}`,
      compact: true,
    });

    // Sub Header Details
    const subHeaderY = startTableY + 3;
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 41, 59);
    doc.text(`RUANG UJIAN: ${rmName.toUpperCase()}`, 15, subHeaderY);
    doc.setFont('helvetica', 'normal');
    doc.text(
      `Total Peserta: ${roomStudents.length} Siswa (L: ${roomStudents.filter((s) => s.gender === 'L').length}, P: ${roomStudents.filter((s) => s.gender === 'P').length})`,
      pageWidth - 15,
      subHeaderY,
      { align: 'right' }
    );

    const stuSigDots = isLandscape ? '..............................' : '....................';
    const tableRows = roomStudents.map((s) => [
      s.seatNumber,
      s.name,
      s.nisn || '-',
      s.gender === 'P' ? 'P' : 'L',
      s.className,
      s.seatNumber % 2 === 1 ? `${s.seatNumber}. ${stuSigDots}` : '',
      s.seatNumber % 2 === 0 ? `${s.seatNumber}. ${stuSigDots}` : '',
    ]);

    autoTable(doc, {
      startY: subHeaderY + 4,
      margin: { left: 10, right: 10 },
      head: [[
        'No. Meja',
        'Nama Lengkap Siswa',
        'NISN',
        'L/P',
        'Kelas',
        'Tanda Tangan (Ganjil)',
        'Tanda Tangan (Genap)',
      ]],
      body: tableRows,
      theme: 'grid',
      styles: {
        fontSize: 8.2,
        cellPadding: { top: 2, bottom: 2, left: 2, right: 2 },
        minCellHeight: 9.5,
        valign: 'middle',
      },
      headStyles: {
        fillColor: [49, 46, 129], // Indigo 900
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center',
        valign: 'middle',
        minCellHeight: 8,
      },
      columnStyles: isLandscape
        ? {
            0: { cellWidth: 18, halign: 'center' },
            1: { cellWidth: 78 },
            2: { cellWidth: 33, halign: 'center' },
            3: { cellWidth: 14, halign: 'center' },
            4: { cellWidth: 24, halign: 'center' },
            5: { cellWidth: 55, valign: 'bottom', fontSize: 7.5 },
            6: { cellWidth: 55, valign: 'bottom', fontSize: 7.5 },
          }
        : {
            0: { cellWidth: 13, halign: 'center' },
            1: { cellWidth: 55 },
            2: { cellWidth: 25, halign: 'center' },
            3: { cellWidth: 10, halign: 'center' },
            4: { cellWidth: 17, halign: 'center' },
            5: { cellWidth: 35, valign: 'bottom', fontSize: 7.2 },
            6: { cellWidth: 35, valign: 'bottom', fontSize: 7.2 },
          },
    });

    // @ts-expect-error jspdf-autotable adds lastAutoTable to doc
    let finalY = (doc.lastAutoTable?.finalY || 180) + 10;
    if (finalY + 30 > pageHeight - 10) {
      doc.addPage('a4', orientation);
      finalY = 22;
    }

    const leftSigX = isLandscape ? 40 : 30;
    const rightSigX = isLandscape ? 200 : 130;
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(`Pengawas 1,`, leftSigX, finalY);
    doc.text(`(....................................................)`, leftSigX, finalY + 20);
    doc.text(`NIP. `, leftSigX, finalY + 25);

    doc.text(`Pengawas 2,`, rightSigX, finalY);
    doc.text(`(....................................................)`, rightSigX, finalY + 20);
    doc.text(`NIP. `, rightSigX, finalY + 25);
  });

  return doc;
}

/**
 * Generate Daftar Hadir Peserta Ujian & Denah Duduk per Ruangan PDF
 */
export function generateRoomAttendancePDF(
  config: ExamTimeConfig,
  students: Student[],
  roomName?: string,
  orientation: PaperOrientation = 'portrait'
): void {
  const doc = buildRoomAttendancePDFDoc(config, students, roomName, orientation);
  const safeRoom = roomName ? roomName.replace(/\s+/g, '_') : 'Semua_Ruang';
  doc.save(`Daftar_Hadir_${safeRoom}_${config.schoolName.replace(/\s+/g, '_')}_${orientation}.pdf`);
}


