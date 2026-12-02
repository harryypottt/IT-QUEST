import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import api from '../services/api';

export default function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    const emailParam = searchParams.get('email');
    if (emailParam) {
      setEmail(emailParam);
    }
  }, [searchParams]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    if (!email.trim() || !code.trim()) {
      setError('Mangyaring ilagay ang iyong email at ang 6-digit verification code.');
      return;
    }

    if (code.trim().length !== 6) {
      setError('Ang verification code ay dapat may 6 na numero.');
      return;
    }

    setIsLoading(true);

    try {
      const response = await api.post('/auth/verify-email', {
        email: email.trim().toLowerCase(),
        code: code.trim(),
      });

      if (response.data && response.data.success) {
        setSuccessMessage(response.data.message || 'Account successfully verified!');
        setTimeout(() => {
          navigate('/login', { replace: true });
        }, 2000);
      } else {
        setError(response.data?.message || 'Nagkaroon ng problema sa pag-verify.');
      }
    } catch (err: any) {
      console.error('Verify Email Error:', err);
      setError(
        err.response?.data?.message || 'Maling verification code o nagka-error sa server.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const inputClass =
    'w-full rounded-xl border border-white/10 bg-[#101a20] px-4 py-3.5 text-center text-2xl font-bold tracking-[0.5em] text-white outline-none transition placeholder:text-gray-600 placeholder:tracking-normal placeholder:font-normal focus:border-emerald-400/60 focus:ring-2 focus:ring-emerald-400/10';
  const labelClass = 'mb-2 block text-sm font-medium text-gray-300 text-center';

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-quest-bg px-4 py-10 text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(16,185,129,0.12),transparent_45%),radial-gradient(ellipse_at_bottom_right,rgba(34,211,238,0.08),transparent_45%)]" />
      
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative w-full max-w-md"
      >
        <div className="mb-7 text-center">
          <Link
            to="/login"
            className="mb-5 inline-flex items-center gap-2 text-sm text-gray-400 transition hover:text-emerald-400"
          >
            <i className="ri-arrow-left-line" /> Back to Sign In
          </Link>
          
          <div className="mb-4 flex items-center justify-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-400/10 text-emerald-400">
              <i className="ri-mail-check-line text-2xl" />
            </div>
            <span className="text-3xl font-extrabold tracking-tight">
              IT <span className="text-emerald-400">Quest</span>
            </span>
          </div>

          <h1 className="text-2xl font-bold sm:text-3xl">
            Email Verification
          </h1>
          <p className="mt-2 text-sm text-gray-400">
            Nagpadala kami ng 6-digit verification code sa iyong PTC Gmail inbox.
          </p>
        </div>

        <div className="rounded-3xl border border-white/10 bg-[#101a20]/95 p-6 shadow-2xl sm:p-8">
          <form onSubmit={handleVerify} className="space-y-5">
            <div>
              <label className={labelClass} htmlFor="verify-email">
                Email Address
              </label>
              <input
                id="verify-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@paterostechnologicalcollege.edu.ph"
                className="w-full rounded-xl border border-white/10 bg-[#101a20] px-4 py-3 text-sm text-white outline-none transition placeholder:text-gray-500 focus:border-emerald-400/60 focus:ring-2 focus:ring-emerald-400/10"
                required
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="verify-code">
                6-Digit OTP Code
              </label>
              <input
                id="verify-code"
                type="text"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                placeholder="------"
                className={inputClass}
                required
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-300 text-center"
              >
                <i className="ri-error-warning-line mr-2" />
                {error}
              </div>
            )}

            {successMessage && (
              <div
                role="alert"
                className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-300 text-center"
              >
                <i className="ri-checkbox-circle-line mr-2" />
                {successMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 px-5 py-3.5 font-semibold text-[#07110e] transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoading ? (
                <>
                  <i className="ri-loader-4-line animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  Verify Account
                  <i className="ri-arrow-right-line" />
                </>
              )}
            </button>
          </form>
        </div>

        <p className="mt-5 text-center text-xs text-gray-600">
          IT Quest · Pateros Technological College
        </p>
      </motion.div>
    </div>
  );
}