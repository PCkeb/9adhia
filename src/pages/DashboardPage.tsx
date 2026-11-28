import { useEffect, useState } from 'react';
import {
  Scale, CheckCircle2, XCircle, Clock, CalendarDays,
  Paperclip, Users, Bell, FileText, Plus, Activity as ActivityIcon,
  AlertTriangle, FolderOpen, TrendingUp, Check, X, Clock4,
  Phone, MapPin, ArrowLeft,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { PageHeader, StatCard } from '@/components/Layout';
import { PageLoader, EmptyState } from '@/components/Feedback';
import { formatDate, formatDateTime, isTomorrow, isThisWeek, getDaysUntil, getWeekdayName } from '@/lib/date';
import { useAuth } from '@/lib/auth';
import type { PageKey } from '@/components/AppLayout';
import type { Activity } from '@/lib/types';

interface DashboardStats {
  totalCases: number;
  activeCases: number;
  completedCases: number;
  cancelledCases: number;
  postponedCases: number;
  weekSessions: number;
  totalAttachments: number;
  totalPersons: number;
}

interface AlertItem {
  id: string;
  type: 'tomorrow' | 'week' | 'missing' | 'no-session';
  label: string;
  count: number;
}

/** Urgency levels inspired by Civil Defense color codes */
type Urgency = 'today' | 'soon' | 'week' | 'later';

function getUrgency(days: number): Urgency {
  if (days === 0) return 'today';   // أحمر - عاجل جداً
  if (days <= 3) return 'soon';    // برتقالي - قريب (1-3 أيام)
  if (days <= 7) return 'week';    // أصفر / كهرماني - خلال الأسبوع
  return 'later';
}

const urgencyStyles: Record<Urgency, {
  ring: string;
  bar: string;
  badgeBg: string;
  badgeText: string;
  dateBg: string;
  dateText: string;
  label: string;
}> = {
  today: {
    ring: 'ring-2 ring-red-400/80 shadow-md shadow-red-100',
    bar: 'bg-gradient-to-r from-red-500 to-red-600',
    badgeBg: 'bg-red-100',
    badgeText: 'text-red-800',
    dateBg: 'bg-red-100',
    dateText: 'text-red-700',
    label: 'اليوم',
  },
  soon: {
    ring: 'ring-1 ring-orange-300/70',
    bar: 'bg-gradient-to-r from-orange-400 to-orange-500',
    badgeBg: 'bg-orange-100',
    badgeText: 'text-orange-800',
    dateBg: 'bg-orange-100',
    dateText: 'text-orange-700',
    label: 'قريب',
  },
  week: {
    ring: 'ring-1 ring-amber-300/60',
    bar: 'bg-gradient-to-r from-amber-400 to-amber-500',
    badgeBg: 'bg-amber-100',
    badgeText: 'text-amber-800',
    dateBg: 'bg-amber-100',
    dateText: 'text-amber-700',
    label: 'هذا الأسبوع',
  },
  later: {
    ring: '',
    bar: 'bg-neutral-200',
    badgeBg: 'bg-neutral-100',
    badgeText: 'text-neutral-600',
    dateBg: 'bg-neutral-100',
    dateText: 'text-neutral-600',
    label: 'بعيد',
  },
};

export function DashboardPage({ onNavigate }: { onNavigate: (page: PageKey) => void }) {
  const { canEdit } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [upcomingSessions, setUpcomingSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  useEffect(() => {
    loadDashboard();
  }, []);

  async function loadDashboard() {
    setLoading(true);
    const [casesRes, personsRes, attachmentsRes, sessionsRes, activitiesRes] = await Promise.all([
      supabase.from('cases').select('id, status'),
      supabase.from('persons').select('id', { count: 'exact', head: true }),
      supabase.from('attachments').select('id', { count: 'exact', head: true }),
      supabase.from('sessions').select('*, case:cases(*, person:persons(*))').order('date', { ascending: true }),
      supabase.from('activities').select('*, profiles:user_id(*)').order('created_at', { ascending: false }).limit(8),
    ]);

    const cases = casesRes.data ?? [];
    const sessions = sessionsRes.data ?? [];
    const acts = activitiesRes.data ?? [];

    const statusCounts: Record<string, number> = {};
    cases.forEach(c => {
      statusCounts[c.status] = (statusCounts[c.status] ?? 0) + 1;
    });

    setStats({
      totalCases: cases.length,
      activeCases: statusCounts['سارية'] ?? 0,
      completedCases: statusCounts['منجزة'] ?? 0,
      cancelledCases: statusCounts['ملغاة'] ?? 0,
      postponedCases: statusCounts['مؤجلة'] ?? 0,
      weekSessions: sessions.filter(s => isThisWeek(s.date)).length,
      totalAttachments: attachmentsRes.count ?? 0,
      totalPersons: personsRes.count ?? 0,
    });

    const tomorrowSessions = sessions.filter(s => isTomorrow(s.date)).length;
    const weekSessionsCount = sessions.filter(s => isThisWeek(s.date)).length;
    const noSessionCases = cases.filter(c => !sessions.some(s => s.case_id === c.id)).length;

    const alertItems: AlertItem[] = [];
    if (tomorrowSessions > 0) alertItems.push({ id: 'tomorrow', type: 'tomorrow', label: 'جلسات غداً', count: tomorrowSessions });
    if (weekSessionsCount > 0) alertItems.push({ id: 'week', type: 'week', label: 'جلسات هذا الأسبوع', count: weekSessionsCount });
    if (noSessionCases > 0) alertItems.push({ id: 'no-session', type: 'no-session', label: 'قضايا بدون جلسة', count: noSessionCases });

    setAlerts(alertItems);
    setActivities(acts as Activity[]);
    setUpcomingSessions(
      sessions
        .filter(s => getDaysUntil(s.date) >= 0 && getDaysUntil(s.date) <= 7)
        .slice(0, 6)
    );
    setLoading(false);
  }

  async function handleSessionAction(sessionId: string, result: string) {
    setActionLoading(sessionId);
    await supabase.from('sessions').update({ result }).eq('id', sessionId);
    const session = upcomingSessions.find(s => s.id === sessionId);
    if (session?.case_id) {
      await supabase.from('activities').insert({
        case_id: session.case_id,
        action: `تحديث نتيجة الجلسة: ${result}`,
      });
    }
    setActionLoading(null);
    loadDashboard();
  }

  if (loading) return <PageLoader />;

  return (
    <div className="animate-fade-in space-y-8">
      {/* Header */}
      <PageHeader
        title="لوحة التحكم"
        subtitle="نظرة عامة سريعة على القضايا والجلسات والتنبيهات"
        actions={
          <button
            className="btn-primary shadow-sm hover:shadow-md transition-shadow bg-red-600 hover:bg-red-700 border-red-700"
            onClick={() => onNavigate('cases')}
          >
            <Plus size={18} />
            إضافة قضية
          </button>
        }
      />

      {/* ===== 1. Upcoming Sessions – Civil Defense color coding ===== */}
      <section>
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
              <CalendarDays size={20} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-neutral-800">الجلسات القادمة</h2>
              <p className="text-sm text-neutral-500">اللون يتغير حسب اقتراب الموعد</p>
            </div>
          </div>
          <button
            onClick={() => onNavigate('sessions')}
            className="flex items-center gap-1.5 text-sm font-medium text-red-600 hover:text-red-700 transition-colors"
          >
            عرض الكل
            <ArrowLeft size={16} />
          </button>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap gap-3 mb-5 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-red-500" />
            <span className="text-neutral-600">اليوم</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-orange-500" />
            <span className="text-neutral-600">1–3 أيام</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-amber-400" />
            <span className="text-neutral-600">4–7 أيام</span>
          </div>
        </div>

        {upcomingSessions.length === 0 ? (
          <div className="card p-10 border-dashed border-2 border-neutral-200">
            <EmptyState
              icon={<CalendarDays size={48} className="text-neutral-300" />}
              title="لا توجد جلسات قادمة"
              message="لا توجد جلسات مجدولة خلال الأسبوع القادم"
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {upcomingSessions.map(s => {
              const person = s.case?.person;
              const days = getDaysUntil(s.date);
              const urgency = getUrgency(days);
              const style = urgencyStyles[urgency];
              const dateObj = new Date(s.date);
              const dayNum = dateObj.getDate();
              const weekday = getWeekdayName(s.date);

              // Remaining days text
              let remainingText = '';
              if (days === 0) remainingText = 'اليوم';
              else if (days === 1) remainingText = 'غداً';
              else remainingText = `متبقي ${days} أيام`;

              return (
                <div
                  key={s.id}
                  className={`
                    group relative card overflow-hidden transition-all duration-300
                    hover:shadow-elevated hover:-translate-y-1
                    ${style.ring}
                  `}
                >
                  {/* Top urgency bar */}
                  <div className={`absolute top-0 inset-x-0 h-1.5 ${style.bar}`} />

                  <div className="p-5 pt-6">
                    {/* Date + remaining */}
                    <div className="flex items-start gap-4 mb-4">
                      <div
                        className={`
                          w-16 h-16 rounded-2xl flex flex-col items-center justify-center shrink-0
                          transition-transform group-hover:scale-105
                          ${style.dateBg} ${style.dateText}
                        `}
                      >
                        <span className="text-2xl font-bold leading-none font-display">{dayNum}</span>
                        <span className="text-[11px] font-medium mt-0.5 opacity-80">{weekday}</span>
                      </div>

                      <div className="flex-1 min-w-0 pt-0.5">
                        {/* Remaining days badge – always visible */}
                        <div className="flex flex-wrap gap-1.5 mb-2">
                          <span
                            className={`
                              inline-flex items-center gap-1 badge text-[11px] px-2.5 py-0.5 font-bold
                              ${style.badgeBg} ${style.badgeText}
                            `}
                          >
                            <Clock size={12} />
                            {remainingText}
                          </span>
                        </div>

                        <h3 className="text-base font-bold text-neutral-800 truncate leading-tight">
                          {person?.full_name ?? '—'}
                        </h3>
                        <p className="text-sm text-neutral-500 mt-0.5 truncate">
                          {s.case?.case_number ?? '—'}
                        </p>
                      </div>
                    </div>

                    {/* Details */}
                    <div className="space-y-2 text-sm text-neutral-600 mb-4">
                      <div className="flex items-center gap-2.5">
                        <Clock4 size={15} className="text-neutral-400 shrink-0" />
                        <span>
                          {formatDate(s.date)}
                          {s.time && <span className="text-neutral-400"> • {s.time}</span>}
                        </span>
                      </div>
                      {s.court && (
                        <div className="flex items-center gap-2.5">
                          <MapPin size={15} className="text-neutral-400 shrink-0" />
                          <span className="truncate">
                            {s.court}
                            {s.room && <span className="text-neutral-400"> • {s.room}</span>}
                          </span>
                        </div>
                      )}
                      {person?.phone && (
                        <div className="flex items-center gap-2.5">
                          <Phone size={15} className="text-neutral-400 shrink-0" />
                          <span dir="ltr" className="font-medium">{person.phone}</span>
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    {canEdit && (
                      <div className="flex gap-2 pt-3 border-t border-neutral-100">
                        <button
                          onClick={() => handleSessionAction(s.id, 'حكم')}
                          disabled={actionLoading === s.id}
                          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold
                                     bg-emerald-50 text-emerald-700 hover:bg-emerald-100
                                     transition-all disabled:opacity-50 active:scale-[0.98]"
                        >
                          <Check size={15} />
                          إنجاز
                        </button>
                        <button
                          onClick={() => handleSessionAction(s.id, 'تأجيل')}
                          disabled={actionLoading === s.id}
                          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold
                                     bg-amber-50 text-amber-700 hover:bg-amber-100
                                     transition-all disabled:opacity-50 active:scale-[0.98]"
                        >
                          <Clock4 size={15} />
                          تأجيل
                        </button>
                        <button
                          onClick={() => handleSessionAction(s.id, 'شطب')}
                          disabled={actionLoading === s.id}
                          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold
                                     bg-red-50 text-red-600 hover:bg-red-100
                                     transition-all disabled:opacity-50 active:scale-[0.98]"
                        >
                          <X size={15} />
                          إلغاء
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ===== 2. Stats ===== */}
      <section>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <StatCard icon={<Scale size={22} />} label="إجمالي القضايا" value={stats?.totalCases ?? 0} color="primary" />
          <StatCard icon={<Clock size={22} />} label="القضايا السارية" value={stats?.activeCases ?? 0} color="primary" />
          <StatCard icon={<CheckCircle2 size={22} />} label="القضايا المنجزة" value={stats?.completedCases ?? 0} color="success" />
          <StatCard icon={<XCircle size={22} />} label="القضايا الملغاة" value={stats?.cancelledCases ?? 0} color="error" />
          <StatCard icon={<AlertTriangle size={22} />} label="القضايا المؤجلة" value={stats?.postponedCases ?? 0} color="warning" />
          <StatCard icon={<CalendarDays size={22} />} label="جلسات هذا الأسبوع" value={stats?.weekSessions ?? 0} color="warning" />
          <StatCard icon={<Paperclip size={22} />} label="عدد المرفقات" value={stats?.totalAttachments ?? 0} color="neutral" />
          <StatCard icon={<Users size={22} />} label="عدد المعنيين" value={stats?.totalPersons ?? 0} color="neutral" />
        </div>
      </section>

      {/* ===== 3. Secondary sections ===== */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Alerts */}
        <div className="card p-6">
          <div className="flex items-center gap-2.5 mb-5">
            <div className="w-9 h-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
              <Bell size={18} />
            </div>
            <h3 className="font-bold text-neutral-800">التنبيهات</h3>
          </div>

          {alerts.length === 0 ? (
            <EmptyState title="لا توجد تنبيهات" message="جميع المواعيد تحت السيطرة" />
          ) : (
            <div className="space-y-3">
              {alerts.map(alert => (
                <div
                  key={alert.id}
                  className="flex items-center justify-between p-3.5 rounded-2xl bg-neutral-50/80
                             hover:bg-neutral-100 transition-colors cursor-pointer group"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center transition-transform group-hover:scale-105 ${
                        alert.type === 'tomorrow'
                          ? 'bg-red-50 text-red-600'
                          : alert.type === 'week'
                          ? 'bg-orange-50 text-orange-600'
                          : 'bg-amber-50 text-amber-600'
                      }`}
                    >
                      {alert.type === 'no-session' ? <AlertTriangle size={18} /> : <CalendarDays size={18} />}
                    </div>
                    <span className="text-sm font-medium text-neutral-700">{alert.label}</span>
                  </div>
                  <span className="text-xl font-bold text-neutral-800 tabular-nums">{alert.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activities */}
        <div className="card p-6">
          <div className="flex items-center gap-2.5 mb-5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ActivityIcon size={18} />
            </div>
            <h3 className="font-bold text-neutral-800">آخر النشاطات</h3>
          </div>

          {activities.length === 0 ? (
            <EmptyState title="لا توجد نشاطات" />
          ) : (
            <div className="space-y-4">
              {activities.map(act => (
                <div key={act.id} className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-neutral-100 text-neutral-500 flex items-center justify-center shrink-0 mt-0.5">
                    <FileText size={14} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-neutral-700 leading-snug">{act.action}</p>
                    <p className="text-xs text-neutral-400 mt-1">{formatDateTime(act.created_at)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Quick Actions */}
        <div className="card p-6">
          <div className="flex items-center gap-2.5 mb-5">
            <div className="w-9 h-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
              <TrendingUp size={18} />
            </div>
            <h3 className="font-bold text-neutral-800">إجراءات سريعة</h3>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'إضافة قضية', icon: <Scale size={20} />, page: 'cases' as PageKey, color: 'red' },
              { label: 'إضافة معني', icon: <Users size={20} />, page: 'persons' as PageKey, color: 'emerald' },
              { label: 'إضافة جلسة', icon: <CalendarDays size={20} />, page: 'sessions' as PageKey, color: 'orange' },
              { label: 'رفع مرفق', icon: <FolderOpen size={20} />, page: 'attachments' as PageKey, color: 'neutral' },
            ].map(action => (
              <button
                key={action.label}
                onClick={() => onNavigate(action.page)}
                className="flex flex-col items-center gap-2.5 p-4 rounded-2xl border border-neutral-200/80
                           hover:border-red-300 hover:bg-red-50/30 transition-all duration-200
                           group active:scale-[0.98]"
              >
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110 ${
                    action.color === 'red'
                      ? 'bg-red-50 text-red-600'
                      : action.color === 'emerald'
                      ? 'bg-emerald-50 text-emerald-600'
                      : action.color === 'orange'
                      ? 'bg-orange-50 text-orange-600'
                      : 'bg-neutral-100 text-neutral-600'
                  }`}
                >
                  {action.icon}
                </div>
                <span className="text-sm font-medium text-neutral-700">{action.label}</span>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}