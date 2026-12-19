import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mail, ArrowRight, Loader2, AlertCircle, CheckCircle2,
  ShieldCheck, Wrench, Receipt, Sparkles, Sun, Moon
} from 'lucide-react';
import { signIn } from '../../api/authApi';
import { useTheme } from '../../context/ThemeContext';
import logoImg from '../../image/logo.png';

const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState('');
  const [isValid, setIsValid] = useState(false);

  const navigate = useNavigate();
  const { isDarkMode, toggleTheme } = useTheme();

  // Auto-redirect if session already active
  useEffect(() => {
    const user = localStorage.getItem('user');
    if (user) {
      navigate('/home', { replace: true });
    }
  }, [navigate]);

  // Real-time Email validation regex
  useEffect(() => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    setIsValid(emailRegex.test(email.trim()));
    if (error) setError('');
  }, [email]);

  const handleSignIn = async (e) => {
    e.preventDefault();
    if (!isValid || isLoading || isSuccess) return;

    localStorage.removeItem('user');
    setIsLoading(true);
    setError('');

    try {
      const result = await signIn(email.trim());
      if (result.success) {
        if (result.otp_skipped) {
          localStorage.setItem('user', JSON.stringify(result.data));
          setIsSuccess(true);
          setTimeout(() => navigate('/home', { replace: true }), 1200);
        } else {
          navigate('/otp', { state: { email: email.trim() } });
        }
      } else {
        setError(result.message || 'Access denied. Please check your registered email.');
      }
    } catch {
      setError('Connection to server failed. Please check if backend is running.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-app-bg text-text-h flex transition-colors duration-300 relative overflow-hidden">
      {/* Top Floating Dark/Light Toggle */}
      <div className="absolute top-5 right-5 z-20">
        <button
          type="button"
          onClick={toggleTheme}
          title={isDarkMode ? 'Light Mode' : 'Dark Mode'}
          className="p-3 rounded-2xl bg-card-bg border border-v-border text-text-m hover:text-q-green shadow-sm transition-all"
        >
          {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </div>

      <div className="w-full flex flex-col lg:flex-row min-h-screen">
        {/* =========================================================
            LEFT COLUMN: SHOWROOM BRANDING & HERO BANNER
           ========================================================= */}
        <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-[#064E3B] via-[#043A2B] to-[#02231B] text-white p-12 lg:p-16 flex-col justify-between relative overflow-hidden">
          {/* Subtle Background Glow Rings */}
          <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-q-green/20 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-emerald-400/15 blur-3xl pointer-events-none" />

          {/* Brand Header */}
          <div className="relative z-10 flex items-center gap-3.5">
            <div className="p-2 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 shadow-lg">
              <img src={logoImg} alt="Q-Stocks" className="w-10 h-10 rounded-xl object-contain bg-white p-1" />
            </div>
            <div>
              <span className="font-black text-2xl tracking-tight block leading-none">Q-Stocks</span>
              <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-emerald-300/80">
                Showroom &amp; Service ERP
              </span>
            </div>
          </div>

          {/* Center Showcase Pitch */}
          <div className="relative z-10 max-w-lg space-y-6 my-auto py-12">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-xs font-bold uppercase tracking-wider text-emerald-300">
              <Sparkles size={13} /> GST 2.0 Ready ERP System
            </span>
            <h1 className="text-4xl lg:text-5xl font-black tracking-tight leading-tight">
              Enterprise POS, Vehicle &amp; Service Management.
            </h1>
            <p className="text-emerald-100/75 text-sm font-medium leading-relaxed">
              Streamline showroom invoicing, serial/chassis number tracking, counter collections, and after-sales service tickets in one unified platform.
            </p>

            {/* Feature Pills */}
            <div className="grid grid-cols-1 gap-3 pt-2">
              <FeatureItem icon={Receipt} title="GST 2.0 Invoicing" desc="Automated CGST, SGST, IGST calculations & A4 / 80mm bills" />
              <FeatureItem icon={Wrench} title="Service &amp; Job Cards" desc="Technician assignments, repairs, SAC 9987 & AMC contracts" />
              <FeatureItem icon={ShieldCheck} title="Serial / Chassis Tracking" desc="Unique chassis, IMEI & warranty tracking at checkout" />
            </div>
          </div>

          {/* Footer Note */}
          <div className="relative z-10 text-[11px] font-bold text-emerald-300/60 uppercase tracking-widest flex items-center justify-between">
            <span>&copy; 2026 Q-Stocks Enterprise</span>
            <span>Version 2.0</span>
          </div>
        </div>

        {/* =========================================================
            RIGHT COLUMN: LOGIN FORM CARD
           ========================================================= */}
        <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 relative">
          <div className="w-full max-w-[430px] space-y-8 animate-in fade-in zoom-in-95 duration-300">
            {/* Mobile-only logo */}
            <div className="text-center lg:hidden space-y-2">
              <img src={logoImg} alt="Q-Stocks" className="w-16 h-16 mx-auto rounded-2xl p-1 bg-card-bg shadow-md border border-v-border" />
              <h1 className="text-2xl font-black text-text-h">Q-Stocks</h1>
              <p className="text-xs text-text-m font-bold uppercase tracking-wider">Showroom &amp; Service ERP</p>
            </div>

            {/* Form Card */}
            <div className="bg-card-bg rounded-[2.5rem] p-8 sm:p-10 border border-v-border shadow-xl shadow-slate-900/5 relative overflow-hidden">
              {/* Success Screen Overlay */}
              {isSuccess && (
                <div className="absolute inset-0 bg-card-bg/95 z-30 flex flex-col items-center justify-center p-8 text-center animate-in fade-in duration-300">
                  <div className="w-20 h-20 bg-q-green/15 rounded-full flex items-center justify-center mb-4">
                    <CheckCircle2 className="w-12 h-12 text-q-green animate-bounce" />
                  </div>
                  <h2 className="text-2xl font-black text-text-h uppercase tracking-tight">Welcome Back!</h2>
                  <p className="text-text-m text-sm mt-2 font-medium">Entering your workspace...</p>
                </div>
              )}

              <div className="mb-8">
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-q-green">
                  Staff Authentication
                </span>
                <h2 className="text-3xl font-black text-text-h tracking-tight uppercase mt-1">
                  Sign In
                </h2>
                <p className="text-xs text-text-m font-medium mt-1.5">
                  Enter your registered work email to access POS &amp; Showroom.
                </p>
              </div>

              <form onSubmit={handleSignIn} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-text-m uppercase tracking-[0.2em] ml-2 block">
                    Registered Email Address
                  </label>
                  <div className="relative group">
                    <div className="absolute left-4 top-1/2 -translate-y-1/2 transition-colors">
                      <Mail
                        className={`w-5 h-5 transition-colors ${
                          isValid ? 'text-q-green' : 'text-text-m/50'
                        }`}
                      />
                    </div>
                    <input
                      type="email"
                      required
                      autoFocus
                      disabled={isLoading || isSuccess}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="manager@example.com"
                      className="w-full pl-12 pr-4 py-4 bg-app-bg border-2 border-v-border rounded-2xl outline-none focus:border-q-green text-text-h font-bold text-sm transition-all placeholder:text-text-m/40 placeholder:font-normal"
                    />
                  </div>
                </div>

                {error && (
                  <div className="flex items-center gap-3 p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-500 text-xs font-bold animate-in zoom-in-95">
                    <AlertCircle className="w-5 h-5 shrink-0" />
                    <p>{error}</p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!isValid || isLoading || isSuccess}
                  className={`w-full py-4 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl flex items-center justify-center gap-2.5 transition-all duration-200 active:scale-98 ${
                    isValid && !isLoading
                      ? 'bg-gradient-to-r from-q-green to-[#00C280] hover:brightness-105 text-white shadow-q-green/25 cursor-pointer'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed shadow-none'
                  }`}
                >
                  {isLoading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <>
                      <span>PROCEED</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              {/* Security Footnote */}
              <div className="mt-8 pt-6 border-t border-v-border flex items-center justify-center gap-2 text-[11px] text-text-m font-bold">
                <ShieldCheck size={14} className="text-q-green" />
                <span>Protected by 2-Factor OTP &amp; 256-bit Encryption</span>
              </div>
            </div>

            <p className="text-center text-text-m text-[10px] font-black tracking-[0.25em] uppercase opacity-50">
              Questbay Enterprise POS &bull; 2026
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

// Sub-component for Left Showcase Points
const FeatureItem = ({ icon: Icon, title, desc }) => (
  <div className="flex items-start gap-3.5 p-3 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-xs">
    <div className="p-2 rounded-xl bg-white/10 text-emerald-300 shrink-0">
      <Icon size={17} />
    </div>
    <div>
      <h3 className="text-xs font-black uppercase text-white tracking-wide">{title}</h3>
      <p className="text-[11px] text-emerald-200/70 font-medium leading-relaxed mt-0.5">{desc}</p>
    </div>
  </div>
);

export default LoginPage;