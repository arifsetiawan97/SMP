import React, { useState } from 'react';
import {
  Calendar,
  Users,
  Building2,
  Bell,
  Sparkles,
  GraduationCap,
  FileSpreadsheet,
  FileSignature,
  Settings,
  Menu,
  X,
} from 'lucide-react';
import { ExamTimeConfig } from '../types';

export type AppTab =
  | 'schedule'
  | 'generator'
  | 'workload'
  | 'master'
  | 'cards'
  | 'approval'
  | 'export'
  | 'notifications'
  | 'settings';

interface AppShellProps {
  config: ExamTimeConfig;
  slotsCount: number;
  teachersCount: number;
  unreadNotifsCount: number;
  fairnessScore: number;
  hasConflicts: boolean;
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  openGoogleSheetsModal: () => void;
  children: React.ReactNode;
}

const TAB_LABELS: Record<AppTab, string> = {
  schedule: 'Jadwal & Pengawas',
  generator: 'Generator & Waktu',
  workload: 'Beban Tugas Guru',
  master: 'Data Master',
  cards: 'Kartu Ujian Siswa',
  approval: 'Lembar Pengesahan',
  export: 'Unduh, Cetak & Ekspor',
  notifications: 'Notifikasi Civitas',
  settings: 'Pengaturan',
};

export const Header: React.FC<AppShellProps> = ({
  config,
  slotsCount,
  teachersCount,
  unreadNotifsCount,
  fairnessScore,
  hasConflicts,
  activeTab,
  setActiveTab,
  openGoogleSheetsModal,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navGroups: {
    groupTitle: string;
    items: {
      id: AppTab;
      domId: string;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      count?: number;
    }[];
  }[] = [
    {
      groupTitle: 'Penjadwalan',
      items: [
        {
          id: 'schedule',
          domId: 'nav-tab-schedule',
          label: 'Jadwal & Pengawas',
          icon: Calendar,
          count: slotsCount > 0 ? slotsCount : undefined,
        },
        {
          id: 'generator',
          domId: 'nav-tab-generator',
          label: 'Generator & Waktu',
          icon: Sparkles,
        },
        {
          id: 'workload',
          domId: 'nav-tab-workload',
          label: 'Beban Tugas Guru',
          icon: Users,
        },
      ],
    },
    {
      groupTitle: 'Data & Dokumen',
      items: [
        {
          id: 'master',
          domId: 'nav-tab-master',
          label: 'Data Master',
          icon: Building2,
        },
        {
          id: 'cards',
          domId: 'nav-tab-cards',
          label: 'Kartu Ujian Siswa',
          icon: GraduationCap,
        },
        {
          id: 'approval',
          domId: 'nav-tab-approval',
          label: 'Lembar Pengesahan',
          icon: FileSignature,
        },
      ],
    },
    {
      groupTitle: 'Laporan & Sistem',
      items: [
        {
          id: 'export',
          domId: 'nav-tab-export',
          label: 'Unduh & Cetak PDF',
          icon: FileSpreadsheet,
        },
        {
          id: 'notifications',
          domId: 'nav-tab-notifications',
          label: 'Notifikasi Civitas',
          icon: Bell,
          count: unreadNotifsCount > 0 ? unreadNotifsCount : undefined,
        },
        {
          id: 'settings',
          domId: 'nav-tab-settings',
          label: 'Pengaturan',
          icon: Settings,
        },
      ],
    },
  ];

  const handleSelectTab = (tab: AppTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-slate-900 text-slate-200 select-none">
      {/* Sidebar Brand Zone */}
      <div className="h-14 px-4 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-xs shrink-0 overflow-hidden">
            {config.rightLogoUrl ? (
              <img
                src={config.rightLogoUrl}
                alt={config.schoolName}
                className="w-full h-full object-contain bg-white p-0.5"
              />
            ) : (
              <span>SMP</span>
            )}
          </div>
          <div className="min-w-0">
            <span className="font-bold text-sm text-white block truncate leading-tight">
              {config.schoolName}
            </span>
            <span className="text-[11px] text-slate-400 block truncate">
              {config.semester} {config.academicYear}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          aria-label="Tutup Menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Grouped Vertical Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Menu Utama Aplikasi">
        {navGroups.map((group) => (
          <div key={group.groupTitle} className="space-y-1">
            <div className="px-2.5 text-[11px] font-semibold text-slate-400 tracking-wide">
              {group.groupTitle}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    id={item.domId}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-indigo-600 text-white font-semibold'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.count !== undefined && (
                      <span
                        className={`text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded ${
                          isActive
                            ? 'bg-indigo-700 text-indigo-100'
                            : item.id === 'notifications'
                            ? 'bg-rose-600 text-white'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Compact School Summary */}
      <div className="p-3 border-t border-slate-800 text-[11px] text-slate-400 space-y-1 shrink-0">
        <div className="font-semibold text-slate-200 truncate">{config.examType}</div>
        <div className="font-mono tabular-nums">
          NPSN {config.schoolNpsn} · {config.startTime} WIB
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-100/70 text-slate-900 flex">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen border-r border-slate-800">
        <SidebarContent />
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] h-full z-10 shadow-2xl">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Right App Viewport Column */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Compact App Top Bar */}
        <header className="h-14 bg-white border-b border-slate-200 sticky top-0 z-30 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Buka Menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 font-medium whitespace-nowrap">
                Aplikasi Ujian
              </span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <h1 className="font-bold text-slate-900 truncate whitespace-nowrap">
                {TAB_LABELS[activeTab]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="hidden md:flex items-center gap-2 text-xs text-slate-600 tabular-nums whitespace-nowrap">
              <span>
                <strong className="text-slate-900 font-mono">{slotsCount}</strong> Sesi
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span>
                <strong className="text-slate-900 font-mono">{teachersCount}</strong> Pengawas
              </span>
              {slotsCount > 0 && (
                <>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className={hasConflicts ? 'text-amber-700 font-semibold' : 'text-emerald-700 font-semibold'}>
                    Pemerataan <span className="font-mono">{fairnessScore}%</span>
                  </span>
                </>
              )}
            </div>

            <button
              id="header-sync-sheets-btn"
              type="button"
              onClick={openGoogleSheetsModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
              <span>Cetak & Ekspor</span>
            </button>
          </div>
        </header>

        {/* Main App Content Viewport */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-5">
          {children}
        </main>
      </div>
    </div>
  );
};
