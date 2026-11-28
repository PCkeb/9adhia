import { useState } from 'react';
import { Scale, Mail, Lock, User, AlertCircle, Loader2, ShieldCheck, CalendarDays, FileText, Bell } from 'lucide-react';
import { useAuth } from '@/lib/auth';

export function LoginPage() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    if (mode === 'login') {
      const { error } = await signIn(email, password);
      if (error) setError(error === 'Invalid login credentials' ? 'بيانات الدخول غير صحيحة' : error);
    } else {
      if (!fullName.trim()) {
        setError('الرجاء إدخال الاسم الكامل');
        setLoading(false);
        return;
      }
      const { error } = await signUp(email, password, fullName);
      if (error) {
        setError(error === 'User already registered' ? 'هذا البريد مسجل مسبقاً' : error);
      } else {
        setError(null);
        setMode('login');
        setEmail('');
        setPassword('');
      }
    }
    setLoading(false);
  }

  return (
    <div className="min-h-screen flex">
      {/* Right side - Brand panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-primary-800 via-primary-900 to-primary-950 relative overflow-hidden">
        {/* Decorative orbs */}
        <div className="absolute inset-0 opacity-20">
          <div className="absolute top-20 right-20 w-72 h-72 rounded-full bg-primary-400 blur-3xl animate-pulse" />
          <div className="absolute bottom-10 left-10 w-96 h-96 rounded-full bg-primary-300 blur-3xl" />
        </div>

        {/* Grid pattern overlay */}
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: `linear-gradient(white 1px, transparent 1px), linear-gradient(90deg, white 1px, transparent 1px)`,
            backgroundSize: '40px 40px',
          }}
        />

        <div className="relative z-10 flex flex-col justify-center px-16 text-white">
          <div className="w-16 h-16 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center mb-8 border border-white/20 shadow-lg">
            <Scale size={36} className="text-white" />
          </div>
          <h1 className="font-display text-4xl font-bold leading-tight mb-4 tracking-tight">
            نظام متابعة القضايا
            <br />
            والجلسات القضائية
          </h1>
          <p className="text-primary-200 text-lg leading-relaxed max-w-md">
            منصة متكاملة لإدارة القضايا والجلسات والمرفقات القضائية، مع نظام تنبيهات ذكي وتقارير شاملة.
          </p>

          <div className="mt-12 space-y-4">
            {[
              { icon: <Scale size={16} />, text: 'إدارة شاملة للقضايا والمعنيين' },
              { icon: <CalendarDays size={16} />, text: 'تتبع الجلسات والمواعيد القضائية' },
              { icon: <Bell size={16} />, text: 'تنبيهات تلقائية قبل المواعيد' },
              { icon: <FileText size={16} />, text: 'تقارير وإحصائيات تفصيلية' },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-3 text-primary-100">
                <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center border border-white/15 backdrop-blur-sm">
                  {item.icon}
                </div>
                <span className="text-sm">{item.text}</span>
              </div>
            ))}
          </div>

          <div className="mt-16 flex items-center gap-2 text-primary-300 text-xs">
            <ShieldCheck size={14} />
            <span>نظام آمن ومحمي</span>
          </div>
        </div>
      </div>

      {/* Left side - Form */}
      <div className="flex-1 flex items-center justify-center px-6 py-12 bg-neutral-50">
        <div className="w-full max-w-md animate-slide-up">
          <div className="lg:hidden flex flex-col items-center justify-center mb-8">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary-500 to-primary-700 text-white flex items-center justify-center shadow-lg shadow-primary-500/30">
              <Scale size={32} />
            </div>
          </div>

          <h2 className="font-display text-2xl font-bold text-neutral-800 text-center mb-2 tracking-tight">
            {mode === 'login' ? 'تسجيل الدخول' : 'إنشاء حساب جديد'}
          </h2>
          <p className="text-sm text-neutral-500 text-center mb-8">
            {mode === 'login' ? 'أدخل بياناتك للوصول إلى النظام' : 'أنشئ حساباً للبدء باستخدام النظام'}
          </p>

          {error && (
            <div className="mb-5 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-error-50 border border-error-200 text-error-700 text-sm animate-fade-in">
              <AlertCircle size={18} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="label">الاسم الكامل</label>
                <div className="relative">
                  <User size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                  <input
                    type="text"
                    value={fullName}
                    onChange={e => setFullName(e.target.value)}
                    className="input pr-10"
                    placeholder="أدخل الاسم الكامل"
                    required
                  />
                </div>
              </div>
            )}

            <div>
              <label className="label">البريد الإلكتروني</label>
              <div className="relative">
                <Mail size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="input pr-10"
                  placeholder="name@example.com"
                  required
                />
              </div>
            </div>

            <div>
              <label className="label">كلمة المرور</label>
              <div className="relative">
                <Lock size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="input pr-10"
                  placeholder="••••••••"
                  required
                  minLength={6}
                />
              </div>
            </div>

            {mode === 'login' && (
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={e => setRemember(e.target.checked)}
                  className="w-4 h-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
                />
                <span className="text-sm text-neutral-600">تذكرني</span>
              </label>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-3 text-base shadow-md shadow-primary-500/20"
            >
              {loading ? <Loader2 size={20} className="animate-spin" /> : (mode === 'login' ? 'تسجيل الدخول' : 'إنشاء الحساب')}
            </button>
          </form>

          <div className="mt-6 text-center">
            <button
              onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(null); }}
              className="text-sm text-primary-600 hover:text-primary-700 font-medium transition-colors"
            >
              {mode === 'login' ? 'ليس لديك حساب؟ أنشئ حساباً جديداً' : 'لديك حساب بالفعل؟ سجل الدخول'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
