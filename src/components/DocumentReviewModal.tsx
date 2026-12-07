import React, { useEffect, useRef, useState } from 'react';
import type { jsPDF } from 'jspdf';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  X,
  Printer,
  Download,
  Eye,
  FileText,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from 'lucide-react';
import { PaperOrientation } from '../services/exportService';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface RenderedPdfPage {
  pageNumber: number;
  width: number;
  height: number;
  imageUrl: string;
}

interface DocumentReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  doc: jsPDF | null;
  fileName: string;
  orientation?: PaperOrientation;
  onChangeOrientation?: (orientation: PaperOrientation) => void;
  onDownloaded?: () => void;
}

export const DocumentReviewModal: React.FC<DocumentReviewModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  doc,
  fileName,
  orientation,
  onChangeOrientation,
  onDownloaded,
}) => {
  const [renderedPages, setRenderedPages] = useState<RenderedPdfPage[]>([]);
  const [isRendering, setIsRendering] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [pageCount, setPageCount] = useState<number>(1);
  const [zoomPercent, setZoomPercent] = useState<number>(100);
  const printFrameRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!isOpen || !doc) {
      setRenderedPages([]);
      setRenderError(null);
      return;
    }

    let isCancelled = false;

    const renderPdfToImages = async () => {
      setIsRendering(true);
      setRenderError(null);
      setRenderedPages([]);

      try {
        const arrayBuffer = doc.output('arraybuffer');
        const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
        const pdfDoc = await loadingTask.promise;

        if (isCancelled) return;
        setPageCount(pdfDoc.numPages);

        const pages: RenderedPdfPage[] = [];
        const renderScale = 2.0;

        for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
          if (isCancelled) return;
          const page = await pdfDoc.getPage(pageNum);
          const viewport = page.getViewport({ scale: renderScale });

          const canvas = document.createElement('canvas');
          const context = canvas.getContext('2d');
          if (!context) {
            throw new Error('Canvas 2D context tidak tersedia.');
          }

          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);

          await page.render({
            canvasContext: context,
            viewport,
            canvas,
          }).promise;

          const imageUrl = canvas.toDataURL('image/png');
          pages.push({
            pageNumber: pageNum,
            width: Math.floor(viewport.width / renderScale),
            height: Math.floor(viewport.height / renderScale),
            imageUrl,
          });
        }

        if (!isCancelled) {
          setRenderedPages(pages);
        }
      } catch (err: any) {
        console.error('Gagal merender pratinjau PDF:', err);
        if (!isCancelled) {
          setRenderError(
            err?.message || 'Terjadi kendala saat menyiapkan pratinjau halaman PDF.'
          );
        }
      } finally {
        if (!isCancelled) {
          setIsRendering(false);
        }
      }
    };

    renderPdfToImages();

    return () => {
      isCancelled = true;
    };
  }, [isOpen, doc]);

  if (!isOpen) return null;

  const handlePrint = () => {
    if (renderedPages.length === 0) return;
    const frame = printFrameRef.current;
    if (!frame) return;

    const oriCss = orientation === 'landscape' ? 'A4 landscape' : 'A4 portrait';
    const pagesHtml = renderedPages
      .map(
        (p) =>
          `<div class="print-page"><img src="${p.imageUrl}" alt="Halaman ${p.pageNumber}" /></div>`
      )
      .join('');

    const html = `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${title}</title>
    <style>
      @page { size: ${oriCss}; margin: 0; }
      html, body { margin: 0; padding: 0; background: #fff; }
      .print-page {
        width: 100%;
        page-break-after: always;
        break-after: page;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .print-page:last-child {
        page-break-after: auto;
        break-after: auto;
      }
      img {
        display: block;
        width: 100%;
        height: auto;
      }
    </style>
  </head>
  <body>${pagesHtml}</body>
</html>`;

    const frameDoc = frame.contentDocument || frame.contentWindow?.document;
    if (!frameDoc) return;

    frameDoc.open();
    frameDoc.write(html);
    frameDoc.close();

    setTimeout(() => {
      try {
        frame.contentWindow?.focus();
        frame.contentWindow?.print();
      } catch (err) {
        console.error('Gagal mencetak dokumen:', err);
      }
    }, 300);
  };

  const handleDownload = () => {
    if (!doc) return;
    try {
      doc.save(fileName);
      setDownloadSuccess(true);
      if (onDownloaded) onDownloaded();
      setTimeout(() => setDownloadSuccess(false), 3500);
    } catch (err) {
      console.error('Gagal mengunduh dokumen:', err);
    }
  };

  const orientationLabel =
    orientation === 'landscape' ? 'Lanskap' : orientation === 'portrait' ? 'Potret' : '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/70 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl h-[92vh] flex flex-col overflow-hidden">
        {/* Header Bar */}
        <div className="px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-600/30 border border-blue-400/40 flex items-center justify-center text-blue-300 shrink-0">
              <Eye className="w-5 h-5 text-blue-300" />
            </div>
            <div className="truncate">
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-white text-base truncate">{title}</h3>
                <span className="text-[11px] font-mono tabular-nums font-bold px-2 py-0.5 rounded bg-blue-500/30 text-blue-200 border border-blue-400/30 shrink-0">
                  {pageCount} Halaman
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate mt-0.5">
                {subtitle || 'Periksa tata letak, data pengawas, dan tanda tangan sebelum mencetak atau mengunduh'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {/* Zoom Controls */}
            <div className="hidden sm:flex items-center bg-slate-800 p-0.5 rounded-lg border border-slate-700 text-[11px]">
              <button
                type="button"
                onClick={() => setZoomPercent((z) => Math.max(60, z - 15))}
                className="p-1 text-slate-300 hover:text-white cursor-pointer"
                title="Perkecil Tampilan"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="px-1.5 font-mono tabular-nums text-slate-200 font-semibold">
                {zoomPercent}%
              </span>
              <button
                type="button"
                onClick={() => setZoomPercent((z) => Math.min(160, z + 15))}
                className="p-1 text-slate-300 hover:text-white cursor-pointer"
                title="Perbesar Tampilan"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              {zoomPercent !== 100 && (
                <button
                  type="button"
                  onClick={() => setZoomPercent(100)}
                  className="p-1 text-slate-400 hover:text-white cursor-pointer"
                  title="Reset Zoom 100%"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Orientation Toggle: Potret / Lanskap */}
            {onChangeOrientation && (
              <div
                className="flex items-center bg-slate-800 p-0.5 rounded-lg border border-slate-700"
                role="group"
                aria-label="Orientasi Kertas"
              >
                <button
                  type="button"
                  onClick={() => onChangeOrientation('portrait')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                    orientation !== 'landscape'
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Potret
                </button>
                <button
                  type="button"
                  onClick={() => onChangeOrientation('landscape')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                    orientation === 'landscape'
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Lanskap
                </button>
              </div>
            )}

            {/* Print Button */}
            <button
              type="button"
              onClick={handlePrint}
              disabled={renderedPages.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white transition-colors border border-slate-700 disabled:opacity-50 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-blue-400" />
              <span>Cetak</span>
            </button>

            {/* Download Button */}
            <button
              type="button"
              onClick={handleDownload}
              disabled={!doc}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-bold text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {downloadSuccess ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                  <span>Tersimpan!</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh PDF</span>
                </>
              )}
            </button>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Tutup Pratinjau"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body: Canvas-rendered PDF Pages */}
        <div className="flex-1 bg-slate-200/80 p-4 sm:p-6 overflow-y-auto">
          {isRendering ? (
            <div className="w-full h-full flex flex-col items-center justify-center text-slate-600 gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
              <p className="text-sm font-medium">Menyiapkan pratinjau halaman dokumen...</p>
            </div>
          ) : renderError ? (
            <div className="w-full h-full flex flex-col items-center justify-center text-center p-6 gap-3">
              <AlertCircle className="w-10 h-10 text-rose-500" />
              <div className="max-w-md space-y-1">
                <p className="text-sm font-bold text-slate-900">Gagal Menampilkan Pratinjau</p>
                <p className="text-xs text-slate-600">{renderError}</p>
              </div>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Unduh PDF Langsung</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-5">
              {renderedPages.map((page) => (
                <div
                  key={page.pageNumber}
                  className="bg-white shadow-lg border border-slate-300 rounded-sm overflow-hidden transition-all"
                  style={{
                    width: `${Math.round((page.width * zoomPercent) / 100)}px`,
                    maxWidth: '100%',
                  }}
                >
                  <div className="px-3 py-1 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-[10px] font-mono text-slate-500">
                    <span>
                      Halaman {page.pageNumber} dari {pageCount}
                    </span>
                    <span>A4 {orientationLabel}</span>
                  </div>
                  <img
                    src={page.imageUrl}
                    alt={`${title} - Halaman ${page.pageNumber}`}
                    className="w-full h-auto block"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Hidden Same-Origin Iframe for Clean Printing */}
        <iframe
          ref={printFrameRef}
          title="Print Document Frame"
          className="hidden"
          aria-hidden="true"
        />

        {/* Bottom Status & Quick Action Bar */}
        <div className="px-5 py-2.5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 shrink-0">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="font-mono text-[11px] text-slate-700 truncate max-w-xs sm:max-w-md">
              {fileName}
            </span>
          </div>

          <div className="flex items-center gap-4 text-[11px]">
            <span className="flex items-center gap-1 text-slate-500">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Format Siap Cetak (A4{orientationLabel ? ` • ${orientationLabel}` : ''})
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1 rounded-md text-slate-600 hover:bg-slate-100 font-medium cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="px-3 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-semibold cursor-pointer"
              >
                Unduh PDF
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
