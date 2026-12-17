import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ChangePasswordForm from './ChangePasswordForm';

const ADMIN_NAV_ITEMS = [
  {
    to: '/admin/laporan-stok',
    icon: 'bar_chart',
    label: 'Laporan & Stok Slop',
  },
  {
    to: '/admin/kelola-sales',
    icon: 'group_add',
    label: 'Kelola Akun Sales',
  },
  {
    to: '/admin/kelola-harga',
    icon: 'sell',
    label: 'Kelola Harga Rokok',
  },
];

export default function AdminLayout({ children }) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [showPassword, setShowPassword] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      <aside className="print:hidden w-full lg:w-[248px] lg:min-h-screen bg-surface-container-lowest border-b lg:border-b-0 lg:border-r border-outline-variant flex flex-col justify-between p-gutter-lg shrink-0">
        <div className="flex flex-col gap-gutter-xl">
          <div className="flex items-center gap-gutter-sm">
            <div className="w-9 h-9 rounded bg-primary text-on-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                inventory_2
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-title text-title-md text-on-surface">Sentosa Kanvas</span>
              <span className="font-label text-label-md text-on-surface-variant">Portal Admin</span>
            </div>
          </div>

          <nav aria-label="Menu Admin" className="flex flex-col gap-gutter-xs">
            {ADMIN_NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  isActive
                    ? 'flex items-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-primary-container text-on-primary-container font-label'
                    : 'flex items-center gap-gutter-sm px-gutter-md py-2.5 rounded text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface font-label transition-colors duration-state-change'
                }
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="text-label-lg">{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="pt-gutter-lg border-t border-outline-variant flex items-center justify-between gap-gutter-sm">
          <div className="flex flex-col">
            <span className="font-label text-label-lg text-on-surface">
              {user?.name || 'Hendra Wijaya'}
            </span>
            <span className="font-body text-body-md text-on-surface-variant">Admin Gudang</span>
          </div>
          <div className="flex items-center gap-gutter-xs">
            <button
              type="button"
              onClick={() => setShowPassword(true)}
              aria-label="Ubah kata sandi"
              className="inline-flex items-center justify-center w-9 h-9 rounded border border-outline-variant text-on-surface-variant hover:bg-surface-container-low"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                key
              </span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Keluar dari akun"
              className="inline-flex items-center justify-center w-9 h-9 rounded border border-outline-variant text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                logout
              </span>
            </button>
          </div>
        </div>
      </aside>

      <main className="flex-1 p-page-margin lg:p-gutter-xl flex flex-col gap-gutter-lg max-w-[1280px] print:p-0 print:max-w-none">
        {children}
      </main>

      {showPassword && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Ubah kata sandi"
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-gutter-md"
        >
          <div className="bg-surface-container-lowest rounded-md p-gutter-md max-w-md w-full">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowPassword(false)}
                className="font-label text-label-md text-on-surface-variant hover:text-on-surface"
              >
                Tutup
              </button>
            </div>
            <ChangePasswordForm />
          </div>
        </div>
      )}
    </div>
  );
}
