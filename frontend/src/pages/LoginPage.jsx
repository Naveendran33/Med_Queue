import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { ROLE_HOME, useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [showPassword, setShowPassword] = useState(false);

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [successMsg, setSuccessMsg] = useState('');

  const clearFeedback = () => {
    setErrorMsg('');
    setFieldErrors({});
    setSuccessMsg('');
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    clearFeedback();
    setSubmitting(true);
    try {
      const res = await login(loginEmail.trim(), loginPassword);
      navigate(ROLE_HOME[res.role] || '/patient', { replace: true });
    } catch (err) {
      setErrorMsg(err.message);
      if (err.fieldErrors) setFieldErrors(err.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    clearFeedback();
    setSubmitting(true);
    try {
      await register({
        fullName: regName.trim(),
        email: regEmail.trim(),
        phone: regPhone.trim(),
        password: regPassword,
      });
      setLoginEmail(regEmail.trim());
      setLoginPassword('');
      setRegName('');
      setRegEmail('');
      setRegPhone('');
      setRegPassword('');
      setMode('login');
      setSuccessMsg('Account created. Sign in with your email and password.');
    } catch (err) {
      setErrorMsg(err.message);
      if (err.fieldErrors) setFieldErrors(err.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#faf9f6] flex flex-col lg:flex-row">
      {/* Left Warm Charcoal Editorial Brand Panel — Figma v2 Screen 01 */}
      <aside className="bg-[#141413] lg:w-[540px] xl:w-[580px] lg:min-h-screen shrink-0 px-7 sm:px-14 lg:px-16 py-10 lg:py-14 flex flex-col justify-between gap-12">
        <BrandLogo dark />

        <div className="flex flex-col gap-5 max-w-[430px]">
          <span className="font-mono font-bold text-[11px] tracking-[0.08em] text-[#e8f0ec] uppercase">
            Outpatient care, without the wait.
          </span>
          <h1 className="text-[32px] sm:text-[40px] font-bold text-[#f8f7f4] leading-[1.14] tracking-[-0.025em]">
            Know your turn before you step into the clinic.
          </h1>
          <p className="text-[15px] text-[#8c8982] leading-[1.58]">
            Real-time doctor queues, transparent daily token limits, and calm front-desk triage in one unified hospital
            workspace.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-6 pt-6 border-t border-[#262c29] max-w-[430px]">
          <div className="flex flex-col gap-1">
            <span className="font-mono font-bold text-[18px] text-[#f8f7f4]">3-Tier</span>
            <span className="text-[12px] text-[#8c8982]">Daily token quotas</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="font-mono font-bold text-[18px] text-[#f8f7f4]">Live</span>
            <span className="text-[12px] text-[#8c8982]">Waiting room display</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="font-mono font-bold text-[18px] text-[#f8f7f4]">1-Tap</span>
            <span className="text-[12px] text-[#8c8982]">Missed call re-entry</span>
          </div>
        </div>
      </aside>

      {/* Right Serene Centered Auth Stage */}
      <main className="flex-1 flex items-center justify-center px-5 py-6 sm:px-12">
        <div className="w-full max-w-[440px] bg-white border border-[#e8e5df] rounded-[16px] p-7 sm:p-8 flex flex-col gap-5">
          {/* Pill Segmented Tabs */}
          <div className="bg-[#f3f1ec] p-1 rounded-full flex gap-1" role="tablist" aria-label="Account mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                clearFeedback();
              }}
              className={`flex-1 py-2.5 px-4 rounded-full text-[13px] transition-colors ${
                mode === 'login'
                  ? 'bg-white text-[#141413] font-semibold'
                  : 'text-[#5c5a55] font-medium hover:text-[#141413]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                clearFeedback();
              }}
              className={`flex-1 py-2.5 px-4 rounded-full text-[13px] transition-colors ${
                mode === 'register'
                  ? 'bg-white text-[#141413] font-semibold'
                  : 'text-[#5c5a55] font-medium hover:text-[#141413]'
              }`}
            >
              Create Account
            </button>
          </div>

          {successMsg && (
            <div
              role="status"
              aria-live="polite"
              className="bg-[#e8f0ec] text-[#1b4332] rounded-[10px] px-4 py-3 text-[13px] font-medium"
            >
              {successMsg}
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              aria-live="assertive"
              className="bg-[#fdecec] text-[#c92a2a] rounded-[10px] px-4 py-3 text-[13px] font-medium"
            >
              {errorMsg}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="flex flex-col gap-5" aria-labelledby="auth-heading">
              <div className="flex flex-col gap-1">
                <h2 id="auth-heading" className="text-[24px] font-bold tracking-[-0.02em] text-[#141413]">
                  Welcome back
                </h2>
                <p className="text-[13px] text-[#5c5a55]">Sign in with your hospital or patient account.</p>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="login-email" className="text-[12px] font-semibold text-[#5c5a55]">
                  Email address
                </label>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="username"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="next"
                  placeholder="you@hospital.com"
                  value={loginEmail}
                  onChange={(e) => {
                    setLoginEmail(e.target.value);
                    if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }));
                  }}
                  aria-invalid={Boolean(fieldErrors.email)}
                  className="h-[44px] w-full rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3.5 text-[14px] text-[#141413] placeholder:text-[#8c8982] focus:bg-white focus:border-[#1b4332]"
                />
                {fieldErrors.email && <span className="text-[12px] font-medium text-[#c92a2a]">{fieldErrors.email}</span>}
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="login-password" className="text-[12px] font-semibold text-[#5c5a55]">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    enterKeyHint="done"
                    placeholder="Enter your password"
                    value={loginPassword}
                    onChange={(e) => {
                      setLoginPassword(e.target.value);
                      if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: '' }));
                    }}
                    aria-invalid={Boolean(fieldErrors.password)}
                    className="h-[44px] w-full rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] pl-3.5 pr-11 text-[14px] text-[#141413] placeholder:text-[#8c8982] focus:bg-white focus:border-[#1b4332]"
                  />
                  <button
                    type="button"
                    aria-pressed={showPassword}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-[8px] text-[#8c8982] hover:text-[#141413] hover:bg-[#f3f1ec]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <span className="text-[12px] font-medium text-[#c92a2a]">{fieldErrors.password}</span>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-[#1b4332] hover:bg-[#133124] disabled:opacity-60 text-[#f8f7f4] font-semibold text-[14px] py-3 px-5 rounded-full transition-colors"
              >
                {submitting ? 'Signing In...' : 'Sign In'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="flex flex-col gap-3" aria-labelledby="reg-heading">
              <div className="flex flex-col gap-1">
                <h2 id="reg-heading" className="text-[24px] font-bold tracking-[-0.02em] text-[#141413]">
                  Create account
                </h2>
                <p className="text-[13px] text-[#5c5a55]">
                  Register once to book tokens for yourself, family, or friends.
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="reg-name" className="text-[12px] font-semibold text-[#5c5a55]">
                  Full name
                </label>
                <input
                  id="reg-name"
                  name="fullName"
                  type="text"
                  required
                  autoComplete="name"
                  placeholder="Ananya Sharma"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  className="h-[42px] w-full rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3.5 text-[14px] text-[#141413] placeholder:text-[#8c8982] focus:bg-white focus:border-[#1b4332]"
                />
                {fieldErrors.fullName && (
                  <span className="text-[12px] font-medium text-[#c92a2a]">{fieldErrors.fullName}</span>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="reg-email" className="text-[12px] font-semibold text-[#5c5a55]">
                  Email address
                </label>
                <input
                  id="reg-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="ananya@example.com"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  className="h-[42px] w-full rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3.5 text-[14px] text-[#141413] placeholder:text-[#8c8982] focus:bg-white focus:border-[#1b4332]"
                />
                {fieldErrors.email && <span className="text-[12px] font-medium text-[#c92a2a]">{fieldErrors.email}</span>}
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="reg-phone" className="text-[12px] font-semibold text-[#5c5a55]">
                  Phone number
                </label>
                <input
                  id="reg-phone"
                  name="phone"
                  type="tel"
                  required
                  maxLength={20}
                  autoComplete="tel"
                  placeholder="9876543210"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  className="h-[42px] w-full rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] px-3.5 text-[14px] text-[#141413] placeholder:text-[#8c8982] focus:bg-white focus:border-[#1b4332]"
                />
                {fieldErrors.phone && <span className="text-[12px] font-medium text-[#c92a2a]">{fieldErrors.phone}</span>}
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="reg-password" className="text-[12px] font-semibold text-[#5c5a55]">
                  Password (min 8 characters)
                </label>
                <div className="relative">
                  <input
                    id="reg-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    className="h-[42px] w-full rounded-[10px] border border-[#d4cfc5] bg-[#faf9f6] pl-3.5 pr-11 text-[14px] text-[#141413] placeholder:text-[#8c8982] focus:bg-white focus:border-[#1b4332]"
                  />
                  <button
                    type="button"
                    aria-pressed={showPassword}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-[8px] text-[#8c8982] hover:text-[#141413] hover:bg-[#f3f1ec]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <span className="text-[12px] font-medium text-[#c92a2a]">{fieldErrors.password}</span>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-[#1b4332] hover:bg-[#133124] disabled:opacity-60 text-[#f8f7f4] font-semibold text-[14px] py-3 px-5 rounded-full transition-colors mt-1"
              >
                {submitting ? 'Creating Account...' : 'Create Account'}
              </button>
            </form>
          )}

          <div className="pt-2 border-t border-[#e8e5df] flex justify-center">
            <Link
              to="/tv"
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#1b4332] hover:text-[#133124]"
            >
              Open Waiting Room TV Display <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
