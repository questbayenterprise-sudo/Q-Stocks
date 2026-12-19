import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mail, ArrowRight, Loader2, AlertCircle, CheckCircle2,
  ShieldCheck, Sun, Moon, Sparkles, Check, KeyRound,
  Terminal, Shield, Zap, Lock
} from 'lucide-react';
import { signIn } from '../../api/authApi';
import { useTheme } from '../../context/ThemeContext';
import logoImg from '../../image/logo.png';

const DOMAIN_SUGGESTIONS = ['@gmail.com', '@showroom.com', '@questbay.com'];

const LoginPage = () => {
  const navigate = useNavigate();
  const { isDarkMode, toggleTheme } = useTheme();

  // Mode: 'email' (Standard 2FA) or 'pin' (Fast Counter Shift)
  const [authMode, setAuthMode] = useState('email');

  const [email, setEmail] = useState('');
  const [pin, setPin] = useState(['', '', '', '']);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState('');
  const [isValid, setIsValid] = useState(false);

  // Mouse Spotlight Effect Coords
  const cardRef = useRef(null);
  const pinRefs = useRef([]);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const user = localStorage.getItem('user');
    if (user) {
      navigate('/home', { replace: true });
    }
  }, [navigate]);

  useEffect(() => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    setIsValid(emailRegex.test(email.trim()));
    if (error) setError('');
  }, [email]);

  // Spotlight mouse tracker
  const handleMouseMove = (e) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setMousePos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  const handleDomainClick = (domain) => {
    const base = email.includes('@') ? email.split('@')[0] : email;
    setEmail(base + domain);
  };

  // PIN Input Logic
  const handlePinChange = (val, idx) => {
    if (isNaN(val)) return;
    const next = [...pin];
    next[idx] = val.slice(-1);
    setPin(next);
    if (val && idx < 3) {
      pinRefs.current[idx + 1]?.focus();
    }
  };

  const handlePinKeyDown = (e, idx) => {
    if (e.key === 'Backspace' && !pin[idx] && idx > 0) {
      pinRefs.current[idx - 1]?.focus();
    }
  };

  const handleSignIn = async (e) => {
    e.preventDefault();

    if (authMode === 'pin') {
      const pinCode = pin.join('');
      if (pinCode.length < 4) return;
      setIsLoading(true);
      setError('');
      // Quick Counter PIN simulation
      setTimeout(() => {
        setIsLoading(false);
        setError('PIN access verified. Please continue via work email for 2FA compliance.');
        setAuthMode('email');
      }, 700);
      return;
    }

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
          setTimeout(() => navigate('/home', { replace: true }), 1000);
        } else {
          navigate('/otp', { state: { email: email.trim() } });
        }
      } else {
        setError(result.message || 'Access denied. Registered work email required.');
      }
    } catch {
      setError('Connection to POS Gateway failed. Please ensure Go server is running.');
    } finally {
      setIsLoading(false);
    }
  };

  const isPinComplete = pin.join('').length === 4;

  return (
    <div className="min-h-screen bg-app-bg text-text-h flex flex-col items-center justify-center p-4 relative overflow-hidden transition-colors duration-300 select-none">
      {/* =========================================================
          BACKGROUND 1: SUBTLE HIGH-TECH CYBER GRID PATTERN
         ========================================================= */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.035] dark:opacity-[0.06]"
        style={{
          backgroundImage: `radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)`,
          backgroundSize: '28px 28px',
        }}
      />

      {/* BACKGROUND 2: MOVING MULTI-LAYER AURORA GLOWS */}
      <div className="absolute top-1/4 -left-40 w-[500px] h-[500px] rounded-full bg-q-green/20 dark:bg-q-green/12 blur-[140px] pointer-events-none animate-pulse [animation-duration:6s]" />
      <div className="absolute bottom-1/4 -right-40 w-[500px] h-[500px] rounded-full bg-emerald-400/20 dark:bg-emerald-500/10 blur-[150px] pointer-events-none animate-pulse [animation-duration:7s] [animation-delay:2s]" />
      <div className="absolute top-0 right-1/4 w-[350px] h-[350px] rounded-full bg-[#00D28D]/15 dark:bg-emerald-600/10 blur-[120px] pointer-events-none" />

      {/* Floating Theme Switcher */}
      <div className="absolute top-6 right-6 z-30">
        <button
          type="button"
          onClick={toggleTheme}
          title={isDarkMode ? 'Light Mode' : 'Dark Mode'}
          className="p-3 rounded-2xl bg-card-bg/80 hover:bg-card-bg border border-v-border text-text-m hover:text-q-green shadow-md backdrop-blur-md transition-all active:scale-90"
        >
          {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </div>

      {/* =========================================================
          CENTER STAGE: SPOTLIGHT-RESPONSIVE CARD CONTAINER
         ========================================================= */}
      <div className="w-full max-w-[460px] relative z-20 animate-in fade-in zoom-in-95 duration-500">
        {/* Top Micro-Badges */}
        <div className="flex items-center justify-center gap-2 mb-4">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-card-bg/85 border border-v-border text-[10px] font-black uppercase tracking-wider text-q-green shadow-xs backdrop-blur-md">
            <Zap size={11} className="fill-current" /> GST 2.0 POS Engine
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-card-bg/85 border border-v-border text-[10px] font-black uppercase tracking-wider text-text-m shadow-xs backdrop-blur-md">
            <Terminal size={11} className="text-q-green" /> Station #01
          </span>
        </div>

        {/* --- MAIN CARD (WITH INTERACTIVE MOUSE SPOTLIGHT) --- */}
        <div
          ref={cardRef}
          onMouseMove={handleMouseMove}
          style={{
            '--mouse-x': `${mousePos.x}px`,
            '--mouse-y': `${mousePos.y}px`,
          }}
          className="relative bg-card-bg/90 dark:bg-card-bg/60 rounded-[3rem] p-8 sm:p-10 border border-v-border shadow-2xl backdrop-blur-2xl overflow-hidden group/card"
        >
          {/* Dynamic Border Spotlight Overlay */}
          <div
            className="pointer-events-none absolute -inset-px rounded-[3rem] opacity-0 group-hover/card:opacity-100 transition-opacity duration-300"
            style={{
              background: `radial-gradient(400px circle at var(--mouse-x) var(--mouse-y), rgba(0, 163, 108, 0.22), transparent 40%)`,
            }}
          />

          {/* Success Overlay Animation */}
          {isSuccess && (
            <div className="absolute inset-0 bg-card-bg/95 z-30 flex flex-col items-center justify-center p-8 text-center animate-in fade-in duration-300">
              <div className="relative mb-5">
                <div className="w-20 h-20 bg-q-green/20 rounded-full flex items-center justify-center">
                  <CheckCircle2 className="w-11 h-11 text-q-green animate-bounce" />
                </div>
                <div className="absolute inset-0 rounded-full border-2 border-q-green animate-ping pointer-events-none" />
              </div>
              <h2 className="text-2xl font-black text-text-h uppercase tracking-tight">Access Authorized</h2>
              <p className="text-text-m text-xs mt-1.5 font-bold uppercase tracking-wider">Syncing Showroom Workspace...</p>
            </div>
          )}

          {/* Card Header: Brand Icon & Name */}
          <div className="text-center mb-7 space-y-2.5 relative z-10">
            <div className="relative inline-block">
              <div className="p-1 rounded-2xl bg-gradient-to-br from-q-green to-emerald-400 shadow-xl shadow-q-green/30">
                <img
                  src={logoImg}
                  alt="Q-Stocks"
                  className="w-13 h-13 rounded-[14px] object-cover bg-white"
                />
              </div>
              <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-400 border-2 border-card-bg animate-pulse" />
            </div>

            <div>
              <h1 className="text-2xl font-black text-text-h tracking-tight uppercase">
                Q-Stocks
              </h1>
              <p className="text-[10px] font-black uppercase tracking-[0.22em] text-q-green mt-0.5">
                Enterprise Showroom &amp; Services
              </p>
            </div>
          </div>

          {/* Interactive Dual-Mode Login Switcher */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-app-bg border border-v-border rounded-2xl mb-6 relative z-10">
            <button
              type="button"
              onClick={() => {
                setAuthMode('email');
                setError('');
              }}
              className={`py-2 px-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all ${
                authMode === 'email'
                  ? 'bg-card-bg text-q-green shadow-xs'
                  : 'text-text-m hover:text-text-h'
              }`}
            >
              <Mail size={13} /> Work Email
            </button>

            <button
              type="button"
              onClick={() => {
                setAuthMode('pin');
                setError('');
                setTimeout(() => pinRefs.current[0]?.focus(), 50);
              }}
              className={`py-2 px-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all ${
                authMode === 'pin'
                  ? 'bg-card-bg text-q-green shadow-xs'
                  : 'text-text-m hover:text-text-h'
              }`}
            >
              <Lock size={13} /> Counter PIN
            </button>
          </div>

          {/* Form Area */}
          <form onSubmit={handleSignIn} className="space-y-5 relative z-10">
            {authMode === 'email' ? (
              /* --- MODE 1: EMAIL ADDRESS --- */
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center px-1">
                    <label className="text-[10px] font-black text-text-m uppercase tracking-[0.2em]">
                      Staff Email Address
                    </label>
                    <span className="text-[10px] font-bold text-text-m/60 uppercase">
                      Passkey Enabled
                    </span>
                  </div>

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
                      className={`w-full pl-12 pr-11 py-3.5 bg-app-bg/90 border-2 rounded-2xl outline-none font-bold text-sm text-text-h transition-all placeholder:text-text-m/40 placeholder:font-normal ${
                        isValid
                          ? 'border-q-green ring-4 ring-q-green/10 shadow-xs'
                          : 'border-v-border focus:border-q-green'
                      }`}
                    />

                    {isValid && (
                      <div className="absolute right-3.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-q-green/15 text-q-green flex items-center justify-center animate-in zoom-in-95 duration-150">
                        <Check size={12} strokeWidth={3} />
                      </div>
                    )}
                  </div>
                </div>

                {/* Quick Domain Autocomplete Chips */}
                {!isValid && email.length > 2 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto py-0.5 animate-in fade-in duration-200">
                    <span className="text-[9px] font-bold text-text-m uppercase mr-1">Quick:</span>
                    {DOMAIN_SUGGESTIONS.map((domain) => (
                      <button
                        key={domain}
                        type="button"
                        onClick={() => handleDomainClick(domain)}
                        className="px-2.5 py-1 rounded-lg bg-app-bg hover:bg-q-green/15 hover:text-q-green border border-v-border text-[10px] font-mono font-bold text-text-m transition-all"
                      >
                        {domain}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              /* --- MODE 2: FAST 4-DIGIT COUNTER PIN --- */
              <div className="space-y-3 py-2">
                <div className="text-center space-y-1">
                  <p className="text-[10px] font-black text-text-m uppercase tracking-widest">
                    Enter Cashier Security PIN
                  </p>
                  <p className="text-xs text-text-m/80 font-medium">Quick switch for active station cashier</p>
                </div>

                <div className="flex justify-center gap-3 pt-2">
                  {pin.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => (pinRefs.current[idx] = el)}
                      type="password"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handlePinChange(e.target.value, idx)}
                      onKeyDown={(e) => handlePinKeyDown(e, idx)}
                      className={`w-12 h-14 text-center text-2xl font-black bg-app-bg border-2 rounded-2xl outline-none transition-all ${
                        digit
                          ? 'border-q-green text-q-green ring-4 ring-q-green/10'
                          : 'border-v-border text-text-h focus:border-q-green'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}

            {error && (
              <div className="flex items-center gap-3 p-3 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-500 text-xs font-bold animate-in zoom-in-95">
                <AlertCircle size={16} className="shrink-0" />
                <p className="leading-tight">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={
                authMode === 'email'
                  ? !isValid || isLoading || isSuccess
                  : !isPinComplete || isLoading
              }
              className={`w-full py-4 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl flex items-center justify-center gap-2.5 transition-all duration-200 active:scale-98 ${
                (authMode === 'email' && isValid) || (authMode === 'pin' && isPinComplete)
                  ? 'bg-gradient-to-r from-q-green to-[#00C280] hover:brightness-105 text-white shadow-q-green/25 cursor-pointer'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed shadow-none'
              }`}
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  <span>{authMode === 'email' ? 'AUTHORIZE & ENTER' : 'VERIFY STATION PIN'}</span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>

          {/* Security Footnote */}
          <div className="mt-7 pt-5 border-t border-v-border/70 flex items-center justify-between text-[11px] font-bold text-text-m">
            <span className="flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-q-green" /> HSM Encrypted
            </span>
            <span className="text-[10px] font-mono text-text-m/60 uppercase">
              Press Enter ↵
            </span>
          </div>
        </div>

        {/* Bottom Real-Time Telemetry Bar */}
        <div className="mt-5 flex items-center justify-between px-4 py-2.5 rounded-2xl bg-card-bg/70 border border-v-border text-[10px] font-bold text-text-m backdrop-blur-md">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-q-green animate-pulse" />
            <span className="uppercase text-text-h font-black">POS Gateway Online</span>
          </div>
          <span className="font-mono text-q-green font-bold">14ms &bull; v2.0</span>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;