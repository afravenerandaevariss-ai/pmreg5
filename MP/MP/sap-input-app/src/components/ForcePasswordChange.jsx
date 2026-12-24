import React, { useState } from 'react';
import { Key, AlertCircle } from 'lucide-react';
import { changePassword } from '../lib/supabaseService';

const inputClass = 'w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 text-sm font-medium focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 focus:outline-none';

/** Layar wajib ganti sandi. Database menolak semua akses data sampai ini selesai. */
export default function ForcePasswordChange({ user, onDone, onLogout }) {
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.next !== form.confirm) {
      setError('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    setSaving(true);
    setError('');
    const { error: err } = await changePassword(form.current, form.next);
    setSaving(false);
    if (err) setError(err);
    else onDone();
  };

  const field = (name, label, autoComplete) => (
    <div className="space-y-1">
      <label htmlFor={`fpc-${name}`} className="text-xs font-bold text-slate-600">{label}</label>
      <input
        id={`fpc-${name}`}
        type="password"
        required
        autoComplete={autoComplete}
        value={form[name]}
        onChange={(e) => setForm({ ...form, [name]: e.target.value })}
        className={inputClass}
      />
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 font-sans flex items-center justify-center p-4">
      <form onSubmit={handleSubmit} className="w-full max-w-md bg-white p-8 rounded-3xl shadow-sm border border-slate-200 space-y-4">
        <div>
          <h1 className="text-xl font-black text-slate-800">Buat kata sandi baru</h1>
          <p className="text-sm text-slate-500 mt-1">
            {user.name || user.nik}, kata sandi lama harus diganti sebelum Anda melanjutkan.
          </p>
        </div>
        {error && (
          <div role="alert" className="bg-red-50 text-red-700 p-3 rounded-xl text-sm border border-red-200 flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {field('current', 'Kata sandi saat ini', 'current-password')}
        {field('next', 'Kata sandi baru', 'new-password')}
        <p className="text-xs text-slate-500">
          Minimal 16 karakter. Cara mudah: gabungkan 5 kata acak dengan tanda hubung. Jangan pakai sandi dari akun lain.
        </p>
        {field('confirm', 'Ulangi kata sandi baru', 'new-password')}
        <button type="submit" disabled={saving} className="w-full py-3 bg-[#064e3b] hover:bg-[#047857] text-white font-bold rounded-xl text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50">
          <Key size={16} />
          {saving ? 'Menyimpan...' : 'Simpan kata sandi'}
        </button>
        <button type="button" onClick={onLogout} className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-700 cursor-pointer">
          Keluar
        </button>
      </form>
    </div>
  );
}
