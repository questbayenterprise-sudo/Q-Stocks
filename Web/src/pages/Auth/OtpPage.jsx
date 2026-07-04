import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { 
  KeyRound, ArrowRight, Loader2, 
  AlertCircle, CheckCircle2, Mail, 
  RefreshCw 
} from 'lucide-react';
import api from '../../api/axiosInstance'; // Your axios instance

const OtpPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const email = location.state?.email || "";

  const [otp, setOtp] = useState(new Array(6).fill(""));
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState('');
  const [timer, setTimer] = useState(120); // 2 Minute timer
  
  // Create refs to automatically switch focus between boxes
  const inputRefs = useRef([]);

  useEffect(() => {
    // If user tries to access /otp directly without coming from Login
    if (!email) {
      navigate('/');
      return;
    }

    // Timer logic
    if (timer > 0) {
      const interval = setInterval(() => setTimer(prev => prev - 1), 1000);
      return () => clearInterval(interval);
    }
  }, [timer, email, navigate]);

  const handleChange = (element, index) => {
    if (isNaN(element.value)) return false;

    const newOtp = [...otp];
    newOtp[index] = element.value;
    setOtp(newOtp);

    // Focus next input
    if (element.value && index < 5) {
      inputRefs.current[index + 1].focus();
    }
  };

  const handleKeyDown = (e, index) => {
    // Handle backspace
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      inputRefs.current[index - 1].focus();
    }
  };

  const handleVerify = async (e) => {
    if (e) e.preventDefault();
    const otpCode = otp.join("");
    if (otpCode.length < 6) return;

    setIsLoading(true);
    setError('');

    try {
      const response = await api.post('/Verify_OTP', {
        email: email,
        otp: otpCode
      });

      if (response.data.success) {
        setIsSuccess(true);
        // Save user data (Matching your Go backend naming 'UserType')
        localStorage.setItem('user', JSON.stringify(response.data.data));
        
        // Short delay for success animation
        setTimeout(() => {
          navigate('/home', { replace: true });
        }, 1500);
      } else {
        setError(response.data.message || 'Invalid code. Please try again.');
        setIsLoading(false);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Verification failed. Server unreachable.');
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    if (timer > 0) return;
    
    setIsLoading(true);
    try {
      await api.post('/Send_OTP', { email });
      setTimer(120);
      setError('');
      setOtp(new Array(6).fill(""));
    } catch (err) {
      setError('Failed to resend OTP.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-app-bg p-4 transition-colors duration-300">
      <div className="w-full max-w-[450px]">
        
        <div className="bg-card-bg rounded-[3rem] shadow-2xl p-8 md:p-12 border border-border-v relative overflow-hidden">
          
          {/* Success Overlay */}
          {isSuccess && (
            <div className="absolute inset-0 bg-card-bg z-20 flex flex-col items-center justify-center p-8 text-center animate-in fade-in duration-500">
              <div className="w-20 h-20 bg-q-green/10 rounded-full flex items-center justify-center mb-4">
                <CheckCircle2 className="w-12 h-12 text-q-green animate-bounce" />
              </div>
              <h2 className="text-2xl font-black text-text-h uppercase">Verified!</h2>
              <p className="text-text-m mt-2 font-medium">Entering Dashboard...</p>
            </div>
          )}

          <div className="mb-10 text-center">
            <div className="w-16 h-16 bg-q-green/10 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <KeyRound className="w-8 h-8 text-q-green" />
            </div>
            <h2 className="text-2xl font-black text-text-h tracking-tight uppercase">Verify Code</h2>
            <p className="text-text-m text-xs font-bold mt-2 uppercase tracking-widest opacity-60">
              Sent to {email}
            </p>
          </div>

          <form onSubmit={handleVerify} className="space-y-8">
            {/* OTP Input Boxes */}
            <div className="flex justify-between gap-2">
              {otp.map((data, index) => (
                <input
                  key={index}
                  type="text"
                  maxLength="1"
                  ref={el => inputRefs.current[index] = el}
                  value={data}
                  onChange={e => handleChange(e.target, index)}
                  onKeyDown={e => handleKeyDown(e, index)}
                  disabled={isLoading || isSuccess}
                  className="w-12 h-14 md:w-14 md:h-16 text-center text-xl font-black bg-app-bg border-2 border-border-v rounded-xl outline-none focus:border-q-green text-text-h transition-all"
                />
              ))}
            </div>

            {error && (
              <div className="flex items-center gap-3 p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-500 text-xs font-bold animate-in zoom-in-95">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <p>{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={otp.join("").length < 6 || isLoading || isSuccess}
              className="w-full bg-q-green hover:bg-q-green-dark active:scale-[0.97] disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-black py-5 rounded-2xl shadow-xl shadow-q-green/20 transition-all flex items-center justify-center gap-3"
            >
              {isLoading ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : (
                <>
                  VERIFY & PROCEED
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>

            {/* Resend Logic */}
            <div className="text-center">
              <p className="text-text-m text-xs font-bold uppercase tracking-widest">
                Didn't receive code?
              </p>
              <button
                type="button"
                onClick={handleResend}
                disabled={timer > 0 || isLoading}
                className={`mt-2 flex items-center gap-2 mx-auto text-sm font-black transition-colors ${
                  timer > 0 ? 'text-text-m opacity-30' : 'text-q-green hover:text-q-green-dark'
                }`}
              >
                <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
                {timer > 0 ? `RESEND IN ${timer}S` : 'RESEND NOW'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default OtpPage;