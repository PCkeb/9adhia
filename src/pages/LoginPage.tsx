import { useState, useEffect } from 'react';
import { Scale, Mail, Lock, User, AlertCircle, Loader2, ShieldCheck, CalendarDays, FileText, Bell, ArrowRight, CheckCircle2, KeyRound, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '@/lib/auth';

function translateAuthError(message: string): string {
  const map: Record<string, string> = {
    'Invalid login credentials': 'البريد الإلكتروني أو كلمة المرور غير صحيحة',
    'User already registered': 'هذا البريد مسجل مسبقاً',
    'Email not confirmed': 'لم يتم تأكيد هذا البريد الإلكتروني بعد',
    'Password should be at least 6 characters.': 'كلمة المرور يجب أن تكون 6 أحرف على الأقل',
    'Unable to validate email address: invalid format': 'صيغة البريد الإلكتروني غير صحيحة',
    'Email rate limit exceeded': 'محاولات كثيرة، الرجاء المحاولة بعد دقيقة',
    'For security purposes, you can only request this once every 60 seconds': 'للأمان، يمكن طلب إعادة التعيين مرة كل دقيقة فقط',
  };
  return map[message] ?? message;
}

function passwordStrength(pw: string): { score: number; label: string; color: string } {
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  const labels = ['ضعيفة جداً', 'ضعيفة', 'متوسطة', 'جيدة', 'قوية'];
  const colors = ['bg-error-500', 'bg-error-500', 'bg-accent-500', 'bg-success-500', 'bg-success-600'];
  return { score: Math.min(score, 4), label: labels[Math.min(score, 4)], color: colors[Math.min(score, 4)] };
}

export function LoginPage() {
  const { signIn, signUp, resetPassword, updatePassword } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const hashParams = new URLSearchParams(window.location.hash.substring(1));
    const type = hashParams.get('type');
    if (type === 'recovery') {
      setMode('reset');
    }
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    if (mode === 'login') {
      if (!email.trim() || !password) {
        setError('الرجاء إدخال البريد الإلكتروني وكلمة المرور');
        setLoading(false);
        return;
      }
      const attemptKey = 'login_attempts';
      const maxAttempts = 5;
      const lockoutMs = 60_000;
      const raw = localStorage.getItem(attemptKey);
      const now = Date.now();
      let attempts = 0;
      let firstAttempt = 0;
      if (raw) {
        try { const parsed = JSON.parse(raw); attempts = parsed.count ?? 0; firstAttempt = parsed.first ?? 0; } catch { /* ignore */ }
      }
      if (attempts >= maxAttempts && (now - firstAttempt) < lockoutMs) {
        const waitSec = Math.ceil((lockoutMs - (now - firstAttempt)) / 1000);
        setError(`تم تجاوز عدد المحاولات المسموح. الرجاء المحاولة بعد ${waitSec} ثانية`);
        setLoading(false);
        return;
      }
      if ((now - firstAttempt) >= lockoutMs) {
        attempts = 0;
        firstAttempt = now;
      } else if (attempts === 0) {
        firstAttempt = now;
      }
      const { error } = await signIn(email, password, remember);
      if (error) {
        attempts += 1;
        localStorage.setItem(attemptKey, JSON.stringify({ count: attempts, first: firstAttempt }));
        const remaining = maxAttempts - attempts;
        const baseMsg = translateAuthError(error);
        setError(remaining > 0 ? `${baseMsg} (متبقي ${remaining} محاولات)` : baseMsg);
      } else {
        localStorage.removeItem(attemptKey);
      }
    } else if (mode === 'signup') {
      if (!fullName.trim()) {
        setError('الرجاء إدخال الاسم الكامل');
        setLoading(false);
        return;
      }
      if (password.length < 8) {
        setError('كلمة المرور يجب أن تكون 8 أحرف على الأقل');
        setLoading(false);
        return;
      }
      const { error } = await signUp(email, password, fullName);
      if (error) {
        setError(translateAuthError(error));
      } else {
        setError(null);
        setMode('login');
        setEmail('');
        setPassword('');
      }
    } else if (mode === 'forgot') {
      const { error } = await resetPassword(email);
      if (error) {
        setError(translateAuthError(error));
      } else {
        setSuccess('تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني');
      }
    } else if (mode === 'reset') {
      if (newPassword.length < 8) {
        setError('كلمة المرور يجب أن تكون 8 أحرف على الأقل');
        setLoading(false);
        return;
      }
      if (newPassword !== confirmPassword) {
        setError('كلمتا المرور غير متطابقتين');
        setLoading(false);
        return;
      }
      const { error } = await updatePassword(newPassword);
      if (error) {
        setError(translateAuthError(error));
      } else {
        setSuccess('تم تغيير كلمة المرور بنجاح. يمكنك الآن تسجيل الدخول.');
        setMode('login');
        setNewPassword('');
        setConfirmPassword('');
        window.location.hash = '';
      }
    }
    setLoading(false);
  }

  return (
    <div className="min-h-screen flex">
      {/* Right side - Brand panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-primary-800 via-primary-900 to-primary-950 relative overflow-hidden">
        <div className="absolute inset-0 opacity-20">
          <div className="absolute top-20 right-20 w-72 h-72 rounded-full bg-primary-400 blur-3xl animate-pulse" />
          <div className="absolute bottom-10 left-10 w-96 h-96 rounded-full bg-primary-300 blur-3xl" />
        </div>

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
      <div className="flex-1 flex items-center justify-center px-4 sm:px-6 py-12 bg-neutral-50">
        <div className="w-full max-w-md animate-slide-up">
          <div className="lg:hidden flex flex-col items-center justify-center mb-8">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary-500 to-primary-700 text-white flex items-center justify-center shadow-lg shadow-primary-500/30">
              <Scale size={32} />
            </div>
          </div>

          <h2 className="font-display text-2xl font-bold text-neutral-800 text-center mb-2 tracking-tight">
            {mode === 'login' ? 'تسجيل الدخول'
             : mode === 'signup' ? 'إنشاء حساب جديد'
             : mode === 'forgot' ? 'استعادة كلمة المرور'
             : 'كلمة مرور جديدة'}
          </h2>
          <p className="text-sm text-neutral-500 text-center mb-8 px-2">
            {mode === 'login' ? 'أدخل بياناتك للوصول إلى النظام'
             : mode === 'signup' ? 'أنشئ حساباً للبدء باستخدام النظام'
             : mode === 'forgot' ? 'أدخل بريدك الإلكتروني وسنرسل لك رابط إعادة التعيين'
             : 'أدخل كلمة مرورك الجديدة'}
          </p>

          {error && (
            <div className="mb-5 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-error-50 border border-error-200 text-error-700 text-sm animate-fade-in">
              <AlertCircle size={18} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="mb-5 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-success-50 border border-success-200 text-success-700 text-sm animate-fade-in">
              <CheckCircle2 size={18} className="shrink-0" />
              <span>{success}</span>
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

            {(mode === 'login' || mode === 'signup' || mode === 'forgot') && (
              <div>
                <label className="label">البريد الإلكتروني</label>
                <div className="relative">
                  <Mail size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    onBlur={e => setEmail(e.target.value.trim())}
                    className="input pr-10"
                    placeholder="name@example.com"
                    required
                    dir="ltr"
                  />
                </div>
              </div>
            )}

            {(mode === 'login' || mode === 'signup') && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="label mb-0">كلمة المرور</label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => { setMode('forgot'); setError(null); setSuccess(null); }}
                      className="text-xs text-primary-600 hover:text-primary-700 font-medium transition-colors"
                    >
                      نسيت كلمة المرور؟
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="input pr-10 pl-10"
                    placeholder="••••••••"
                    required
                    minLength={mode === 'signup' ? 8 : 6}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(s => !s)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 transition-colors"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {mode === 'signup' && password && (
                  <div className="mt-2">
                    <div className="flex gap-1 h-1.5">
                      {[0,1,2,3].map(i => (
                        <div key={i} className={`flex-1 rounded-full transition-colors ${i < passwordStrength(password).score ? passwordStrength(password).color : 'bg-neutral-200'}`} />
                      ))}
                    </div>
                    <p className="text-xs text-neutral-500 mt-1">قوة كلمة المرور: {passwordStrength(password).label}</p>
                  </div>
                )}
              </div>
            )}

            {mode === 'reset' && (
              <>
                <div>
                  <label className="label">كلمة المرور الجديدة</label>
                  <div className="relative">
                    <KeyRound size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={newPassword}
                      onChange={e => setNewPassword(e.target.value)}
                      className="input pr-10 pl-10"
                      placeholder="•••••••••"
                      required
                      minLength={8}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(s => !s)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 transition-colors"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {newPassword && (
                    <div className="mt-2">
                      <div className="flex gap-1 h-1.5">
                        {[0,1,2,3].map(i => (
                          <div key={i} className={`flex-1 rounded-full transition-colors ${i < passwordStrength(newPassword).score ? passwordStrength(newPassword).color : 'bg-neutral-200'}`} />
                        ))}
                      </div>
                      <p className="text-xs text-neutral-500 mt-1">قوة كلمة المرور: {passwordStrength(newPassword).label}</p>
                    </div>
                  )}
                </div>
                <div>
                  <label className="label">تأكيد كلمة المرور</label>
                  <div className="relative">
                    <Lock size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={e => setConfirmPassword(e.target.value)}
                      className="input pr-10"
                      placeholder="•••••••••"
                      required
                      minLength={8}
                    />
                  </div>
                </div>
              </>
            )}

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
              {loading
                ? <Loader2 size={20} className="animate-spin" />
                : mode === 'login' ? 'تسجيل الدخول'
                : mode === 'signup' ? 'إنشاء الحساب'
                : mode === 'forgot' ? 'إرسال رابط الاستعادة'
                : 'حفظ كلمة المرور الجديدة'
              }
            </button>
          </form>

          <div className="mt-6 text-center space-y-2">
            {mode === 'forgot' && (
              <button
                onClick={() => { setMode('login'); setError(null); setSuccess(null); }}
                className="flex items-center justify-center gap-1 text-sm text-primary-600 hover:text-primary-700 font-medium transition-colors mx-auto"
              >
                <ArrowRight size={16} />
                العودة لتسجيل الدخول
              </button>
            )}
            {mode === 'reset' && (
              <button
                onClick={() => { setMode('login'); setError(null); setSuccess(null); window.location.hash = ''; }}
                className="flex items-center justify-center gap-1 text-sm text-primary-600 hover:text-primary-700 font-medium transition-colors mx-auto"
              >
                <ArrowRight size={16} />
                العودة لتسجيل الدخول
              </button>
            )}
            {mode !== 'forgot' && mode !== 'reset' && (
              <button
                onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(null); setSuccess(null); }}
                className="text-sm text-primary-600 hover:text-primary-700 font-medium transition-colors"
              >
                {mode === 'login' ? 'ليس لديك حساب؟ أنشئ حساباً جديداً' : 'لديك حساب بالفعل؟ سجل الدخول'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
