import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  Clock,
  Calendar,
  ShieldCheck,
  UserCheck,
  RefreshCw,
  Layers,
  Plus,
  Trash2,
  Check,
  Table as TableIcon,
  LayoutGrid,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';
import {
  ExamTimeConfig,
  Teacher,
  ExamRoom,
  ClassRoom,
  Subject,
  DailyExamSubjectPlan,
  ExamScheduleSlot,
} from '../types';
import { calculateSessionTimes, generateExamDates } from '../services/scheduleAlgorithm';

interface AutoSchedulerSettingsProps {
  config: ExamTimeConfig;
  setConfig: React.Dispatch<React.SetStateAction<ExamTimeConfig>>;
  teachers: Teacher[];
  rooms: ExamRoom[];
  classes: ClassRoom[];
  subjects: Subject[];
  onGenerate: () => void;
  isGenerating: boolean;
  slotsCount: number;
  slots?: ExamScheduleSlot[];
  onNavigateToSettings?: () => void;
  onNavigateToApproval?: () => void;
  onNavigateToSchedule?: () => void;
}

export const AutoSchedulerSettings: React.FC<AutoSchedulerSettingsProps> = ({
  config,
  setConfig,
  teachers,
  rooms,
  classes,
  subjects,
  onGenerate,
  isGenerating,
  slotsCount,
  slots = [],
  onNavigateToSettings,
  onNavigateToApproval,
  onNavigateToSchedule,
}) => {
  const [planViewMode, setPlanViewMode] = useState<'table' | 'cards'>('table');
  const [resultDayFilter, setResultDayFilter] = useState<string>('all');

  // Compute visual time preview
  const sessionTimes = calculateSessionTimes(
    config.startTime,
    config.sessionDurationMinutes,
    config.breakDurationMinutes,
    config.sessionsPerDay
  );

  const examDates = generateExamDates(config.startDate, config.examDaysCount, config.activeDays);
  const activeTeachers = teachers.filter((t) => t.isAvailable);
  const activeRooms = rooms.filter((r) => r.isActive);

  const totalSessionsNeeded =
    examDates.length * sessionTimes.length * classes.length * config.invigilatorsPerRoom;
  const estimatedPerTeacher =
    activeTeachers.length > 0 ? (totalSessionsNeeded / activeTeachers.length).toFixed(1) : '0';

  // Helper to get/build day plans consistently
  const getDayPlans = (dIdx: number): DailyExamSubjectPlan[] => {
    let datePlans = (config.dailyExamSubjects || []).filter((p) => p.dayIndex === dIdx);
    if (datePlans.length === 0) {
      datePlans = sessionTimes.map((st, sIdx) => {
        const sub = subjects[(dIdx * sessionTimes.length + sIdx) % subjects.length] || {
          id: `sub-${dIdx}-${sIdx}`,
          name: `Mata Pelajaran ${sIdx + 1}`,
          code: `MAPEL${sIdx + 1}`,
          category: 'Umum',
        };
        return {
          dayIndex: dIdx,
          sessionIndex: st.sessionIndex,
          grade: 'all' as const,
          subjectId: sub.id,
          subjectName: sub.name,
          subjectCode: sub.code,
          category: sub.category,
          startTime: st.startTime,
          endTime: st.endTime,
        };
      });
    }
    return [...datePlans].sort((a, b) => a.sessionIndex - b.sessionIndex);
  };

  // Flat rows for the editable table view
  const flatPlanRows = useMemo(() => {
    const rows: {
      dayIndex: number;
      dateStr: string;
      plan: DailyExamSubjectPlan;
      dayPlans: DailyExamSubjectPlan[];
      isManual: boolean;
    }[] = [];

    examDates.forEach((ed, dIdx) => {
      const dayPlans = getDayPlans(dIdx);
      dayPlans.forEach((plan) => {
        const isManual = plan.isManualInput || !subjects.some((s) => s.id === plan.subjectId);
        rows.push({
          dayIndex: dIdx,
          dateStr: ed.dateStr,
          plan,
          dayPlans,
          isManual,
        });
      });
    });

    return rows;
  }, [examDates, config.dailyExamSubjects, sessionTimes, subjects]);

  const updatePlanItem = (
    dIdx: number,
    sessionIndex: number,
    dayPlans: DailyExamSubjectPlan[],
    patch: Partial<DailyExamSubjectPlan>
  ) => {
    const baseList =
      config.dailyExamSubjects && config.dailyExamSubjects.length > 0
        ? [...config.dailyExamSubjects]
        : examDates.flatMap((_, idx) => getDayPlans(idx));

    const targetIdx = baseList.findIndex(
      (p) => p.dayIndex === dIdx && p.sessionIndex === sessionIndex
    );

    const existing =
      targetIdx >= 0
        ? baseList[targetIdx]
        : dayPlans.find((p) => p.sessionIndex === sessionIndex) || dayPlans[0];

    const updatedItem: DailyExamSubjectPlan = {
      ...existing,
      dayIndex: dIdx,
      sessionIndex,
      ...patch,
    };

    if (targetIdx >= 0) {
      baseList[targetIdx] = updatedItem;
    } else {
      baseList.push(updatedItem);
    }
    setConfig({ ...config, dailyExamSubjects: baseList });
  };

  const addSessionToDay = (dIdx: number, dayPlans: DailyExamSubjectPlan[]) => {
    const baseList =
      config.dailyExamSubjects && config.dailyExamSubjects.length > 0
        ? [...config.dailyExamSubjects]
        : examDates.flatMap((_, idx) => getDayPlans(idx));

    const nextSessionIndex = dayPlans.length + 1;
    const lastPlan = dayPlans[dayPlans.length - 1];
    let nextStart = '11:15';
    let nextEnd = '12:45';
    if (lastPlan?.endTime) {
      const [lh, lm] = lastPlan.endTime.split(':').map(Number);
      const startMin = lh * 60 + lm + 15;
      const endMin = startMin + 90;
      nextStart = `${String(Math.floor(startMin / 60)).padStart(2, '0')}:${String(startMin % 60).padStart(2, '0')}`;
      nextEnd = `${String(Math.floor(endMin / 60)).padStart(2, '0')}:${String(endMin % 60).padStart(2, '0')}`;
    }

    const availableSub = subjects[nextSessionIndex % subjects.length] ||
      subjects[0] || {
        id: `sub-auto-${nextSessionIndex}`,
        name: `Mata Pelajaran ${nextSessionIndex}`,
        code: `MPL${nextSessionIndex}`,
        category: 'Umum',
      };

    baseList.push({
      dayIndex: dIdx,
      sessionIndex: nextSessionIndex,
      grade: 'all',
      subjectId: availableSub.id,
      subjectName: availableSub.name,
      subjectCode: availableSub.code,
      category: availableSub.category,
      startTime: nextStart,
      endTime: nextEnd,
    });
    setConfig({ ...config, dailyExamSubjects: baseList });
  };

  const removeSessionFromDay = (dIdx: number, sessionIndex: number) => {
    const baseList =
      config.dailyExamSubjects && config.dailyExamSubjects.length > 0
        ? [...config.dailyExamSubjects]
        : examDates.flatMap((_, idx) => getDayPlans(idx));

    const filtered = baseList.filter(
      (p) => !(p.dayIndex === dIdx && p.sessionIndex === sessionIndex)
    );
    const reindexed = filtered.map((p) => {
      if (p.dayIndex === dIdx && p.sessionIndex > sessionIndex) {
        return { ...p, sessionIndex: p.sessionIndex - 1 };
      }
      return p;
    });
    setConfig({ ...config, dailyExamSubjects: reindexed });
  };

  const uniqueSlotDays = useMemo(() => {
    return Array.from(new Set(slots.map((s) => s.dateStr)));
  }, [slots]);

  const filteredGeneratedSlots = useMemo(() => {
    if (resultDayFilter === 'all') return slots;
    return slots.filter((s) => s.dateStr === resultDayFilter);
  }, [slots, resultDayFilter]);

  return (
    <div className="space-y-6">
      {/* Top App Action Header & KPI Strip */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="text-lg font-bold text-slate-900">
              Generator Waktu & Distribusi Pengawas Otomatis
            </h2>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Atur jam sesi ujian, hari aktif, mata pelajaran harian, serta kriteria proteksi pengawas sebelum menyusun jadwal otomatis.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              id="generate-schedule-primary-btn"
              onClick={onGenerate}
              disabled={isGenerating}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Memproses Distribusi...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>{slotsCount > 0 ? 'Regenerasi Jadwal Otomatis' : 'Buat Jadwal Otomatis Sekarang'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Flat 4-Column Metric Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-100 text-xs">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <span className="text-slate-500 block">Total Hari Ujian</span>
            <span className="text-base font-bold text-slate-900 font-mono tabular-nums mt-0.5 block">
              {examDates.length} Hari Aktif
            </span>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <span className="text-slate-500 block">Total Kebutuhan Tugas</span>
            <span className="text-base font-bold text-slate-900 font-mono tabular-nums mt-0.5 block">
              {totalSessionsNeeded} Tugas Ruang
            </span>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <span className="text-slate-500 block">Guru Pengawas Aktif</span>
            <span className="text-base font-bold text-slate-900 font-mono tabular-nums mt-0.5 block">
              {activeTeachers.length} Guru
            </span>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <span className="text-slate-500 block">Estimasi Beban / Guru</span>
            <span className="text-base font-bold text-emerald-700 font-mono tabular-nums mt-0.5 block">
              ± {estimatedPerTeacher} Sesi
            </span>
          </div>
        </div>
      </div>

      {/* Main Configuration Grid: Waktu/Hari (Left) & Kriteria Pengawas (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Pengaturan Waktu, Sesi & Hari Aktif */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-600" />
                <h3 className="font-bold text-slate-900 text-sm">Pengaturan Waktu & Sesi Ujian</h3>
              </div>

              {/* Mode Toggle: Otomatis vs Manual */}
              <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-xs">
                <button
                  type="button"
                  onClick={() => setConfig({ ...config, isManualTimeMode: false })}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                    !config.isManualTimeMode
                      ? 'bg-white text-indigo-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Otomatis
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const customTimes =
                      config.customSessionTimes && config.customSessionTimes.length > 0
                        ? config.customSessionTimes
                        : sessionTimes.map((st) => ({
                            sessionIndex: st.sessionIndex,
                            startTime: st.startTime,
                            endTime: st.endTime,
                            name: `Sesi ${st.sessionIndex}`,
                          }));
                    setConfig({
                      ...config,
                      isManualTimeMode: true,
                      customSessionTimes: customTimes,
                    });
                  }}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                    config.isManualTimeMode
                      ? 'bg-white text-indigo-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Manual per Sesi
                </button>
              </div>
            </div>

            {!config.isManualTimeMode ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jam Mulai Ujian (WIB)
                  </label>
                  <input
                    id="input-start-time"
                    type="time"
                    value={config.startTime}
                    onChange={(e) => setConfig({ ...config, startTime: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-mono tabular-nums"
                  />
                  <div className="flex gap-1.5 mt-1.5">
                    {['07:00', '07:30', '08:00'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setConfig({ ...config, startTime: preset })}
                        className={`text-[11px] px-2 py-0.5 rounded border transition-colors cursor-pointer font-mono tabular-nums ${
                          config.startTime === preset
                            ? 'bg-indigo-100 text-indigo-800 border-indigo-300 font-semibold'
                            : 'bg-slate-50 text-slate-600 border-slate-200'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Durasi Tiap Sesi Ujian
                  </label>
                  <div className="relative">
                    <input
                      id="input-session-duration"
                      type="number"
                      min="30"
                      max="180"
                      step="15"
                      value={config.sessionDurationMinutes}
                      onChange={(e) =>
                        setConfig({ ...config, sessionDurationMinutes: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-mono tabular-nums"
                    />
                    <span className="absolute right-3 top-2.5 text-xs text-slate-400">Menit</span>
                  </div>
                  <div className="flex gap-1.5 mt-1.5">
                    {[60, 90, 120].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setConfig({ ...config, sessionDurationMinutes: mins })}
                        className={`text-[11px] px-2 py-0.5 rounded border transition-colors cursor-pointer font-mono tabular-nums ${
                          config.sessionDurationMinutes === mins
                            ? 'bg-indigo-100 text-indigo-800 border-indigo-300 font-semibold'
                            : 'bg-slate-50 text-slate-600 border-slate-200'
                        }`}
                      >
                        {mins}m
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Waktu Istirahat Antar Sesi
                  </label>
                  <div className="relative">
                    <input
                      id="input-break-duration"
                      type="number"
                      min="0"
                      max="90"
                      step="5"
                      value={config.breakDurationMinutes}
                      onChange={(e) =>
                        setConfig({ ...config, breakDurationMinutes: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-mono tabular-nums"
                    />
                    <span className="absolute right-3 top-2.5 text-xs text-slate-400">Menit</span>
                  </div>
                  <div className="flex gap-1.5 mt-1.5">
                    {[15, 30, 45].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setConfig({ ...config, breakDurationMinutes: mins })}
                        className={`text-[11px] px-2 py-0.5 rounded border transition-colors cursor-pointer font-mono tabular-nums ${
                          config.breakDurationMinutes === mins
                            ? 'bg-indigo-100 text-indigo-800 border-indigo-300 font-semibold'
                            : 'bg-slate-50 text-slate-600 border-slate-200'
                        }`}
                      >
                        {mins}m
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jumlah Sesi per Hari
                  </label>
                  <select
                    id="select-sessions-per-day"
                    value={config.sessionsPerDay}
                    onChange={(e) =>
                      setConfig({ ...config, sessionsPerDay: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 bg-white"
                  >
                    <option value={1}>1 Sesi Ujian / Hari (1 Mapel)</option>
                    <option value={2}>2 Sesi Ujian / Hari (2 Mapel - Standar SMP)</option>
                    <option value={3}>3 Sesi Ujian / Hari (3 Mapel)</option>
                    <option value={4}>4 Sesi Ujian / Hari (4 Mapel)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tanggal Mulai Ujian
                  </label>
                  <input
                    id="input-start-date"
                    type="date"
                    value={config.startDate}
                    onChange={(e) => setConfig({ ...config, startDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-medium font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Durasi Pelaksanaan Ujian
                  </label>
                  <select
                    id="select-exam-days-count"
                    value={config.examDaysCount}
                    onChange={(e) => {
                      const count = Number(e.target.value);
                      if (count === 6) {
                        const sixDays = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
                        setConfig({ ...config, examDaysCount: 6, activeDays: sixDays });
                      } else if (count === 5) {
                        const fiveDays = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];
                        setConfig({ ...config, examDaysCount: 5, activeDays: fiveDays });
                      } else {
                        setConfig({ ...config, examDaysCount: count });
                      }
                    }}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 bg-white font-medium"
                  >
                    <option value={3}>3 Hari Pelaksanaan</option>
                    <option value={4}>4 Hari Pelaksanaan</option>
                    <option value={5}>5 Hari (Senin - Jumat)</option>
                    <option value={6}>6 Hari (Senin - Sabtu)</option>
                    <option value={8}>8 Hari (2 Minggu Ujian)</option>
                    <option value={10}>10 Hari (2 Minggu Penuh)</option>
                    <option value={12}>12 Hari (2 Minggu 6 Hari)</option>
                  </select>
                </div>
              </div>
            ) : (
              /* Mode 2: Manual Custom Times */
              <div className="space-y-4">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-700 flex items-center justify-between">
                  <span>Atur jam mulai dan selesai secara fleksibel untuk setiap sesi ujian.</span>
                  <button
                    type="button"
                    onClick={() => {
                      const current = config.customSessionTimes || [];
                      const nextIndex = current.length + 1;
                      const updated = [
                        ...current,
                        {
                          sessionIndex: nextIndex,
                          startTime: '12:30',
                          endTime: '14:00',
                          name: `Sesi ${nextIndex}`,
                        },
                      ];
                      setConfig({
                        ...config,
                        customSessionTimes: updated,
                        sessionsPerDay: updated.length,
                      });
                    }}
                    className="px-2.5 py-1 bg-indigo-600 text-white rounded-md text-[11px] font-bold cursor-pointer hover:bg-indigo-700"
                  >
                    + Tambah Sesi
                  </button>
                </div>

                <div className="space-y-2.5">
                  {(config.customSessionTimes || sessionTimes).map((st, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center gap-3 text-xs"
                    >
                      <div className="w-16 font-bold text-slate-800 shrink-0">
                        Sesi {st.sessionIndex}
                      </div>

                      <div className="flex-1 grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] text-slate-500 font-semibold mb-0.5">
                            Jam Mulai
                          </label>
                          <input
                            type="time"
                            value={st.startTime}
                            onChange={(e) => {
                              const updated = [...(config.customSessionTimes || sessionTimes)];
                              updated[idx] = { ...updated[idx], startTime: e.target.value };
                              setConfig({ ...config, customSessionTimes: updated });
                            }}
                            className="w-full px-2 py-1.5 text-xs font-mono tabular-nums rounded-lg border border-slate-200 bg-white"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] text-slate-500 font-semibold mb-0.5">
                            Jam Selesai
                          </label>
                          <input
                            type="time"
                            value={st.endTime}
                            onChange={(e) => {
                              const updated = [...(config.customSessionTimes || sessionTimes)];
                              updated[idx] = { ...updated[idx], endTime: e.target.value };
                              setConfig({ ...config, customSessionTimes: updated });
                            }}
                            className="w-full px-2 py-1.5 text-xs font-mono tabular-nums rounded-lg border border-slate-200 bg-white"
                          />
                        </div>
                      </div>

                      {(config.customSessionTimes || []).length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const updated = (config.customSessionTimes || [])
                              .filter((_, i) => i !== idx)
                              .map((s, i) => ({
                                ...s,
                                sessionIndex: i + 1,
                              }));
                            setConfig({
                              ...config,
                              customSessionTimes: updated,
                              sessionsPerDay: updated.length,
                            });
                          }}
                          className="p-1.5 rounded text-rose-500 hover:bg-rose-50 cursor-pointer"
                          title="Hapus Sesi Ini"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Tanggal Mulai Ujian
                    </label>
                    <input
                      type="date"
                      value={config.startDate}
                      onChange={(e) => setConfig({ ...config, startDate: e.target.value })}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:ring-2 focus:ring-indigo-500 font-medium font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Durasi Hari Pelaksanaan
                    </label>
                    <select
                      value={config.examDaysCount}
                      onChange={(e) => {
                        const count = Number(e.target.value);
                        if (count === 6) {
                          const sixDays = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
                          setConfig({ ...config, examDaysCount: 6, activeDays: sixDays });
                        } else if (count === 5) {
                          const fiveDays = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];
                          setConfig({ ...config, examDaysCount: 5, activeDays: fiveDays });
                        } else {
                          setConfig({ ...config, examDaysCount: count });
                        }
                      }}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white font-medium"
                    >
                      <option value={3}>3 Hari Pelaksanaan</option>
                      <option value={4}>4 Hari Pelaksanaan</option>
                      <option value={5}>5 Hari (Senin - Jumat)</option>
                      <option value={6}>6 Hari (Senin - Sabtu)</option>
                      <option value={8}>8 Hari (2 Minggu Ujian)</option>
                      <option value={10}>10 Hari (2 Minggu Penuh)</option>
                      <option value={12}>12 Hari (2 Minggu 6 Hari)</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* Pola Hari Kerja & Pemilihan Hari Ujian Aktif */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-indigo-600" />
                  <span className="text-xs font-bold text-slate-900">
                    Pola Hari Kerja & Hari Aktif Ujian
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const fiveDays = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];
                      setConfig({ ...config, activeDays: fiveDays, examDaysCount: 5 });
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      config.activeDays?.length === 5 && !config.activeDays?.includes('Sabtu')
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Senin–Jumat (5 Hari)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const sixDays = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
                      setConfig({ ...config, activeDays: sixDays, examDaysCount: 6 });
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      config.activeDays?.includes('Sabtu') && config.activeDays?.length >= 6
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Senin–Sabtu (6 Hari)
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'].map((day) => {
                  const isActive = (config.activeDays || []).includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => {
                        let updatedDays: string[];
                        if (isActive) {
                          if ((config.activeDays || []).length <= 1) {
                            alert('Minimal 1 hari aktif harus dipilih.');
                            return;
                          }
                          updatedDays = (config.activeDays || []).filter((d) => d !== day);
                        } else {
                          const naturalOrder = [
                            'Senin',
                            'Selasa',
                            'Rabu',
                            'Kamis',
                            'Jumat',
                            'Sabtu',
                            'Minggu',
                          ];
                          const set = new Set([...(config.activeDays || []), day]);
                          updatedDays = naturalOrder.filter((d) => set.has(d));
                        }
                        const newCount =
                          updatedDays.length >= 3 && updatedDays.length <= 7
                            ? updatedDays.length
                            : config.examDaysCount;
                        setConfig({
                          ...config,
                          activeDays: updatedDays,
                          examDaysCount: newCount,
                        });
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-indigo-600 text-white border border-indigo-600'
                          : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {isActive && <Check className="w-3 h-3" />}
                      <span>{day}</span>
                    </button>
                  );
                })}
              </div>

              {/* Tabel Ringkasan Hari & Simulasi Waktu Sesi */}
              <div className="overflow-x-auto bg-white rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2 text-center w-16">Hari</th>
                      <th className="px-3 py-2">Tanggal Pelaksanaan</th>
                      <th className="px-3 py-2">Simulasi Jam Sesi Harian</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {examDates.map((ed, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="px-3 py-2 text-center font-mono font-bold text-indigo-700 tabular-nums">
                          Ke-{idx + 1}
                        </td>
                        <td className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap">
                          {ed.dateStr}
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px] text-slate-600 tabular-nums">
                          {sessionTimes
                            .map((st) => `Sesi ${st.sessionIndex} (${st.startTime}-${st.endTime})`)
                            .join(' · ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Kriteria Khusus & Proteksi Pengawas + Tabel Kesiapan Data Master */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <h3 className="font-bold text-slate-900 text-sm">
                Kriteria Khusus & Proteksi Pengawas
              </h3>
            </div>

            <div className="space-y-3">
              {/* Constraint 1: Subject Conflict */}
              <label className="flex items-start gap-3 p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/40 cursor-pointer">
                <input
                  id="checkbox-prevent-subject-conflict"
                  type="checkbox"
                  checked={config.preventTeachingSubjectConflict}
                  onChange={(e) =>
                    setConfig({ ...config, preventTeachingSubjectConflict: e.target.checked })
                  }
                  className="mt-0.5 w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
                />
                <div className="space-y-1">
                  <span className="text-xs font-bold text-slate-900 block">
                    Kriteria Khusus: Guru Mapel Dilarang Mengawas Mapel yang Diujikan
                  </span>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Guru mata pelajaran tidak boleh mengawas pada jam ujian mapel yang diampunya (contoh: guru Bahasa Indonesia tidak mengawas saat ujian Bahasa Indonesia).
                  </p>
                </div>
              </label>

              {/* Constraint 1b: Ragam Pasangan Pengawas */}
              <label className="flex items-start gap-3 p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/40 cursor-pointer">
                <input
                  id="checkbox-prevent-duplicate-pairing"
                  type="checkbox"
                  checked={config.preventDuplicatePairing !== false}
                  onChange={(e) =>
                    setConfig({ ...config, preventDuplicatePairing: e.target.checked })
                  }
                  className="mt-0.5 w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
                />
                <div className="space-y-1">
                  <span className="text-xs font-bold text-slate-900 block">
                    Kriteria Khusus: Ragam Pasangan Pengawas (Pengawas 1 & Pengawas 2 Berbeda)
                  </span>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Jika satu guru mendapat beberapa jadwal mengawas, pengawas pasangannya wajib berbeda di tiap sesi (satu guru hanya bertemu pasangan yang sama maksimal 1 kali).
                  </p>
                </div>
              </label>

              {/* Constraint 2: Class Conflict */}
              <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer">
                <input
                  id="checkbox-prevent-class-conflict"
                  type="checkbox"
                  checked={config.preventTeachingClassConflict}
                  onChange={(e) =>
                    setConfig({ ...config, preventTeachingClassConflict: e.target.checked })
                  }
                  className="mt-0.5 w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
                />
                <div>
                  <span className="text-xs font-bold text-slate-900">Proteksi Konflik Kelas Ajar</span>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Guru tidak ditugaskan mengawas di ruang kelas binaan atau kelas ajarannya.
                  </p>
                </div>
              </label>

              {/* Constraint 3: Anti-Kelelahan */}
              <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer">
                <input
                  id="checkbox-consecutive-fatigue"
                  type="checkbox"
                  checked={config.maxConsecutiveSessions === 1}
                  onChange={(e) =>
                    setConfig({ ...config, maxConsecutiveSessions: e.target.checked ? 1 : 2 })
                  }
                  className="mt-0.5 w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
                />
                <div>
                  <span className="text-xs font-bold text-slate-900">
                    Pembatasan Jadwal Berurutan (Anti-Kelelahan)
                  </span>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Mencegah guru mengawas dua sesi berturut-turut pada hari yang sama.
                  </p>
                </div>
              </label>

              {/* Constraint 4: Equal Workload */}
              <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer">
                <input
                  id="checkbox-balance-workload"
                  type="checkbox"
                  checked={config.balanceWorkloadStrictly}
                  onChange={(e) =>
                    setConfig({ ...config, balanceWorkloadStrictly: e.target.checked })
                  }
                  className="mt-0.5 w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
                />
                <div>
                  <span className="text-xs font-bold text-slate-900">
                    Beban Tugas Merata (Equal Quota Balancing)
                  </span>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Menjaga selisih total tugas mengawas antar guru sekecil dan seadil mungkin.
                  </p>
                </div>
              </label>

              {/* Invigilators per room setting */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  Jumlah Pengawas per Ruang Ujian
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setConfig({ ...config, invigilatorsPerRoom: 1 })}
                    className={`flex items-center justify-center gap-2 p-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      config.invigilatorsPerRoom === 1
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>1 Pengawas / Ruang</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setConfig({ ...config, invigilatorsPerRoom: 2 })}
                    className={`flex items-center justify-center gap-2 p-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      config.invigilatorsPerRoom === 2
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>2 Pengawas (P1 & P2)</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Tabel Kesiapan Data Master */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70">
              <h4 className="font-bold text-slate-800 text-xs">
                Tabel Kesiapan Data Master Sebelum Generate
              </h4>
            </div>
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2">Komponen</th>
                  <th className="px-4 py-2 text-right">Aktif / Total</th>
                  <th className="px-4 py-2 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-4 py-2 font-medium text-slate-900">Guru Pengawas</td>
                  <td className="px-4 py-2 text-right font-mono tabular-nums">
                    {activeTeachers.length} / {teachers.length}
                  </td>
                  <td className="px-4 py-2 text-center text-emerald-700 font-semibold">
                    {activeTeachers.length > 0 ? 'Siap' : 'Kosong'}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2 font-medium text-slate-900">Ruang Ujian</td>
                  <td className="px-4 py-2 text-right font-mono tabular-nums">
                    {activeRooms.length} / {rooms.length}
                  </td>
                  <td className="px-4 py-2 text-center text-emerald-700 font-semibold">
                    {activeRooms.length > 0 ? 'Siap' : 'Kosong'}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2 font-medium text-slate-900">Rombel Kelas & Mapel</td>
                  <td className="px-4 py-2 text-right font-mono tabular-nums">
                    {classes.length} Kelas · {subjects.length} Mapel
                  </td>
                  <td className="px-4 py-2 text-center text-emerald-700 font-semibold">
                    {classes.length > 0 && subjects.length > 0 ? 'Siap' : 'Periksa'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Daftar Pelajaran yang Diujikan Setiap Harinya (Table Default + Card Toggle) */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h3 className="font-bold text-slate-900 text-sm md:text-base">
              Daftar Pelajaran yang Diujikan Setiap Harinya
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau, pilih dari master, atau ketik manual mata pelajaran beserta jam pelaksanaannya pada tabel di bawah ini.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* View Toggle: Tabel vs Kartu */}
            <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setPlanViewMode('table')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  planViewMode === 'table'
                    ? 'bg-white text-indigo-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <TableIcon className="w-3.5 h-3.5" />
                <span>Tabel</span>
              </button>
              <button
                type="button"
                onClick={() => setPlanViewMode('cards')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  planViewMode === 'cards'
                    ? 'bg-white text-indigo-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Kartu</span>
              </button>
            </div>

            {/* Quick Presets */}
            <button
              type="button"
              onClick={() => {
                const newDailyPlans: DailyExamSubjectPlan[] = [];
                let sIdx = 0;
                examDates.forEach((_, d) => {
                  [
                    { s: 1, start: '07:30', end: '09:00' },
                    { s: 2, start: '09:30', end: '11:00' },
                  ].forEach((slot) => {
                    const sub = subjects[sIdx % subjects.length] || {
                      id: `sub-${sIdx}`,
                      name: `Mapel ${sIdx + 1}`,
                      code: `MPL${sIdx + 1}`,
                      category: 'Umum',
                    };
                    newDailyPlans.push({
                      dayIndex: d,
                      sessionIndex: slot.s,
                      grade: 'all',
                      subjectId: sub.id,
                      subjectName: sub.name,
                      subjectCode: sub.code,
                      category: sub.category,
                      startTime: slot.start,
                      endTime: slot.end,
                    });
                    sIdx++;
                  });
                });
                setConfig({ ...config, dailyExamSubjects: newDailyPlans, sessionsPerDay: 2 });
              }}
              className="px-2.5 py-1.5 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 cursor-pointer"
            >
              2 Mapel / Hari
            </button>

            <button
              type="button"
              onClick={() => {
                const newDailyPlans: DailyExamSubjectPlan[] = [];
                let sIdx = 0;
                examDates.forEach((_, d) => {
                  [
                    { s: 1, start: '07:30', end: '09:00' },
                    { s: 2, start: '09:30', end: '11:00' },
                    { s: 3, start: '11:15', end: '12:45' },
                  ].forEach((slot) => {
                    const sub = subjects[sIdx % subjects.length] || {
                      id: `sub-${sIdx}`,
                      name: `Mapel ${sIdx + 1}`,
                      code: `MPL${sIdx + 1}`,
                      category: 'Umum',
                    };
                    newDailyPlans.push({
                      dayIndex: d,
                      sessionIndex: slot.s,
                      grade: 'all',
                      subjectId: sub.id,
                      subjectName: sub.name,
                      subjectCode: sub.code,
                      category: sub.category,
                      startTime: slot.start,
                      endTime: slot.end,
                    });
                    sIdx++;
                  });
                });
                setConfig({ ...config, dailyExamSubjects: newDailyPlans, sessionsPerDay: 3 });
              }}
              className="px-2.5 py-1.5 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 cursor-pointer"
            >
              3 Mapel / Hari
            </button>

            <button
              type="button"
              onClick={() => {
                const newDailyPlans: DailyExamSubjectPlan[] = [];
                let sIdx = 0;
                examDates.forEach((_, d) => {
                  [
                    { s: 1, start: '07:30', end: '08:45' },
                    { s: 2, start: '09:00', end: '10:15' },
                    { s: 3, start: '10:30', end: '11:45' },
                    { s: 4, start: '12:30', end: '13:45' },
                  ].forEach((slot) => {
                    const sub = subjects[sIdx % subjects.length] || {
                      id: `sub-${sIdx}`,
                      name: `Mapel ${sIdx + 1}`,
                      code: `MPL${sIdx + 1}`,
                      category: 'Umum',
                    };
                    newDailyPlans.push({
                      dayIndex: d,
                      sessionIndex: slot.s,
                      grade: 'all',
                      subjectId: sub.id,
                      subjectName: sub.name,
                      subjectCode: sub.code,
                      category: sub.category,
                      startTime: slot.start,
                      endTime: slot.end,
                    });
                    sIdx++;
                  });
                });
                setConfig({ ...config, dailyExamSubjects: newDailyPlans, sessionsPerDay: 4 });
              }}
              className="px-2.5 py-1.5 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 cursor-pointer"
            >
              4 Mapel / Hari
            </button>

            <button
              type="button"
              onClick={() => {
                const newDailyPlans: DailyExamSubjectPlan[] = [];
                let sIdx = 0;
                examDates.forEach((_, d) => {
                  sessionTimes.forEach((st) => {
                    const sub = subjects[sIdx % subjects.length] || {
                      id: `sub-${sIdx}`,
                      name: `Mapel ${sIdx + 1}`,
                      code: `MPL${sIdx + 1}`,
                      category: 'Umum',
                    };
                    newDailyPlans.push({
                      dayIndex: d,
                      sessionIndex: st.sessionIndex,
                      grade: 'all',
                      subjectId: sub.id,
                      subjectName: sub.name,
                      subjectCode: sub.code,
                      category: sub.category,
                      startTime: st.startTime,
                      endTime: st.endTime,
                    });
                    sIdx++;
                  });
                });
                setConfig({ ...config, dailyExamSubjects: newDailyPlans });
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-xs font-bold border border-indigo-200 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Susun Ulang Otomatis</span>
            </button>
          </div>
        </div>

        {/* Table View (Default) */}
        {planViewMode === 'table' ? (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2.5 w-16 text-center">Hari</th>
                  <th className="px-3 py-2.5">Tanggal Ujian</th>
                  <th className="px-3 py-2.5 w-20 text-center">Sesi</th>
                  <th className="px-3 py-2.5 w-28">Jam Mulai</th>
                  <th className="px-3 py-2.5 w-28">Jam Selesai</th>
                  <th className="px-3 py-2.5 min-w-[220px]">Mata Pelajaran</th>
                  <th className="px-3 py-2.5 w-24">Kode</th>
                  <th className="px-3 py-2.5 w-28 text-center">Mode Input</th>
                  <th className="px-3 py-2.5 w-24 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {flatPlanRows.map(({ dayIndex, dateStr, plan, dayPlans, isManual }, rowIdx) => {
                  const isFirstOfDay =
                    rowIdx === 0 || flatPlanRows[rowIdx - 1].dayIndex !== dayIndex;
                  const isLastOfDay =
                    rowIdx === flatPlanRows.length - 1 ||
                    flatPlanRows[rowIdx + 1].dayIndex !== dayIndex;

                  return (
                    <tr key={`${dayIndex}-${plan.sessionIndex}`} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2 text-center font-mono font-bold text-indigo-700 tabular-nums">
                        {isFirstOfDay ? `Ke-${dayIndex + 1}` : ''}
                      </td>
                      <td className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap">
                        {isFirstOfDay ? dateStr : ''}
                      </td>
                      <td className="px-3 py-2 text-center font-mono font-semibold tabular-nums">
                        Sesi {plan.sessionIndex}
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="time"
                          value={
                            plan.startTime ||
                            sessionTimes[plan.sessionIndex - 1]?.startTime ||
                            '07:30'
                          }
                          onChange={(e) =>
                            updatePlanItem(dayIndex, plan.sessionIndex, dayPlans, {
                              startTime: e.target.value,
                            })
                          }
                          className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded border border-slate-200 bg-white"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="time"
                          value={
                            plan.endTime ||
                            sessionTimes[plan.sessionIndex - 1]?.endTime ||
                            '09:00'
                          }
                          onChange={(e) =>
                            updatePlanItem(dayIndex, plan.sessionIndex, dayPlans, {
                              endTime: e.target.value,
                            })
                          }
                          className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded border border-slate-200 bg-white"
                        />
                      </td>
                      <td className="px-3 py-2">
                        {!isManual ? (
                          <select
                            value={plan.subjectId}
                            onChange={(e) => {
                              const selectedSub = subjects.find((s) => s.id === e.target.value);
                              if (!selectedSub) return;
                              updatePlanItem(dayIndex, plan.sessionIndex, dayPlans, {
                                subjectId: selectedSub.id,
                                subjectName: selectedSub.name,
                                subjectCode: selectedSub.code,
                                category: selectedSub.category,
                                isManualInput: false,
                              });
                            }}
                            className="w-full px-2.5 py-1 text-xs font-semibold rounded border border-slate-200 bg-white"
                          >
                            <option value="">-- Pilih Mata Pelajaran --</option>
                            {subjects.map((sub) => (
                              <option key={sub.id} value={sub.id}>
                                {sub.name} ({sub.code})
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={plan.subjectName}
                            placeholder="Ketik nama mata pelajaran..."
                            onChange={(e) =>
                              updatePlanItem(dayIndex, plan.sessionIndex, dayPlans, {
                                subjectName: e.target.value,
                                isManualInput: true,
                              })
                            }
                            className="w-full px-2.5 py-1 text-xs font-semibold rounded border border-amber-300 bg-amber-50/40"
                          />
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          value={plan.subjectCode || ''}
                          onChange={(e) =>
                            updatePlanItem(dayIndex, plan.sessionIndex, dayPlans, {
                              subjectCode: e.target.value.toUpperCase(),
                            })
                          }
                          className="w-full px-2 py-1 text-xs font-mono uppercase rounded border border-slate-200 bg-white"
                        />
                      </td>
                      <td className="px-3 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => {
                            const toggledManual = !isManual;
                            updatePlanItem(dayIndex, plan.sessionIndex, dayPlans, {
                              isManualInput: toggledManual,
                              subjectId: toggledManual
                                ? `manual-${Date.now()}`
                                : subjects[0]?.id || 'sub-1',
                              subjectName: toggledManual
                                ? plan.subjectName || 'Mata Pelajaran Kustom'
                                : subjects[0]?.name || 'Bahasa Indonesia',
                              subjectCode: toggledManual
                                ? plan.subjectCode || 'MAPEL'
                                : subjects[0]?.code || 'BIN',
                            });
                          }}
                          className={`px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                            isManual
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {isManual ? 'Manual' : 'Master'}
                        </button>
                      </td>
                      <td className="px-3 py-2 text-center">
                        <div className="inline-flex items-center gap-1">
                          {isLastOfDay && (
                            <button
                              type="button"
                              onClick={() => addSessionToDay(dayIndex, dayPlans)}
                              title={`Tambah sesi untuk Hari Ke-${dayIndex + 1}`}
                              className="p-1 rounded text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {dayPlans.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeSessionFromDay(dayIndex, plan.sessionIndex)}
                              title="Hapus sesi"
                              className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          /* Card View */
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {examDates.map((examDate, dIdx) => {
              const datePlans = getDayPlans(dIdx);
              return (
                <div
                  key={dIdx}
                  className="bg-slate-50 rounded-xl border border-slate-200 overflow-hidden flex flex-col justify-between"
                >
                  <div className="bg-slate-900 text-white px-4 py-2.5 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-xs block">Hari Ke-{dIdx + 1}</span>
                      <span className="text-[11px] text-slate-300">{examDate.dateStr}</span>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-300 tabular-nums">
                      {datePlans.length} Mapel
                    </span>
                  </div>

                  <div className="p-3 space-y-3 flex-1">
                    {datePlans.map((plan, pIdx) => {
                      const isManual =
                        plan.isManualInput || !subjects.some((s) => s.id === plan.subjectId);
                      return (
                        <div
                          key={`${dIdx}-${plan.sessionIndex}-${pIdx}`}
                          className="bg-white p-3 rounded-lg border border-slate-200 space-y-2"
                        >
                          <div className="flex items-center justify-between text-xs pb-1.5 border-b border-slate-100">
                            <span className="font-bold text-indigo-700">
                              Sesi {plan.sessionIndex}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  const toggledManual = !isManual;
                                  updatePlanItem(dIdx, plan.sessionIndex, datePlans, {
                                    isManualInput: toggledManual,
                                    subjectId: toggledManual
                                      ? `manual-${Date.now()}`
                                      : subjects[0]?.id || 'sub-1',
                                    subjectName: toggledManual
                                      ? plan.subjectName || 'Mata Pelajaran Kustom'
                                      : subjects[0]?.name || 'Bahasa Indonesia',
                                    subjectCode: toggledManual
                                      ? plan.subjectCode || 'MAPEL'
                                      : subjects[0]?.code || 'BIN',
                                  });
                                }}
                                className="text-[10px] font-bold px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-slate-700 cursor-pointer"
                              >
                                {isManual ? 'Manual' : 'Master'}
                              </button>
                              {datePlans.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => removeSessionFromDay(dIdx, plan.sessionIndex)}
                                  className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {!isManual ? (
                            <select
                              value={plan.subjectId}
                              onChange={(e) => {
                                const selectedSub = subjects.find((s) => s.id === e.target.value);
                                if (!selectedSub) return;
                                updatePlanItem(dIdx, plan.sessionIndex, datePlans, {
                                  subjectId: selectedSub.id,
                                  subjectName: selectedSub.name,
                                  subjectCode: selectedSub.code,
                                  category: selectedSub.category,
                                  isManualInput: false,
                                });
                              }}
                              className="w-full px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-slate-50"
                            >
                              <option value="">-- Pilih Mata Pelajaran --</option>
                              {subjects.map((sub) => (
                                <option key={sub.id} value={sub.id}>
                                  {sub.name} ({sub.code})
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type="text"
                              value={plan.subjectName}
                              onChange={(e) =>
                                updatePlanItem(dIdx, plan.sessionIndex, datePlans, {
                                  subjectName: e.target.value,
                                  isManualInput: true,
                                })
                              }
                              className="w-full px-2 py-1 text-xs font-semibold rounded-md border border-amber-300 bg-amber-50/40"
                            />
                          )}

                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="time"
                              value={
                                plan.startTime ||
                                sessionTimes[plan.sessionIndex - 1]?.startTime ||
                                '07:30'
                              }
                              onChange={(e) =>
                                updatePlanItem(dIdx, plan.sessionIndex, datePlans, {
                                  startTime: e.target.value,
                                })
                              }
                              className="w-full px-2 py-1 text-[11px] font-mono tabular-nums rounded border border-slate-200 bg-slate-50"
                            />
                            <input
                              type="time"
                              value={
                                plan.endTime ||
                                sessionTimes[plan.sessionIndex - 1]?.endTime ||
                                '09:00'
                              }
                              onChange={(e) =>
                                updatePlanItem(dIdx, plan.sessionIndex, datePlans, {
                                  endTime: e.target.value,
                                })
                              }
                              className="w-full px-2 py-1 text-[11px] font-mono tabular-nums rounded border border-slate-200 bg-slate-50"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="p-2.5 bg-slate-100 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => addSessionToDay(dIdx, datePlans)}
                      className="w-full py-1.5 px-3 rounded-lg bg-white hover:bg-indigo-50 text-indigo-700 font-bold text-xs border border-dashed border-indigo-300 flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah Sesi ke-{datePlans.length + 1}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Tabel Hasil Generate Jadwal & Pembagian Pengawas (Pemantauan & Pengecekan Langsung) */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">
              Tabel Hasil Jadwal & Pembagian Pengawas ({filteredGeneratedSlots.length} Sesi)
            </h3>
            <p className="text-xs text-slate-500">
              Pantau dan cek langsung hasil generate jadwal pelaksanaan, ruang ujian, serta penugasan Pengawas 1 & Pengawas 2.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={resultDayFilter}
              onChange={(e) => setResultDayFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700"
            >
              <option value="all">Semua Hari ({slots.length} Sesi)</option>
              {uniqueSlotDays.map((day) => (
                <option key={day} value={day}>
                  {day}
                </option>
              ))}
            </select>

            {onNavigateToSchedule && (
              <button
                type="button"
                onClick={onNavigateToSchedule}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
              >
                <span>Buka Jadwal & Filter Lengkap</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto max-h-[420px]">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 sticky top-0 z-10">
              <tr>
                <th className="px-3.5 py-2.5 w-10 text-center">No</th>
                <th className="px-3.5 py-2.5">Hari & Tanggal</th>
                <th className="px-3.5 py-2.5">Sesi & Waktu</th>
                <th className="px-3.5 py-2.5">Ruang</th>
                <th className="px-3.5 py-2.5">Mata Pelajaran</th>
                <th className="px-3.5 py-2.5">Pengawas 1</th>
                {config.invigilatorsPerRoom === 2 && (
                  <th className="px-3.5 py-2.5">Pengawas 2</th>
                )}
                <th className="px-3.5 py-2.5 text-center">Cek</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredGeneratedSlots.length === 0 ? (
                <tr>
                  <td
                    colSpan={config.invigilatorsPerRoom === 2 ? 8 : 7}
                    className="px-4 py-8 text-center text-slate-400"
                  >
                    Belum ada jadwal ujian terbentuk. Klik tombol &quot;Buat Jadwal Otomatis Sekarang&quot; di atas.
                  </td>
                </tr>
              ) : (
                filteredGeneratedSlots.map((slot, idx) => {
                  const hasP1 = Boolean(slot.invigilator1Id);
                  const hasP2 = config.invigilatorsPerRoom !== 2 || Boolean(slot.invigilator2Id);
                  const isOk = hasP1 && hasP2;

                  return (
                    <tr key={slot.id} className="hover:bg-slate-50/80">
                      <td className="px-3.5 py-2.5 text-center font-mono text-slate-400 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-3.5 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                        {slot.dateStr}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono tabular-nums whitespace-nowrap">
                        Sesi {slot.sessionIndex} · {slot.startTime}–{slot.endTime}
                      </td>
                      <td className="px-3.5 py-2.5 font-semibold text-slate-800 whitespace-nowrap">
                        {slot.roomName}
                      </td>
                      <td className="px-3.5 py-2.5 font-semibold text-slate-900">
                        {slot.subjectName}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-800">
                        {slot.invigilator1Name || <span className="text-rose-600 font-semibold">Kosong</span>}
                      </td>
                      {config.invigilatorsPerRoom === 2 && (
                        <td className="px-3.5 py-2.5 text-slate-800">
                          {slot.invigilator2Name || <span className="text-rose-600 font-semibold">Kosong</span>}
                        </td>
                      )}
                      <td className="px-3.5 py-2.5 text-center">
                        {isOk ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Siap</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>Cek</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
