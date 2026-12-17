import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getHomeRouteForRole } from '../services/authApi';

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [userId, setUserId] = useState('hendra.admin@sentosakanvas.id');
  const [password, setPassword] = useState('kanvas2026');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberSession, setRememberSession] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showFeedback, setShowFeedback] = useState(false);

  useEffect(() => {
    document.title = 'Login — Sentosa Kanvas';
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setShowFeedback(false);
    setIsSubmitting(true);

    try {
      const user = await login({
        identifier: userId.trim(),
        password,
        rememberMe: rememberSession,
      });
      setShowFeedback(true);
      setTimeout(() => {
        navigate(getHomeRouteForRole(user.role), { replace: true });
      }, 200);
    } catch (err) {
      setErrorMsg(
        err.message || 'Gagal menghubungi server autentikasi. Pastikan backend & Redis aktif.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-page-margin">
      <div className="w-full max-w-[420px] flex flex-col gap-gutter-lg">
        {/* Brand Header */}
        <header className="flex flex-col items-center text-center gap-gutter-sm">
          <div className="w-12 h-12 rounded-md bg-primary text-on-primary flex items-center justify-center shadow-sm">
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
              inventory_2
            </span>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg text-on-surface">Sentosa Kanvas</h1>
            <p className="font-body text-body-md text-on-surface-variant text-pretty">
              Sistem pencatatan stok slop rokok &amp; penjualan sales harian
            </p>
          </div>
        </header>

        {/* Login Card */}
        <section className="bg-surface-container-lowest rounded-md p-gutter-xl shadow-sm border border-outline-variant flex flex-col gap-gutter-lg">
          <form className="flex flex-col gap-gutter-md" onSubmit={handleSubmit}>
            {/* Email / ID / Phone Field */}
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">
                Email, ID Sales, atau No. HP
              </span>
              <div className="relative flex items-center">
                <span
                  className="material-symbols-outlined absolute left-3 text-on-surface-variant text-[20px] pointer-events-none"
                  aria-hidden="true"
                >
                  person
                </span>
                <input
                  type="text"
                  required
                  value={userId}
                  onChange={(e) => {
                    setUserId(e.target.value);
                    setErrorMsg('');
                    setShowFeedback(false);
                  }}
                  placeholder="nama@sentosakanvas.id atau SLS-014"
                  className="w-full rounded bg-surface-container-lowest border border-outline-variant pl-10 pr-gutter-md py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </div>
            </label>

            {/* Password Field */}
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Kata Sandi</span>
              <div className="relative flex items-center">
                <span
                  className="material-symbols-outlined absolute left-3 text-on-surface-variant text-[20px] pointer-events-none"
                  aria-hidden="true"
                >
                  lock
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setErrorMsg('');
                    setShowFeedback(false);
                  }}
                  placeholder="Masukkan kata sandi"
                  autoComplete="current-password"
                  className="w-full rounded bg-surface-container-lowest border border-outline-variant pl-10 pr-10 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label="Tampilkan atau sembunyikan kata sandi"
                  className="absolute right-2.5 text-on-surface-variant hover:text-on-surface p-1 rounded"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </label>

            <div className="flex items-center justify-between pt-gutter-xs">
              <label className="inline-flex items-center gap-gutter-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberSession}
                  onChange={(e) => setRememberSession(e.target.checked)}
                  className="rounded-sm border-outline-variant text-primary focus:ring-primary"
                />
                <span className="font-body text-body-md text-on-surface-variant">
                  Ingat sesi perangkat ini
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full inline-flex items-center justify-center gap-gutter-sm bg-primary text-on-primary px-gutter-lg py-3 rounded font-label transition-colors duration-state-change ease-state-change hover:opacity-90 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 mt-gutter-xs"
            >
              <span className="text-label-lg">
                {isSubmitting ? 'Memverifikasi...' : 'Masuk ke Sistem'}
              </span>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_forward
              </span>
            </button>

            {errorMsg && (
              <p
                role="alert"
                className="text-body-md text-on-error-container bg-error-container px-gutter-md py-2.5 rounded text-center"
              >
                {errorMsg}
              </p>
            )}

            {showFeedback && (
              <p
                role="status"
                className="text-body-md text-on-secondary-container bg-secondary-container px-gutter-md py-2.5 rounded text-center"
              >
                <span>Berhasil masuk. Mengalihkan ke dasbor...</span>
              </p>
            )}
          </form>
        </section>

        <footer className="text-center">
          <p className="font-body text-body-md text-on-surface-variant">
            Akun sales didaftarkan langsung oleh Admin Gudang.
          </p>
        </footer>
      </div>
    </main>
  );
}
