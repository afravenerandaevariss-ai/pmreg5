import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Upload, FileSpreadsheet, Download, ChevronDown, ChevronUp, ChevronRight, CheckCircle, AlertCircle, Trash2, Calendar, Clock, User, FileText, Search, Filter, LogOut, Menu, Bell, MessageSquare, Database, ClipboardList, Settings, ChevronsLeft, ChevronsRight, LayoutDashboard, Plus, Minus, Activity, Share2, Copy, ClipboardCheck, Truck, Leaf, Flame, Zap, Cog, Wind, Hammer, Wrench, BookOpen, Eye, EyeOff, RefreshCw, ExternalLink, Lock, X, Edit3, Key, Check, ArrowRight, Terminal, BarChart2, Coins, Fuel, MapPin, Layers, Briefcase } from 'lucide-react';
import { parseMasterEQ, parseRegionalMP, exportToSAP, parseHierarchyReference } from './utils/excel';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';
import * as XLSX from 'xlsx';
import DailyDashboard from './components/DailyDashboard';
import MonitoringDashboard from './components/MonitoringDashboard';
import SAPVerificationView from './components/SAPVerificationView';
import VehicleMonitoringView from './components/VehicleMonitoringView';
import RekapMonitoringView from './components/RekapMonitoringView';
import SAPTransactionGuideView from './components/SAPTransactionGuideView';
import BeritaAcaraView from './components/BeritaAcaraView';
import Dendrogram from './components/ui/Dendrogram';
import AfraChatbot from './components/AfraChatbot';
import WorkOrderMonitoringView from './components/WorkOrderMonitoringView';
import NormaPMReferenceView from './components/NormaPMReferenceView';
import AdminInbox from './components/AdminInbox';
import KnowledgeBaseManager from './components/KnowledgeBaseManager';
import DocsKnowledgeBaseView from './components/DocsKnowledgeBaseView';
import { supabase, IS_DEV_ENV } from './lib/supabase';

const T_MASTER_EQ   = 'master_equipment';
const T_HIERARCHY   = 'hierarchy_data';

import { 
  uploadMasterEquipment, 
  fetchMasterEquipment, 
  uploadHierarchyData, 
  fetchHierarchyData,
  bulkUpdateReadings,
  getSystemConfig,
  saveSystemConfig,
  deleteSystemConfig,
  loginUser,
  createUser,
  updateUser,
  deleteUser,
  fetchAllUsers,
  getUserByNik
} from './lib/supabaseService';

function HeaderClock() {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="hidden lg:block text-xs text-slate-700 font-semibold bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200">
      {format(currentTime, "dd MMMM yyyy, HH : mm : ss", { locale: id })}
    </div>
  );
}


function DevWebLockView({ onUnlock }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleUnlock = (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const u = (username || '').trim();
    const p = (password || '').trim();

    if (u === 'Admin' && p === 'Akuhebat#1') {
      setTimeout(() => {
        setLoading(false);
        onUnlock();
      }, 200);
    } else {
      setLoading(false);
      setError('Kunci Web DEV salah! Username atau Password tidak sesuai.');
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-slate-900 font-sans relative overflow-hidden">
      <div
        className="absolute inset-0 z-0 bg-cover bg-center opacity-10 grayscale pointer-events-none"
        style={{ backgroundImage: "url('/sawit.jpg')" }}
      />
      <div className="absolute inset-0 z-0 bg-[#064e3b]/85" />

      <div className="relative z-10 flex-1 flex flex-col justify-center items-center px-4 py-12">
        <div className="flex items-center gap-3 bg-white px-5 py-2.5 rounded-2xl border border-slate-200 shadow-sm mb-8">
          <img src="/danantara-indonesia_800.png" alt="Danantara" width={800} height={800} className="h-6 w-auto object-contain" />
          <div className="w-[1px] h-5 bg-slate-200" />
          <img src="/Logo_BUMN_Untuk_Indonesia_2020.svg.webp" alt="BUMN" width={1280} height={230} className="h-4.5 w-auto object-contain" />
          <div className="w-[1px] h-5 bg-slate-200" />
          <img src="/Logo_Holding_Perkebunan_Nusantara_III.png" alt="Holding Perkebunan Nusantara III" width={2959} height={1466} className="h-6 w-auto object-contain" />
          <div className="w-[1px] h-5 bg-slate-200" />
          <img src="/logo ptpnimages.png" alt="PTPN IV" width={225} height={225} className="h-6 w-auto object-contain" />
        </div>

        <div className="w-full max-w-md bg-white p-8 md:p-9 rounded-2xl shadow-lg border border-slate-200">
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-14 h-14 bg-[#064e3b] rounded-2xl flex items-center justify-center text-white shadow-sm mb-4">
              <Lock size={26} className="text-white" aria-hidden="true" />
            </div>
            <p className="text-[11px] font-bold text-amber-800 uppercase tracking-wider mb-1">
              Lingkungan DEV Terkunci
            </p>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Kunci Web devpmreg5
            </h1>
            <p className="text-slate-600 text-xs mt-1.5 leading-relaxed">
              Masukkan kredensial pengembang untuk membuka akses ke portal DEV PM SAP.
            </p>
          </div>

          {error && (
            <div role="alert" className="bg-red-50 text-red-700 p-3 rounded-xl mb-5 text-xs font-medium border border-red-200 flex items-center gap-2">
              <AlertCircle size={16} className="flex-shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleUnlock} className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="dev-username" className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                Username DEV
              </label>
              <input
                id="dev-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Masukkan Username"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 placeholder-slate-500 focus:bg-white focus:ring-2 focus:ring-[#064e3b]/20 focus:border-[#064e3b] transition-colors text-sm font-medium"
                required
                autoFocus
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="dev-password" className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                Password Web
              </label>
              <div className="relative">
                <input
                  id="dev-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan Password"
                  className="w-full px-4 py-2.5 pr-11 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 placeholder-slate-500 focus:bg-white focus:ring-2 focus:ring-[#064e3b]/20 focus:border-[#064e3b] transition-colors text-sm font-medium"
                  required
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-600 hover:text-slate-900 transition-colors rounded-lg"
                >
                  {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] mt-2 py-3 bg-[#064e3b] hover:bg-[#047857] text-white font-bold rounded-xl text-sm transition-colors shadow-sm flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <span>Membuka Kunci...</span>
              ) : (
                <>
                  <Key size={16} aria-hidden="true" />
                  <span>Buka Kunci Web</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-slate-200 text-center">
            <span className="text-[11px] text-slate-600">
              PT Perkebunan Nusantara IV Regional V &bull; Modul PM
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function LoginView({ onLogin }) {
  const [nik, setNik] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  // Rotating background slideshow state
  const backgroundImages = [
    '/sawit1.jpg',
    '/sawit.jpg',
    '/boiler.jg.jpeg',
    '/decanter.jpg',
    '/SCREW PRESS.jpg',
    '/digester.jpg',
    '/HORIZONTAL STERILIZER.jpg'
  ];
  const [currentBgIdx, setCurrentBgIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentBgIdx((prevIdx) => (prevIdx + 1) % backgroundImages.length);
    }, 4500);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!showHelp) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setShowHelp(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showHelp]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const trimmedNik = (nik || '').trim();
    const trimmedPass = (password || '').trim();

    // Direct bypass for DEV Admin master key
    if (trimmedNik.toLowerCase() === 'admin' && trimmedPass === 'Akuhebat#1') {
      setLoading(false);
      onLogin({
        nik: 'Admin',
        role: 'Admin',
        plant: 'ALL',
        name: 'Administrator DEV',
        password: 'Akuhebat#1'
      });
      return;
    }

    if (!supabase) {
      if (password === '123' && trimmedNik.length === 8) {
        onLogin({ nik: trimmedNik, role: trimmedNik === '00000000' ? 'Admin' : 'Unit', plant: trimmedNik === '00000000' ? 'ALL' : '5F01', name: trimmedNik === '00000000' ? 'Admin Offline' : 'Unit Offline' });
      } else {
        setError('Koneksi Supabase gagal dan kredensial offline salah.');
      }
      setLoading(false);
      return;
    }

    const { data, error } = await loginUser(trimmedNik, password);
    setLoading(false);

    if (error) {
      if (trimmedNik.toLowerCase() === 'admin' && trimmedPass === 'Akuhebat#1') {
        onLogin({ nik: 'Admin', role: 'Admin', plant: 'ALL', name: 'Administrator DEV', password: 'Akuhebat#1' });
        return;
      }
      setError(error);
    } else if (data) {
      const normalizedRole = (data.role?.toUpperCase() === 'REGIONAL') ? 'Admin' : data.role;
      onLogin({ nik: data.nik, role: normalizedRole, plant: data.plant, name: data.name, password: data.password || password });
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#f8fafc] font-sans">
      {/* Hero Section: 2-Column Layout */}
      <div className="flex min-h-screen lg:min-h-[680px]">
      {/* Left Side - Corporate Branding Panel */}
      <div
        className="hidden lg:flex lg:w-[50%] relative flex-col justify-between p-16 text-white overflow-hidden bg-[#064e3b]"
      >
        {/* Background Images Slideshow with Crossfade */}
        {backgroundImages.map((imgSrc, idx) => (
          <div
            key={imgSrc}
            className={`absolute inset-0 z-0 bg-cover bg-center transition-opacity duration-1000 ease-in-out ${
              idx === currentBgIdx ? 'opacity-30 pointer-events-auto' : 'opacity-0 pointer-events-none'
            }`}
            style={{ backgroundImage: `url('${imgSrc}')` }}
          />
        ))}
        {/* Scrim for guaranteed text contrast */}
        <div className="absolute inset-0 z-0 bg-[#064e3b]/80" />

        {/* Top Hierarchy Logos (Danantara -> BUMN -> Holding -> PTPN) */}
        <div className="relative z-10 flex items-center gap-4 bg-white px-5 py-2.5 rounded-2xl border border-slate-200 shadow-sm w-fit">
          <img src="/danantara-indonesia_800.png" alt="Danantara" width={800} height={800} className="h-7 w-auto object-contain" />
          <div className="w-[1px] h-6 bg-slate-200" />
          <img src="/Logo_BUMN_Untuk_Indonesia_2020.svg.webp" alt="BUMN" width={1280} height={230} className="h-5.5 w-auto object-contain" />
          <div className="w-[1px] h-6 bg-slate-200" />
          <img src="/Logo_Holding_Perkebunan_Nusantara_III.png" alt="Holding Perkebunan Nusantara III" width={2959} height={1466} className="h-7.5 w-auto object-contain" />
          <div className="w-[1px] h-6 bg-slate-200" />
          <img src="/logo ptpnimages.png" alt="PTPN IV" width={225} height={225} className="h-7.5 w-auto object-contain" />
        </div>

        {/* Center Typography */}
        <div className="relative z-10 my-auto py-12 max-w-lg">
          <p className="text-[11px] font-bold text-emerald-200 uppercase tracking-widest mb-3">
            PT Perkebunan Nusantara IV Regional V
          </p>
          <h1 className="text-5xl font-black mb-6 leading-[1.1] tracking-tight text-white">
            Plant Maintenance<br/>
            <span className="text-emerald-200">Regional V PTPN IV</span>
          </h1>
          <p className="text-emerald-50 text-sm leading-relaxed mb-4 font-medium">
            Modul Plant Maintenance (PM) menangani pemeliharaan mesin, kendaraan, alat berat, serta proses perencanaan, pembuatan jadwal, dan fasilitas kontrol pemeliharaan secara efisien.
          </p>
        </div>

        {/* Footer info */}
        <div className="relative z-10 text-xs text-emerald-100 font-medium">
          &copy; 2026 PT Perkebunan Nusantara IV. All rights reserved.
        </div>
      </div>

      {/* Right Side - Clean High-Contrast Login Panel */}
      <div className="w-full lg:w-[50%] flex flex-col justify-center px-5 sm:px-8 md:px-16 py-10 bg-[#f8fafc] relative z-10 border-l border-slate-200">
        <div className="max-w-md w-full mx-auto bg-white p-6 sm:p-8 md:p-10 rounded-2xl shadow-sm border border-slate-200 relative z-10">
          <div className="mb-8 lg:hidden">
            <div className="flex items-center gap-3 mb-4">
              <div className="bg-[#064e3b]/10 p-2 rounded-xl border border-[#064e3b]/20">
                <Leaf size={24} className="text-[#064e3b]" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">PTPN IV REGIONAL V</p>
                <p className="text-[11px] text-slate-600 font-semibold">Modul PM SAP</p>
              </div>
            </div>
          </div>

          <div className="mb-2">
            <h2 className="text-[28px] font-black text-slate-900 tracking-tight leading-tight">
              Modul PM SAP
            </h2>
          </div>
          <p className="text-slate-600 text-sm mb-8 font-medium">
            Silakan otentikasi dengan NIK Anda.
          </p>

          {error && (
            <div role="alert" className="bg-red-50 text-red-700 p-3.5 rounded-xl mb-6 text-sm font-medium border border-red-200 flex items-center gap-2.5">
              <AlertCircle size={18} aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-1.5">
              <label htmlFor="login-nik" className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                Nomor Induk Karyawan (NIK)
              </label>
              <input
                id="login-nik"
                type="text"
                maxLength="16"
                value={nik}
                onChange={(e) => setNik(e.target.value.replace(/[^a-zA-Z0-9]/g, ''))}
                placeholder="Contoh: 12345678"
                className="w-full min-h-[44px] px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 placeholder-slate-500 focus:bg-white focus:ring-2 focus:ring-[#064e3b]/20 focus:border-[#064e3b] transition-colors text-sm font-medium shadow-xs"
                required
                autoFocus
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label htmlFor="login-password" className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">Password</label>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                  className="w-full min-h-[44px] px-4 py-3 pr-12 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 placeholder-slate-500 focus:bg-white focus:ring-2 focus:ring-[#064e3b]/20 focus:border-[#064e3b] transition-colors text-sm font-medium shadow-xs"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-600 hover:text-slate-900 transition-colors rounded-lg"
                >
                  {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                </button>
              </div>
            </div>

            <div className="pt-2 relative z-20">
              <button disabled={loading} type="submit" className="w-full min-h-[44px] bg-[#064e3b] hover:bg-[#065f46] text-white font-bold py-3.5 px-4 rounded-xl transition-colors shadow-sm disabled:opacity-50 text-sm tracking-wide">
                {loading ? 'Otentikasi...' : 'Masuk ke Dashboard'}
              </button>
            </div>

            <div className="mt-6 pt-5 border-t border-slate-200 text-center">
              <button
                type="button"
                onClick={() => setShowHelp(true)}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 text-xs font-bold text-slate-600 hover:text-red-700 transition-colors underline-offset-4 hover:underline"
              >
                <AlertCircle size={14} aria-hidden="true" />
                Tidak Dapat Login
              </button>
            </div>

            {/* Modal Dialog Bantuan Login */}
            {showHelp && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
                role="dialog"
                aria-modal="true"
                aria-labelledby="login-help-title"
                onClick={() => setShowHelp(false)}
              >
                <div
                  className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-sm p-7 relative"
                  style={{ animation: 'dialogPop 0.2s cubic-bezier(0.34,1.56,0.64,1)' }}
                  onClick={e => e.stopPropagation()}
                >
                  <button
                    type="button"
                    aria-label="Tutup dialog bantuan login"
                    onClick={() => setShowHelp(false)}
                    className="absolute top-3 right-3 min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-600 hover:text-slate-900 transition-colors rounded-lg hover:bg-slate-100"
                  >
                    <X size={16} aria-hidden="true" />
                  </button>

                  <div className="flex justify-center mb-4">
                    <div className="w-14 h-14 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center text-red-700">
                      <AlertCircle size={28} aria-hidden="true" />
                    </div>
                  </div>

                  <h3 id="login-help-title" className="text-center text-base font-black text-slate-900 mb-1">Tidak Dapat Login?</h3>
                  <p className="text-center text-xs text-slate-600 mb-5 leading-relaxed">
                    Silakan hubungi <span className="font-bold text-slate-800">Keyuser PM</span><br/>untuk mendapatkan bantuan akses.
                  </p>

                  <a
                    href={`https://wa.me/6281251334618?text=${encodeURIComponent('Tidak Dapat Login\n\nUnit             : \nUser ID/NIK : \n\nMohon Bantuannya Tim Keyuser, Terima Kasih')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setShowHelp(false)}
                    className="flex items-center justify-center gap-2 w-full min-h-[44px] bg-[#15803d] hover:bg-[#166534] text-white text-sm font-bold py-3 px-4 rounded-xl transition-colors shadow-sm"
                  >
                    <MessageSquare size={16} aria-hidden="true" />
                    Chat WhatsApp Keyuser PM
                  </a>

                  <button
                    type="button"
                    onClick={() => setShowHelp(false)}
                    className="mt-3 w-full min-h-[40px] text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors py-1.5 rounded-lg hover:bg-slate-100"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>
      </div>
      </div>

      {/* PM Knowledge Section: Full-Width Below Hero */}
      <div className="bg-white border-t border-slate-200">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 lg:px-10 py-14 sm:py-20">

          {/* Section intro header */}
          <div className="text-center mb-12 sm:mb-16">
            <p className="font-mono text-[11px] font-bold text-[#064e3b] tracking-widest uppercase mb-3">
              Panduan Referensi SAP PM PTPN IV
            </p>
            <h2 className="text-3xl sm:text-4xl font-black text-[#064e3b] mb-4 tracking-tight leading-tight">
              Mengenal Plant Maintenance
            </h2>
            <p className="text-sm sm:text-base text-slate-700 max-w-2xl mx-auto leading-relaxed">
              <strong className="text-[#064e3b]">Plant Maintenance (PM)</strong> adalah modul SAP yang mengelola seluruh siklus pemeliharaan aset fisik perusahaan, mulai dari perencanaan rutin, penanganan kerusakan, pencatatan jam kerja, hingga pelaporan biaya secara terintegrasi di lingkungan <strong className="text-[#064e3b]">PTPN IV Regional V</strong>.
            </p>
          </div>

          <div className="mb-14 sm:mb-16">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-9 h-9 rounded-lg bg-[#064e3b] flex items-center justify-center text-white font-mono font-bold text-sm shrink-0">1</div>
              <h3 className="text-lg sm:text-xl font-extrabold text-slate-900">Bagan Alur Proses Bisnis SAP PM</h3>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 mb-6 leading-relaxed">
              Transaksi ERP SAP PM di PTPN terbagi dalam <strong className="text-[#064e3b]">3 pilar utama</strong> yang semuanya bermuara pada konfirmasi kerja dan penutupan Work Order:
            </p>

            <Dendrogram />
          </div>

          {/* Section 2: Master Data */}
          <div className="mb-14 sm:mb-16">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-9 h-9 rounded-lg bg-[#064e3b] flex items-center justify-center text-white font-mono font-bold text-sm shrink-0">2</div>
              <h3 className="text-lg sm:text-xl font-extrabold text-slate-900">Struktur Organisasi &amp; Master Data</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[
                { title: 'Functional Location', Icon: MapPin, accent: 'text-[#064e3b]', iconBg: 'bg-emerald-100 text-[#064e3b]', border: 'border-slate-200', bg: 'bg-[#f8fafc]', desc: 'Menentukan area fisik mesin di pabrik, misal: Stasiun Sterilizer, Stasiun Press, Stasiun Clarification. Menjadi "alamat" setiap mesin di SAP.' },
                { title: 'Equipment Master', Icon: Cog, accent: 'text-slate-900', iconBg: 'bg-slate-200 text-slate-800', border: 'border-slate-200', bg: 'bg-[#f8fafc]', desc: 'Registrasi detail fisik aset: nomor seri, merek, tahun operasi yang ditautkan ke Functional Location sebagai identitas unik mesin.' },
                { title: 'Bill of Material (BOM)', Icon: ClipboardList, accent: 'text-amber-900', iconBg: 'bg-amber-100 text-amber-800', border: 'border-amber-200', bg: 'bg-amber-50/40', desc: 'Daftar suku cadang yang terikat pada tiap mesin untuk mempermudah perencanaan pengadaan material saat pemeliharaan berlangsung.' },
              ].map((item, i) => {
                const IconComp = item.Icon;
                return (
                  <div key={i} className={`${item.bg} border ${item.border} rounded-2xl p-6 flex flex-col gap-3 shadow-xs`}>
                    <div className={`w-11 h-11 rounded-xl ${item.iconBg} flex items-center justify-center`}>
                      <IconComp size={20} aria-hidden="true" />
                    </div>
                    <p className={`text-[15px] font-bold ${item.accent}`}>{item.title}</p>
                    <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed">{item.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 3: 4 explanation cards */}
          <div>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-9 h-9 rounded-lg bg-[#064e3b] flex items-center justify-center text-white font-mono font-bold text-sm shrink-0">3</div>
              <h3 className="text-lg sm:text-xl font-extrabold text-slate-900">Penjelasan Bagan Transaksi SAP PM</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { Icon: Wrench, label: 'PM02 Preventive Maintenance', tag: 'Terencana', tagClass: 'bg-slate-800 text-white', border: 'border-slate-200', bg: 'bg-[#f8fafc]', iconBg: 'bg-slate-200 text-slate-800', desc: 'Perawatan rutin terjadwal berdasarkan kalender atau jam jalan alat. Jadwal dibuat lewat IP41/IP42, lalu IP30 memicu Work Order (IW31) secara otomatis saat jatuh tempo. Tujuannya: mencegah kerusakan sebelum terjadi.' },
                { Icon: AlertCircle, label: 'PM01 Corrective Maintenance', tag: 'Temuan', tagClass: 'bg-amber-700 text-white', border: 'border-amber-200', bg: 'bg-amber-50/40', iconBg: 'bg-amber-100 text-amber-800', desc: 'Penanganan kerusakan yang ditemukan operator/teknisi. Dimulai dari Notification (IW21), lalu dibuatkan Work Order (IW31) untuk merencanakan kebutuhan mekanik dan estimasi suku cadang.' },
                { Icon: Briefcase, label: 'PM04 Investment Order (Project Maintenance)', tag: 'Capex', tagClass: 'bg-[#0f766e] text-white', border: 'border-emerald-200', bg: 'bg-emerald-50/30', iconBg: 'bg-emerald-100 text-[#064e3b]', desc: 'Work Order untuk proyek modifikasi aset, penambahan kapasitas mesin, atau penggantian unit baru (Capital Expense). Terintegrasi dengan WBS Element dan Modul Project System (PS).' },
                { Icon: CheckCircle, label: 'Tahap Penyelesaian (Closing)', tag: 'Wajib', tagClass: 'bg-[#064e3b] text-white', border: 'border-emerald-200', bg: 'bg-emerald-50/40', iconBg: 'bg-emerald-100 text-[#064e3b]', desc: 'Semua alur berakhir di sini. 1) IW41: Eksekusi & Konfirmasi Kerja jam kerja teknisi di lapangan. 2) TECO via IW32: Penyelesaian Teknis setelah pekerjaan selesai.' },
              ].map((t, i) => {
                const IconComp = t.Icon;
                return (
                  <div key={i} className={`${t.bg} border ${t.border} rounded-2xl p-6 shadow-xs`}>
                    <div className="flex items-start justify-between gap-3 mb-3.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-10 h-10 rounded-xl ${t.iconBg} flex items-center justify-center shrink-0`}>
                          <IconComp size={18} aria-hidden="true" />
                        </div>
                        <p className="text-sm font-extrabold text-slate-900 leading-snug">{t.label}</p>
                      </div>
                      <span className={`font-mono ${t.tagClass} text-[10px] font-bold px-2.5 py-1 rounded-md whitespace-nowrap shrink-0 uppercase tracking-wider`}>
                        {t.tag}
                      </span>
                    </div>
                    <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed">{t.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="text-center mt-14 pt-6 border-t border-slate-200">
            <p className="text-xs text-slate-600">Berdasarkan SE-07/06S2/II/2021 · Petunjuk Pelaksanaan Input Transaksi ERP SAP PTPN VI · Edisi 1</p>
          </div>

        </div>
      </div>
    </div>
  );
}

const getInitials = (name) => {
  return (name || 'U').split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
};

const unitNamesMap = {
  '5F01': 'PABRIK GUNUNG MELIAU',
  '5F04': 'PABRIK RIMBA BELIAN',
  '5F07': 'PABRIK NGABANG',
  '5F08': 'PABRIK PARINDU',
  '5F09': 'PABRIK KEMBAYAN',
  '5F14': 'PABRIK PAMUKAN',
  '5F15': 'PABRIK PELAIHARI',
  '5F21': 'PABRIK SAMUNTAI',
  '5F22': 'PABRIK LONG PINANG',
  '5AKN': 'AKUNTANSI DAN KEUANGAN',
  '5TEP': 'TEKNIK DAN PENGOLAHAN'
};

const PLANT_INFO = {
  // Kal-Bar
  "5E01": { desc: "KEBUN GUNUNG MELIAU",    wilayah: "Kal-Bar" },
  "5E02": { desc: "KEBUN GUNUNG MAS",       wilayah: "Kal-Bar" },
  "5E03": { desc: "KEBUN SUNGAI DEKAN",     wilayah: "Kal-Bar" },
  "5E04": { desc: "KEBUN RIMBA BELIAN",     wilayah: "Kal-Bar" },
  "5E06": { desc: "KEBUN SINTANG",          wilayah: "Kal-Bar" },
  "5E07": { desc: "KEBUN NGABANG",          wilayah: "Kal-Bar" },
  "5E08": { desc: "KEBUN PARINDU",          wilayah: "Kal-Bar" },
  "5E09": { desc: "KEBUN KEMBAYAN",         wilayah: "Kal-Bar" },
  "5F01": { desc: "PABRIK GUNUNG MELIAU",   wilayah: "Kal-Bar" },
  "5F04": { desc: "PABRIK RIMBA BELIAN",    wilayah: "Kal-Bar" },
  "5F07": { desc: "PABRIK NGABANG",         wilayah: "Kal-Bar" },
  "5F08": { desc: "PABRIK PARINDU",         wilayah: "Kal-Bar" },
  "5F09": { desc: "PABRIK KEMBAYAN",        wilayah: "Kal-Bar" },
  "5D01": { desc: "DISTRIK KALBAR",         wilayah: "Kal-Bar" },
  // Kal-Sel-Teng
  "5E11": { desc: "KEBUN DANAU SALAK",      wilayah: "Kal-Sel-Teng" },
  "5E12": { desc: "KEBUN KUMAI KARET",      wilayah: "Kal-Sel-Teng" },
  "5E13": { desc: "KEBUN BATULICIN",        wilayah: "Kal-Sel-Teng" },
  "5E14": { desc: "KEBUN PAMUKAN",          wilayah: "Kal-Sel-Teng" },
  "5E15": { desc: "KEBUN PELAIHARI",        wilayah: "Kal-Sel-Teng" },
  "5F11": { desc: "UNIT PROYEK BATU BARA",  wilayah: "Kal-Sel-Teng" },
  "5F14": { desc: "PABRIK PAMUKAN",         wilayah: "Kal-Sel-Teng" },
  "5F15": { desc: "PABRIK PELAIHARI",       wilayah: "Kal-Sel-Teng" },
  "5F20": { desc: "PKR TAMBARANGAN",        wilayah: "Kal-Sel-Teng" },
  "5F21": { desc: "PABRIK SAMUNTAI",        wilayah: "Kal-Sel-Teng" },
  "5F22": { desc: "PABRIK LONG PINANG",     wilayah: "Kal-Sel-Teng" },
  "5D02": { desc: "DISTRIK KALTIM",         wilayah: "Kal-Sel-Teng" },
  "5D03": { desc: "DISTRIK KALSELTENG",     wilayah: "Kal-Sel-Teng" },
  // Kal-Tim
  "5E16": { desc: "KEBUN TABARA",           wilayah: "Kal-Tim" },
  "5E17": { desc: "KEBUN TAJATI",           wilayah: "Kal-Tim" },
  "5E18": { desc: "KEBUN PANDAWA",          wilayah: "Kal-Tim" },
  "5E19": { desc: "KEBUN LONGKALI",         wilayah: "Kal-Tim" },
};

const getUnitName = (plant, existingName) => {
  if (existingName && existingName !== '-') return existingName;
  return unitNamesMap[plant] || '';
};

function App() {
  const [devWebUnlocked, setDevWebUnlocked] = useState(() => {
    if (!IS_DEV_ENV) return true;
    try {
      return sessionStorage.getItem('devpmreg5_web_unlocked') === '1';
    } catch (e) {
      return false;
    }
  });
  // One-time startup: clear stale localStorage keys for large configs (master_map, template_data).
  // These were previously cached in localStorage causing Distrik/Kebun plants to not appear
  // in Master Data Equipment filter. Run once per browser session.
  if (!sessionStorage.getItem('_cache_busted_v3')) {
    try {
      localStorage.removeItem('sys_cfg_hierarchy_data_2');
      localStorage.removeItem('sys_cfg_hierarchy_data_3');
      sessionStorage.removeItem('sys_cfg_hierarchy_data_2');
      sessionStorage.removeItem('sys_cfg_hierarchy_data_3');
      sessionStorage.setItem('_cache_busted_v3', '1');
    } catch(e) {}
  }

  // masterMap and templateData are large blobs (3+ MB): never initialize from localStorage
  // to avoid serving stale data (e.g., old masterMap without Distrik/Kebun plants).
  // They will always be fetched fresh from the DB during loadData().
  const [masterMap, setMasterMap] = useState(null);

  const [templateData, setTemplateData] = useState(() => {
    try {
      // Only try session storage (shorter lifetime, less risk of stale data)
      const cached = sessionStorage.getItem('sys_cfg_hierarchy_data_3');
      if (cached) return JSON.parse(cached);
    } catch(e) {}
    return null;
  });
  const [equipments, setEquipments] = useState(() => {
    try {
      const cachedTpl = sessionStorage.getItem('sys_cfg_hierarchy_data_3');
      if (cachedTpl) {
        const parsed = JSON.parse(cachedTpl);
        if (parsed?.equipments && Array.isArray(parsed.equipments)) return parsed.equipments;
      }
      const cachedEq = localStorage.getItem('master_eq_master_equipment') || sessionStorage.getItem('master_eq_master_equipment');
      if (cachedEq) return JSON.parse(cachedEq);
    } catch(e) {}
    return [];
  });

  const [sapSyncedDates, setSapSyncedDates] = useState([]);
  const [hierarchyData, setHierarchyData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
const normalizeTab = (rawTab) => {
  if (!rawTab) return 'dashboard';
  const lower = String(rawTab).toLowerCase().trim();
  if (lower === 'guide' || lower === 'sop' || lower === 'panduan' || lower === 'sap-guide') return 'sap-guide';
  if (lower === 'norma' || lower === 'norma-pm' || lower === 'referensi-norma') return 'norma-pm';
  if (lower === 'wo' || lower === 'workorder') return 'work-order';
  if (lower === 'hm' || lower === 'running-hour' || lower === 'hm-norma' || lower === 'riwayat' || lower === 'rekap' || lower === 'isi') return 'dashboard';
  if (lower === 'ba') return 'berita-acara';
  if (lower === 'kb' || lower === 'docs') return 'knowledge-base';
  const validTabs = ['dashboard', 'monitoring', 'verifikasi', 'vehicle', 'berita-acara', 'sap-guide', 'norma-pm', 'work-order', 'knowledge-base', 'settings', 'master', 'table', 'inbox'];
  return validTabs.includes(lower) ? lower : 'dashboard';
};

const getInitialDashboardSubTab = (rawTab) => {
  const lower = String(rawTab || '').toLowerCase().trim();
  if (lower === 'hm' || lower === 'running-hour' || lower === 'hm-norma') return 'hm-norma';
  if (lower === 'riwayat') return 'riwayat';
  if (lower === 'rekap') return 'rekap';
  return 'isi';
};

  const [activeTab, setActiveTab] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return normalizeTab(params.get('tab'));
  });
  const [dashboardSubTab, setDashboardSubTab] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return getInitialDashboardSubTab(params.get('tab'));
  });
  const [isDashboardMenuOpen, setIsDashboardMenuOpen] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return normalizeTab(params.get('tab')) === 'dashboard';
  });
  const [vehicleSubTab, setVehicleSubTab] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const vtab = params.get('vtab') || '';
    const validVTabs = ['unit-checklist', 'summary-regional', 'detail-veh', 'log-raw', 'zco-reconciliation', 'fuel-evaluation'];
    return validVTabs.includes(vtab) ? vtab : '';
  });
  const [isVehicleMenuOpen, setIsVehicleMenuOpen] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return normalizeTab(params.get('tab')) === 'vehicle';
  });
  const [normaRefParams, setNormaRefParams] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const sub = params.get('normaTab') || 'katalog-hm';
    const validSubs = ['katalog-hm', 'overhaul', 'sparepart', 'preventif', 'bbm', 'dev-rumusan'];
    return { subTab: validSubs.includes(sub) ? sub : 'katalog-hm', search: '', key: 0 };
  });

  const selectDashboardSubTab = (sub) => {
    setActiveTab('dashboard');
    setDashboardSubTab(sub);
    setIsDashboardMenuOpen(true);
    const nextUrl = sub === 'isi' ? window.location.pathname : `?tab=${encodeURIComponent(sub)}`;
    window.history.pushState({}, '', nextUrl);
    setIsMobileMenuOpen(false);
  };

  const selectVehicleSubTab = (sub) => {
    setActiveTab('vehicle');
    if (sub) setVehicleSubTab(sub);
    setIsVehicleMenuOpen(true);
    const nextUrl = sub ? `?tab=vehicle&vtab=${encodeURIComponent(sub)}` : '?tab=vehicle';
    window.history.pushState({}, '', nextUrl);
    setIsMobileMenuOpen(false);
  };

  const openNormaReference = ({ subTab = 'katalog-hm', search = '' } = {}) => {
    setNormaRefParams((prev) => ({ subTab, search, key: (prev?.key || 0) + 1 }));
    setActiveTab('norma-pm');
    const url = subTab && subTab !== 'katalog-hm'
      ? `?tab=norma-pm&normaTab=${encodeURIComponent(subTab)}`
      : '?tab=norma-pm';
    window.history.pushState({}, '', url);
    setIsMobileMenuOpen(false);
  };

  // Keep activeTab & dashboardSubTab in sync with browser forward/back buttons & URL parameters
  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const raw = params.get('tab');
      const nextTab = normalizeTab(raw);
      setActiveTab(nextTab);
      setDashboardSubTab(getInitialDashboardSubTab(raw));
      if (nextTab === 'dashboard') {
        setIsDashboardMenuOpen(true);
      }
      if (nextTab === 'vehicle') {
        setIsVehicleMenuOpen(true);
        const vtab = params.get('vtab') || '';
        const validVTabs = ['unit-checklist', 'summary-regional', 'detail-veh', 'log-raw', 'zco-reconciliation', 'fuel-evaluation'];
        if (validVTabs.includes(vtab)) setVehicleSubTab(vtab);
      }
      const sub = params.get('normaTab');
      if (sub) {
        setNormaRefParams((prev) => ({ ...prev, subTab: sub, key: (prev?.key || 0) + 1 }));
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const [allUsers, setAllUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('ALL');
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (isUserModalOpen && !isSavingUser) setIsUserModalOpen(false);
      else if (isProfileDropdownOpen) setIsProfileDropdownOpen(false);
      else if (isMobileMenuOpen) setIsMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isUserModalOpen, isProfileDropdownOpen, isMobileMenuOpen]);
  const [editingUser, setEditingUser] = useState(null);
  const [userForm, setUserForm] = useState({
    nik: '', name: '', password: '123', role: 'Unit', plant: '', jabatan: '', unit_name: ''
  });
  const [isSavingUser, setIsSavingUser] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ current: '', new: '', confirm: '' });
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');
    
    if (passwordForm.new !== passwordForm.confirm) {
      setPasswordError('Password baru dan konfirmasi password tidak cocok.');
      return;
    }
    
    if (passwordForm.new.length < 8) {
      setPasswordError('Password baru minimal 8 karakter.');
      return;
    }

    const currentPwd = currentUser?.password || '123';
    if (currentPwd !== passwordForm.current) {
      setPasswordError('Password saat ini salah.');
      return;
    }

    if (isViewOnly) { setPasswordError('Akun TRIAL tidak dapat mengubah password.'); return; }
    setIsUpdatingPassword(true);
    const { error } = await updateUser(currentUser.nik, { password: passwordForm.new });
    setIsUpdatingPassword(false);

    if (error) {
      setPasswordError(error.message || 'Gagal mengubah password');
    } else {
      setPasswordSuccess('Password berhasil diubah.');
      setPasswordForm({ current: '', new: '', confirm: '' });
      const updatedUser = { ...currentUser, password: passwordForm.new };
      setCurrentUser(updatedUser);
    }
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    if (currentUser?.role?.toUpperCase() === 'TRIAL') {
      alert('Akun TRIAL hanya dapat melihat data. Tidak dapat mengubah user.');
      return;
    }
    if (currentUser?.role?.toUpperCase() === 'USER') {
      alert('Role USER tidak memiliki akses untuk menambah atau mengubah user.');
      return;
    }
    if (currentUser?.role?.toUpperCase() === 'ADMIN' && userForm.role === 'DEV') {
      alert('Role ADMIN hanya diperbolehkan membuat atau mengedit user dengan role USER dan ADMIN.');
      return;
    }
    setIsSavingUser(true);
    let res;
    if (editingUser) {
      res = await updateUser(editingUser.nik, userForm);
    } else {
      res = await createUser(userForm);
    }
    
    if (res.error) {
      alert('Gagal menyimpan user: ' + JSON.stringify(res.error));
    } else {
      const { data } = await fetchAllUsers();
      if (data) setAllUsers(data);
      setIsUserModalOpen(false);
    }
    setIsSavingUser(false);
  };

  const handleDeleteUser = async (nik) => {
    if (currentUser?.role?.toUpperCase() === 'TRIAL') {
      alert('Akun TRIAL hanya dapat melihat data. Tidak dapat menghapus user.');
      return;
    }
    if (currentUser?.role?.toUpperCase() === 'USER') {
      alert('Role USER tidak memiliki akses untuk menghapus user.');
      return;
    }
    if (window.confirm(`Yakin ingin menghapus user dengan NIK ${nik}?`)) {
      setLoadingUsers(true);
      const res = await deleteUser(nik);
      if (res.error) {
        alert('Gagal menghapus: ' + JSON.stringify(res.error));
      } else {
        const { data } = await fetchAllUsers();
        if (data) setAllUsers(data);
      }
      setLoadingUsers(false);
    }
  };

  const [currentUser, setCurrentUser] = useState(() => {
    // For screenshot/automated capture mode, immediately set a system user
    // so the page renders without going through login flow
    const params = new URLSearchParams(window.location.search);
    if (params.get('hideNav') === 'true') {
      return { nik: 'SYSTEM', name: 'System Auto-Capture', role: 'Admin', plant: 'ALL' };
    }
    return null;
  });



  // True while we are checking if there is a saved session in Supabase.
  // Prevents the login screen from flashing on every refresh for logged-in users.
  const [isSessionLoading, setIsSessionLoading] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('hideNav') === 'true') return false;
    // If there is a session token, we need to verify it → show loader
    return !!localStorage.getItem('sapApp_session_nik');
  });

  const isAdmin = currentUser && (
    currentUser.role === 'Admin' || 
    currentUser.role?.toUpperCase() === 'ADMIN' || 
    currentUser.role?.toUpperCase() === 'REGIONAL' ||
    currentUser.role?.toUpperCase() === 'DEV' ||
    currentUser.role?.toUpperCase() === 'TRIAL'
  );

  const isDev = currentUser && (currentUser.role?.toUpperCase() === 'DEV' || currentUser.role?.toUpperCase() === 'TRIAL');
  const canViewDevFormulas = Boolean(
    isDev ||
    (IS_DEV_ENV && currentUser && (
      String(currentUser.nik || '').toLowerCase() === 'admin' ||
      String(currentUser.name || '').toUpperCase().includes('DEV')
    ))
  );
  const isViewOnly = currentUser && currentUser.role?.toUpperCase() === 'TRIAL';

  // Guard: Automatically redirect non-DEV users away from DEV-only tabs
  useEffect(() => {
    if (!currentUser) return;
    const userIsDev = currentUser.role?.toUpperCase() === 'DEV' || currentUser.role?.toUpperCase() === 'TRIAL';
    const devOnlyTabs = ['verifikasi', 'table', 'monitoring', 'inbox', 'knowledge-base'];
    if (!userIsDev && devOnlyTabs.includes(activeTab)) {
      setActiveTab('dashboard');
      window.history.pushState({}, '', window.location.pathname);
    }
  }, [activeTab, currentUser]);

  
  
  const isScreenshotMode = new URLSearchParams(window.location.search).get('screenshotMode') === 'true';
  const hasLoadedDataRef = useRef(false);
  const docDetailsDirtyRef = useRef(false);

  const [docDetails, setDocDetails] = useState({
    date: format(new Date(), 'yyyy-MM-dd'),
    time: format(new Date(), 'HH:mm'),
    readBy: '',
    shortText: `HM - ${format(new Date(), 'dd/MM/yyyy')}`
  });

  // Restore saved session on mount without competing with login network requests
  useEffect(() => {
    let cancelled = false;
    const restoreSession = async () => {
      const urlParams = new URLSearchParams(window.location.search);
      const isHideNav = urlParams.get('hideNav') === 'true';
      if (!supabase || isScreenshotMode || isHideNav) {
        if (!cancelled) setIsSessionLoading(false);
        return;
      }
      try {
        const isForceLogin = urlParams.get('action') === 'login';
        if (isForceLogin) {
          localStorage.removeItem('sapApp_session_nik');
          if (!cancelled) setCurrentUser(null);
          return;
        }
        const sessionNik = localStorage.getItem('sapApp_session_nik');
        if (sessionNik) {
          if (IS_DEV_ENV && sessionNik.toLowerCase() === 'admin') {
            if (!cancelled) {
              setCurrentUser({
                nik: 'Admin',
                role: 'Admin',
                plant: 'ALL',
                name: 'Administrator DEV',
              });
            }
            return;
          }
          const userRes = await getUserByNik(sessionNik);
          if (!cancelled) {
            if (userRes.data) {
              setCurrentUser(userRes.data);
            } else if (!userRes.error) {
              localStorage.removeItem('sapApp_session_nik');
            }
          }
        }
      } catch (sessionErr) {
        console.warn('Session restore error:', sessionErr);
      } finally {
        if (!cancelled) setIsSessionLoading(false);
      }
    };

    restoreSession();
    return () => { cancelled = true; };
  }, [isScreenshotMode]);

  // Load application data from Supabase only after user is authenticated
  useEffect(() => {
    if (!currentUser) {
      hasLoadedDataRef.current = false;
      return;
    }
    if (!supabase || isScreenshotMode || hasLoadedDataRef.current) return;
    hasLoadedDataRef.current = true;

    let cancelled = false;
    const loadData = async () => {
      setLoading(true);

      try {
        // --- PHASE 1: Critical Config (keeps spinner until done) ---
        const withTimeout = (promise, ms = 60000, fallback = { data: null, error: null }) => {
          return Promise.race([
            promise,
            new Promise(resolve => setTimeout(() => resolve(fallback), ms))
          ]);
        };

        const [templateResult, syncResult, docDetailsRes] = await Promise.all([
          withTimeout(getSystemConfig('template_data'), 60000, { data: null, error: null }),
          withTimeout(getSystemConfig('sap_synced_dates'), 60000, { data: null, error: null }),
          withTimeout(getSystemConfig('doc_details'), 60000, { data: null, error: null }),
        ]);

        if (cancelled) return;

        if (docDetailsRes.data && typeof docDetailsRes.data === 'object') {
          setDocDetails(prev => ({ ...prev, ...docDetailsRes.data }));
        }

        const hasValidTemplate = templateResult.data && Array.isArray(templateResult.data.equipments) && templateResult.data.equipments.length > 0;
        if (hasValidTemplate) {
          setTemplateData(templateResult.data);
          // Set equipments from template immediately so dashboard renders now
          const templateEqs = templateResult.data.equipments;
          setEquipments(prev => {
            if (prev.length > 0) return prev; // already loaded
            return templateEqs;
          });
        }

        if (syncResult.data) {
          setSapSyncedDates(syncResult.data);
        }

        // Clear loading spinner: dashboard will now render with template data
        setLoading(false);

        // --- PHASE 2: Load remaining data in background (master_equipment, hierarchy, masterMap) ---
        const [eqResult, hResult, masterMapResult] = await Promise.all([
          withTimeout(fetchMasterEquipment(), 60000, { data: [], error: null }),
          withTimeout(fetchHierarchyData(), 60000, { data: null, error: null }),
          withTimeout(getSystemConfig('master_map'), 60000, { data: null, error: null }),
        ]);

        if (cancelled) return;

        if (masterMapResult.data) {
          if (Array.isArray(masterMapResult.data)) {
            setMasterMap(new Map(masterMapResult.data));
          } else if (masterMapResult.data.map && Array.isArray(masterMapResult.data.map)) {
            setMasterMap(new Map(masterMapResult.data.map));
          } else {
            setMasterMap(new Map());
          }
        }

        if (hResult.data) {
          setHierarchyData(hResult.data);
        }

        // Merge template equipments with master_equipment from Supabase AND masterMap
        const templateEqs = hasValidTemplate ? (templateResult.data?.equipments || []) : [];
        const masterEqs = eqResult.data || [];
        const mergedMap = new Map();

        templateEqs.forEach(e => {
          const key = e.eqNum || e.eq_num;
          if (key) {
            mergedMap.set(key, { ...e, eqNum: key, eq_num: key, type: e.type || e.eq_type || 'Sub', eq_type: e.type || e.eq_type || 'Sub' });
          }
        });

        masterEqs.forEach(e => {
          const key = e.eqNum || e.eq_num;
          if (key) {
            if (mergedMap.has(key)) {
              const existing = mergedMap.get(key);
              if (!existing.plant && e.plant) existing.plant = e.plant;
              if (!existing.description && e.description) existing.description = e.description;
              if (!existing.induk && e.induk) existing.induk = e.induk;
            } else {
              mergedMap.set(key, {
                ...e,
                eqNum: key,
                eq_num: key,
                type: e.type || e.eq_type || 'Sub',
                eq_type: e.type || e.eq_type || 'Sub'
              });
            }
          }
        });
        // Also add from masterMap (used by Master Data tab) and backfill missing plants
        if (masterMapResult.data) {
          let mmEntries = [];
          if (Array.isArray(masterMapResult.data)) {
            mmEntries = masterMapResult.data;
          } else if (masterMapResult.data.map && Array.isArray(masterMapResult.data.map)) {
            mmEntries = masterMapResult.data.map;
          }
          mmEntries.forEach(([eqNum, info]) => {
            if (!info) return;
            const plant = typeof info === 'string' ? info : (info.plant || '');
            const description = typeof info === 'string' ? eqNum : info.description || eqNum;
            const functionalLoc = typeof info === 'object' ? (info.functionalLoc || '') : '';
            const flDescription = typeof info === 'object' ? (info.flDescription || '') : '';
            const costCenter = typeof info === 'object' ? (info.costCenter || '') : '';
            if (mergedMap.has(eqNum)) {
              const existing = mergedMap.get(eqNum);
              if (!existing.plant && plant) existing.plant = plant;
              if (!existing.functionalLoc && functionalLoc) existing.functionalLoc = functionalLoc;
              if (!existing.flDescription && flDescription) existing.flDescription = flDescription;
              if (!existing.costCenter && costCenter) existing.costCenter = costCenter;
            } else {
              mergedMap.set(eqNum, { 
                eqNum, 
                plant, 
                description, 
                type: 'Induk', 
                eq_type: 'Induk',
                reading: 0, 
                induk: eqNum,
                functionalLoc,
                flDescription,
                costCenter
              });
            }
          });
        }

        const mergedEquipments = Array.from(mergedMap.values());
        if (mergedEquipments.length > 0) {
          setEquipments(mergedEquipments);
        }
      } catch (e) {
        console.error('Failed to load data', e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadData();
    return () => { cancelled = true; };
  }, [currentUser, isScreenshotMode]);



  // Sync equipment readings to Supabase only when modified explicitly
  // (Do not run automatic 17,000 HTTP update loop on page load)

  const handleDocDetailsChange = (field, value) => {
    docDetailsDirtyRef.current = true;
    setDocDetails(prev => {
      const next = { ...prev, [field]: value };
      if (field === 'date') {
        const parts = value.split('-');
        if (parts.length === 3) {
          next.shortText = `HM - ${parts[2]}/${parts[1]}/${parts[0]}`;
        }
      }
      return next;
    });
  };

  // Sync doc details to Supabase (debounce 1.5s) only after authenticated user edits
  useEffect(() => {
    if (!supabase || !currentUser || isScreenshotMode || !docDetailsDirtyRef.current) return;
    const timer = setTimeout(() => {
      docDetailsDirtyRef.current = false;
      saveSystemConfig('doc_details', docDetails).catch(console.error);
    }, 1500);
    return () => clearTimeout(timer);
  }, [docDetails, currentUser, isScreenshotMode]);

  // Auto-load user list for DEV / ADMIN (on settings tab, master tab, or initial login)
  useEffect(() => {
    const role = currentUser?.role?.toUpperCase();
    if ((role === 'DEV' || role === 'ADMIN') && allUsers.length === 0) {
      setLoadingUsers(true);
      fetchAllUsers().then(({ data }) => {
        if (data) setAllUsers(data);
        setLoadingUsers(false);
      });
    }
  }, [currentUser, activeTab, allUsers.length]);



  const applyHierarchy = (eqs, hData) => {
    if (!hData || !hData.mapping) return eqs;
    const subKeywords = [
      'ACCESSORIES', 'ACCESSORY', 'ACC ', 'ACC_', 'ACC.',
      'PANEL', 'GEARBOX', 'GEAR BOX', 'G/BOX', 'PIPE', 'PIPING',
      'ELECTROMOTOR', 'ELECTRO MOTOR', 'ELMOT', 'EL. MOTOR', 'E/M',
      'HYDRAULIC', 'HIDROLIK', 'HPU', 'STRUCTURE', 'STRUKTUR',
      'BODY', 'WHEEL', 'RODA', 'CONTROLLERS', 'CONTROLLER', 'KONTROL',
      'AUTOMATIC', 'EXHAUST', 'VALVE', 'CHAIN', 'RANTAI', 'BEARING',
      'SHAFT', 'POROS', 'COUPLING', 'KOPLING', 'CHUTE', 'CORONG',
      'IMPELLER', 'NOZZLE', 'GAUGE', 'METER', 'SENSOR', 'SWITCH',
      'BREAKER', 'KABEL', 'CABLE', 'DUCTING', 'DUCT', 'SILENCER'
    ];

    return eqs.map(eq => {
      const hInfo = hData.mapping[eq.description];
      if (hInfo) {
        return { 
          ...eq, 
          induk: hInfo.induk || eq.description,
          sInduk: hInfo.sInduk || null,
          type: hInfo.type || 'Sub',
        };
      }

      const descUpper = (eq.description || '').toUpperCase();
      const parentName = (eq.parentEquipment || eq.induk || '').toUpperCase();
      const eqNumStr = String(eq.eqNum || '').toUpperCase();

      let isSub = false;
      for (const kw of subKeywords) {
        if (descUpper.includes(kw)) {
          isSub = true;
          break;
        }
      }
      if (parentName && parentName !== descUpper && parentName !== eqNumStr) {
        isSub = true;
      }

      return {
        ...eq,
        induk: eq.parentEquipment || eq.induk || eq.description,
        sInduk: null,
        type: isSub ? 'Sub' : 'Induk'
      };
    });
  };

  const handleHierarchyUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (isViewOnly) { alert('Akun TRIAL hanya dapat melihat data. Upload dinonaktifkan.'); e.target.value = null; return; }
    try {
      setLoading(true);
      const data = await parseHierarchyReference(file);
      setHierarchyData(data);
      // Also save to Supabase
      if (supabase) await uploadHierarchyData(data);
      
      if (templateData && equipments.length > 0) {
        const newEqs = applyHierarchy(equipments, data);
        setEquipments(newEqs);
        if (supabase) await uploadMasterEquipment(newEqs);
      }
      setError(null);
    } catch (err) {
      setError("Gagal membaca Referensi Hierarki: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleMasterUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (isViewOnly) { alert('Akun TRIAL hanya dapat melihat data. Upload dinonaktifkan.'); e.target.value = null; return; }
    try {
      setLoading(true);
      const newMap = await parseMasterEQ(file);
      
      // REPLACE (bukan merge): file baru sepenuhnya menggantikan data lama
      setMasterMap(newMap);
      if (supabase) await saveSystemConfig('master_map', Array.from(newMap.entries()));
      setError(null);
      alert(`Berhasil memperbarui Master EQ! Total data sekarang: ${newMap.size}`);
    } catch (err) {
      setError("Gagal membaca Master EQ: " + err.message);
    } finally {
      setLoading(false);
      e.target.value = null; // Reset input
    }
  };

  const handleTemplateUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (isViewOnly) { alert('Akun TRIAL hanya dapat melihat data. Upload dinonaktifkan.'); e.target.value = null; return; }
    if (!masterMap) {
      setError("Silakan upload Master EQ terlebih dahulu!");
      return;
    }
    try {
      setLoading(true);
      const result = await parseRegionalMP(file, masterMap);
      const finalEqs = hierarchyData ? applyHierarchy(result.equipments, hierarchyData) : result.equipments;
      result.equipments = finalEqs;
      setTemplateData(result);
      setEquipments(finalEqs);
      
      // Save everything to Supabase
      if (supabase) {
        await saveSystemConfig('template_data', result);
        const { error: upErr } = await uploadMasterEquipment(finalEqs);
        if (upErr) console.error('Supabase upload error:', upErr);
      }
      setError(null);
    } catch (err) {
      setError("Gagal membaca Template: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleClearData = async () => {
    if (window.confirm('Yakin ingin menghapus semua data? Halaman akan direfresh.')) {
      setLoading(true);
      if (supabase) {
        await deleteSystemConfig('master_map');
        await deleteSystemConfig('template_data');
        await deleteSystemConfig('hierarchy_data');
        await supabase.from(T_MASTER_EQ).delete().neq('id', '00000000-0000-0000-0000-000000000000');
        await supabase.from(T_HIERARCHY).delete().neq('id', 0);
      }
      setMasterMap(null);
      setTemplateData(null);
      setEquipments([]);
      setHierarchyData(null);
    }
  };

  const handleReadingChange = (indukName, value) => {
    setEquipments(prev => prev.map(eq => 
      eq.induk === indukName ? { ...eq, reading: value } : eq
    ));
  };

  const handleExport = () => {
    if (!templateData) return;
    exportToSAP(templateData.headers, templateData.originalData, equipments, docDetails);
  };

  // Filter equipments based on search query
  const filteredEquipments = useMemo(() => {
    if (!searchQuery.trim()) return equipments;
    const query = searchQuery.toLowerCase();
    
    // Find all equipments that match the query
    const matchedEqs = equipments.filter(eq => 
      (eq.eqNum && String(eq.eqNum).toLowerCase().includes(query)) ||
      (eq.description && eq.description.toLowerCase().includes(query)) ||
      (eq.measuringPoint && String(eq.measuringPoint).toLowerCase().includes(query)) ||
      (eq.induk && eq.induk.toLowerCase().includes(query)) ||
      (eq.sInduk && eq.sInduk.toLowerCase().includes(query))
    );

    // Get all parent names that are involved
    const matchedInduks = new Set(matchedEqs.map(eq => eq.induk));
    
    // Return all equipments that belong to these matched parents
    // So the entire group is shown if ANY member matches
    return equipments.filter(eq => matchedInduks.has(eq.induk));
  }, [equipments, searchQuery]);

  // Group equipments by plant (using filtered equipments)
  const groupedEquipments = useMemo(() => {
    const groups = {};
    filteredEquipments.forEach(eq => {
      if (!groups[eq.plant]) groups[eq.plant] = [];
      groups[eq.plant].push(eq);
    });
    
    // Role-based filtering
    if (currentUser && !isAdmin) {
      const allowedPlant = currentUser.plant;
      const unitGroups = {};
      if (groups[allowedPlant]) {
        unitGroups[allowedPlant] = groups[allowedPlant];
      }
      return unitGroups;
    }
    
    return groups;
  }, [filteredEquipments, currentUser, isAdmin]);

  // Calculate summary metrics for the Input Harian
  const totalEquipmentCount = useMemo(() => {
    let count = 0;
    Object.values(groupedEquipments).forEach(eqs => count += eqs.length);
    return count;
  }, [groupedEquipments]);

  const filledEquipmentCount = useMemo(() => {
    let count = 0;
    Object.values(groupedEquipments).forEach(eqs => {
      count += eqs.filter(eq => eq.reading !== undefined && eq.reading !== '').length;
    });
    return count;
  }, [groupedEquipments]);

  const pendingEquipmentCount = totalEquipmentCount - filledEquipmentCount;



  // Show full-screen spinner while restoring session (prevents login flash)
  if (isSessionLoading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-slate-500 font-medium">Memulihkan sesi...</p>
        </div>
      </div>
    );
  }

  if (isScreenshotMode) {
    const params = new URLSearchParams(window.location.search);
    const tabParam = (params.get('tab') || '').toLowerCase().trim();
    const monthParam = params.get('month') || '';
    const screenshotUser = currentUser || { nik: 'SYSTEM_BOT', name: 'Bot Monitoring', role: 'admin' };
    return (
      <div className="bg-white">
        {tabParam === 'rekap' ? (
          <RekapMonitoringView
            currentUser={screenshotUser}
            equipments={equipments}
            screenshotMode={true}
            initialMonth={monthParam}
          />
        ) : (
          <VehicleMonitoringView currentUser={screenshotUser} screenshotMode={true} />
        )}
      </div>
    );
  }

  if (IS_DEV_ENV && !devWebUnlocked) {
    return (
      <DevWebLockView 
        onUnlock={() => {
          try {
            sessionStorage.setItem('devpmreg5_web_unlocked', '1');
          } catch (e) {}
          setDevWebUnlocked(true);
        }} 
      />
    );
  }

  if (!currentUser) {
    return (
      <LoginView 
        onLogin={(user) => {
          setCurrentUser(user);
          localStorage.setItem('sapApp_session_nik', user.nik);
        }} 
      />
    );
  }

  if (activeTab === 'knowledge-base') {
    return (
      <DocsKnowledgeBaseView 
        currentUser={currentUser} 
        onBackToApp={() => {
          setActiveTab('dashboard');
          window.history.pushState({}, '', window.location.pathname);
        }} 
      />
    );
  }

  return (
    <div className="flex h-[100dvh] bg-[#f8fafc] font-sans overflow-hidden print:h-auto print:overflow-visible print:bg-white">
      
      {/* Mobile Sidebar Overlay */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-[#0f172a]/50 z-40 md:hidden backdrop-blur-xs"
          onClick={() => setIsMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside 
        aria-label="Navigasi utama"
        className={`
          group fixed md:relative h-full bg-[#064e3b] text-white flex flex-col transition-colors duration-300 shadow-lg z-50 border-r border-[#065f46] overflow-hidden print:hidden
          ${isMobileMenuOpen ? 'translate-x-0 w-64' : '-translate-x-full w-64 md:translate-x-0'} 
          ${isSidebarOpen && !isMobileMenuOpen ? 'md:w-64' : 'md:w-[72px] md:hover:w-64'}
        `}
      >
        {/* Sidebar Header */}
        <div className="p-4 flex items-center justify-between border-b border-white/15 min-h-[64px] relative z-10">
          <span className={`font-extrabold text-[10px] uppercase tracking-widest text-emerald-200 pl-2 ${isSidebarOpen || isMobileMenuOpen ? 'block' : 'hidden group-hover:block'}`}>
            PM REGIONAL 5
          </span>
          <button
            type="button"
            aria-label="Tutup menu navigasi"
            onClick={() => {
              if (window.innerWidth < 768) {
                setIsMobileMenuOpen(!isMobileMenuOpen);
              } else {
                setIsSidebarOpen(!isSidebarOpen);
              }
            }}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center p-2 hover:bg-white/10 rounded-xl text-emerald-100 hover:text-white transition-colors mx-auto md:hidden"
          >
            <ChevronsLeft size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={isSidebarOpen ? 'Ciutkan sidebar' : 'Perluas sidebar'}
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="hidden md:flex items-center justify-center p-2 hover:bg-white/10 rounded-xl text-emerald-100 hover:text-white transition-colors mx-auto"
          >
            <Menu size={20} aria-hidden="true" />
          </button>
        </div>
        
        {/* Navigation List Grouped by SAP PM Hierarchy */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden py-4 space-y-4 px-3 relative z-10">
          {/* Group 1: Master Data */}
          <div className="space-y-1">
            <p className={`text-[10px] font-bold text-emerald-200 uppercase tracking-widest px-3 mb-2 ${isSidebarOpen || isMobileMenuOpen ? 'block' : 'hidden group-hover:block'}`}>
              Master Data (PM-EQ)
            </p>
            <button 
              type="button"
              onClick={() => {
                setActiveTab('master');
                window.history.pushState({}, '', '?tab=master');
                setIsMobileMenuOpen(false);
              }} 
              className={`w-full min-h-[44px] md:min-h-[40px] flex items-center px-3 py-2 rounded-xl transition-colors border-l-2 ${activeTab === 'master' ? 'bg-[#10b981]/20 text-white border-[#10b981] font-bold' : 'border-transparent text-slate-200 hover:bg-white/10 hover:text-white'}`}
              title="Master Data Equipment"
            >
              <Database size={18} aria-hidden="true" className={isSidebarOpen || isMobileMenuOpen ? "mr-4 shrink-0" : "mx-auto shrink-0 group-hover:mr-4 group-hover:mx-0"} />
              <span className={`text-xs font-semibold ${isSidebarOpen || isMobileMenuOpen ? 'block' : 'hidden group-hover:block'}`}>
                Master Data Alat
              </span>
            </button>
          </div>

          {/* Group 2: Logbook / Input */}
          <div className="space-y-1">
            <p className={`text-[10px] font-bold text-emerald-200 uppercase tracking-widest px-3 mb-2 ${isSidebarOpen || isMobileMenuOpen ? 'block' : 'hidden group-hover:block'}`}>
              Logbook Transaksi (IK11)
            </p>
            <div className="space-y-1">
              <button
                type="button"
                aria-expanded={isDashboardMenuOpen}
                onClick={() => {
                  if (activeTab === 'dashboard') {
                    setIsDashboardMenuOpen((prev) => !prev);
                  } else {
                    selectDashboardSubTab(dashboardSubTab || 'isi');
                  }
                }}
                className={`w-full min-h-[44px] md:min-h-[40px] flex items-center justify-between px-3 py-2 rounded-xl transition-colors border-l-2 ${activeTab === 'dashboard' ? 'bg-[#10b981]/15 text-[#34d399] border-[#10b981]' : 'border-transparent text-slate-300 hover:bg-slate-800/50 hover:text-white'}`}
                title="Jam Jalan Mesin Pabrik"
              >
                <span className="flex items-center min-w-0">
                  <LayoutDashboard size={18} aria-hidden="true" className={isSidebarOpen || isMobileMenuOpen ? "mr-4 shrink-0" : "mx-auto group-hover:mr-4 group-hover:mx-0 shrink-0"} />
                  <span className={`text-xs font-semibold truncate ${isSidebarOpen || isMobileMenuOpen ? 'block' : 'hidden group-hover:block'}`}>
                    Jam Jalan Mesin Pabrik
                  </span>
                </span>
                <ChevronDown
                  size={14}
                  aria-hidden="true"
                  className={`shrink-0 transition-transform duration-200 ${isDashboardMenuOpen ? 'rotate-180' : ''} ${isSidebarOpen || isMobileMenuOpen ? 'block' : 'hidden group-hover:block'}`}
                />
              </button>

              {isDashboardMenuOpen && (
                <div
                  role="group"
                  aria-label="Sub-menu Jam Jalan Mesin Pabrik"
                  className={`ml-4 pl-2.5 border-l border-white/15 space-y-0.5 ${isSidebarOpen || isMobileMenuOpen ? 'block' : 'hidden group-hover:block'}`}
                >
                  {[
                    { id: 'isi', label: 'Isi Jam Jalan Pabrik', icon: FileSpreadsheet },
                    { id: 'riwayat', label: 'Riwayat & Kalender', icon: Calendar },
                    { id: 'rekap', label: 'Rekap Monitoring Regional', icon: ClipboardList },
                    { id: 'hm-norma', label: 'Monitoring HM', icon: Wrench },
                  ].map((sub) => {
                    const SubIcon = sub.icon;
                    const isSubActive = activeTab === 'dashboard' && dashboardSubTab === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => selectDashboardSubTab(sub.id)}
                        className={`w-full min-h-[44px] md:min-h-[34px] flex items-center gap-2.5 px-2.5 py-2 md:py-1.5 rounded-lg text-xs md:text-[11px] transition-colors text-left ${
                          isSubActive
                            ? 'bg-white/15 text-white font-bold shadow-2xs'
                            : 'text-slate-200 hover:bg-white/10 hover:text-white font-medium'
                        }`}
                      >
                        <SubIcon size={14} aria-hidden="true" className={`shrink-0 ${isSubActive ? 'text-[#34d399]' : 'text-slate-300'}`} />
                        <span className="truncate">{sub.label}</span>
                      </button>
                    );
                  })}

                  <a
                    href="https://cmms.ptpn4.co.id/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[44px] md:min-h-[34px] flex items-center gap-2.5 px-2.5 py-2 md:py-1.5 rounded-lg text-xs md:text-[11px] font-medium text-emerald-200 hover:bg-white/10 hover:text-white transition-colors"
                    title="Buka CMMS PTPN IV (cmms.ptpn4.co.id)"
                  >
                    <ExternalLink size={14} aria-hidden="true" className="shrink-0 text-emerald-300" />
                    <span className="truncate">CMMS PTPN IV</span>
                  </a>
                </div>
              )}
            </div>

            <div className="space-y-1">
              <button
                type="button"
                aria-expanded={isVehicleMenuOpen}
                onClick={() => {
                  if (activeTab === 'vehicle') {
                    setIsVehicleMenuOpen((prev) => !prev);
                  } else {
                    const defaultVSub = vehicleSubTab || (isAdmin ? 'summary-regional' : 'unit-checklist');
                    selectVehicleSubTab(defaultVSub);
                  }
                }}
                className={`w-full min-h-[44px] md:min-h-[40px] flex items-center justify-between px-3 py-2 rounded-xl transition-colors border-l-2 ${activeTab === 'vehicle' ? 'bg-[#10b981]/15 text-[#34d399] border-[#10b981]' : 'border-transparent text-slate-300 hover:bg-slate-800/50 hover:text-white'}`}
                title="Logbook Kendaraan"
              >
                <span className="flex items-center min-w-0">
                  <Truck size={18} aria-hidden="true" className={isSidebarOpen || isMobileMenuOpen ? "mr-4 shrink-0" : "mx-auto group-hover:mr-4 group-hover:mx-0 shrink-0"} />
                  <span className={`text-xs font-semibold truncate ${isSidebarOpen || isMobileMenuOpen ? 'block' : 'hidden group-hover:block'}`}>
                    Logbook Kendaraan
                  </span>
                </span>
                <ChevronDown
                  size={14}
                  aria-hidden="true"
                  className={`shrink-0 transition-transform duration-200 ${isVehicleMenuOpen ? 'rotate-180' : ''} ${isSidebarOpen || isMobileMenuOpen ? 'block' : 'hidden group-hover:block'}`}
                />
              </button>

              {isVehicleMenuOpen && (
                <div
                  role="group"
                  aria-label="Sub-menu Logbook Kendaraan"
                  className={`ml-4 pl-2.5 border-l border-white/15 space-y-0.5 ${isSidebarOpen || isMobileMenuOpen ? 'block' : 'hidden group-hover:block'}`}
                >
                  {[
                    { id: 'unit-checklist', label: 'Checklist Kebun (Unit)', icon: Calendar, show: true },
                    { id: 'summary-regional', label: 'Rekap Regional 5', icon: BarChart2, show: true },
                    { id: 'detail-veh', label: 'Daftar Kendaraan', icon: Truck, show: isAdmin },
                    { id: 'log-raw', label: 'Log Transaksi Asli', icon: FileSpreadsheet, show: true },
                    { id: 'zco-reconciliation', label: 'Verifikasi Biaya (ZCO)', icon: Coins, show: true },
                    { id: 'fuel-evaluation', label: 'Evaluasi BBM (Solar)', icon: Fuel, show: true },
                  ].filter((sub) => sub.show).map((sub) => {
                    const SubIcon = sub.icon;
                    const resolvedVehicleSub = vehicleSubTab || (isAdmin ? 'summary-regional' : 'unit-checklist');
                    const isSubActive = activeTab === 'vehicle' && resolvedVehicleSub === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => selectVehicleSubTab(sub.id)}
                        className={`w-full min-h-[44px] md:min-h-[34px] flex items-center gap-2.5 px-2.5 py-2 md:py-1.5 rounded-lg text-xs md:text-[11px] transition-colors text-left ${
                          isSubActive
                            ? 'bg-white/15 text-white font-bold shadow-2xs'
                            : 'text-slate-200 hover:bg-white/10 hover:text-white font-medium'
                        }`}
                      >
                        <SubIcon size={14} aria-hidden="true" className={`shrink-0 ${isSubActive ? 'text-[#34d399]' : 'text-slate-300'}`} />
                        <span className="truncate">{sub.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Group 3: Reconciliation & Reports */}
          <div className="space-y-1">
            <p className={`text-[10px] font-bold text-emerald-200 uppercase tracking-widest px-3 mb-2 ${isSidebarOpen || isMobileMenuOpen ? 'block' : 'hidden group-hover:block'}`}>
              Sinkronisasi &amp; Laporan
            </p>
            {isDev && (
              <button 
                type="button"
                onClick={() => {
                  setActiveTab('verifikasi');
                  window.history.pushState({}, '', '?tab=verifikasi');
                  setIsMobileMenuOpen(false);
                }} 
                className={`w-full min-h-[44px] md:min-h-[40px] flex items-center px-3 py-2 rounded-xl transition-colors border-l-2 ${activeTab === 'verifikasi' ? 'bg-[#10b981]/20 text-white border-[#10b981] font-bold' : 'border-transparent text-slate-200 hover:bg-white/10 hover:text-white'}`}
                title="Verifikasi Sinkronisasi SAP"
              >
                <CheckCircle size={18} aria-hidden="true" className={isSidebarOpen || isMobileMenuOpen ? "mr-4 shrink-0" : "mx-auto shrink-0 group-hover:mr-4 group-hover:mx-0"} />
                <span className={`text-xs font-semibold ${isSidebarOpen || isMobileMenuOpen ? 'block' : 'hidden group-hover:block'}`}>
                  Verifikasi SAP
                </span>
              </button>
            )}

            {isDev && (
              <button 
                type="button"
                onClick={() => {
                  setActiveTab('table');
                  window.history.pushState({}, '', window.location.pathname);
                  setIsMobileMenuOpen(false);
                }} 
                className={`w-full min-h-[44px] md:min-h-[40px] flex items-center px-3 py-2 rounded-xl transition-colors border-l-2 ${activeTab === 'table' ? 'bg-[#10b981]/20 text-white border-[#10b981] font-bold' : 'border-transparent text-slate-200 hover:bg-white/10 hover:text-white'}`}
                title="Tabel & Ekspor SAP"
              >
                <ClipboardList size={18} aria-hidden="true" className={isSidebarOpen || isMobileMenuOpen ? "mr-4 shrink-0" : "mx-auto shrink-0 group-hover:mr-4 group-hover:mx-0"} />
                <span className={`text-xs font-semibold ${isSidebarOpen || isMobileMenuOpen ? 'block' : 'hidden group-hover:block'}`}>
                  Tabel &amp; Ekspor SAP
                </span>
              </button>
            )}

            <button 
              type="button"
              onClick={() => {
                setActiveTab('work-order');
                window.history.pushState({}, '', '?tab=work-order');
                setIsMobileMenuOpen(false);
              }} 
              className={`w-full min-h-[44px] md:min-h-[40px] flex items-center px-3 py-2 rounded-xl transition-colors border-l-2 ${activeTab === 'work-order' ? 'bg-[#10b981]/20 text-white border-[#10b981] font-bold' : 'border-transparent text-slate-200 hover:bg-white/10 hover:text-white'}`}
              title="Monitoring Work Order"
            >
              <FileSpreadsheet size={18} aria-hidden="true" className={isSidebarOpen || isMobileMenuOpen ? "mr-4 shrink-0" : "mx-auto shrink-0 group-hover:mr-4 group-hover:mx-0"} />
              <span className={`text-xs font-semibold ${isSidebarOpen || isMobileMenuOpen ? 'block' : 'hidden group-hover:block'}`}>
                Monitoring Work Order
              </span>
            </button>

            {isDev && (
              <button 
                type="button"
                onClick={() => {
                  setActiveTab('monitoring');
                  window.history.pushState({}, '', window.location.pathname);
                  setIsMobileMenuOpen(false);
                }} 
                className={`w-full min-h-[44px] md:min-h-[40px] flex items-center px-3 py-2 rounded-xl transition-colors border-l-2 ${activeTab === 'monitoring' ? 'bg-[#10b981]/20 text-white border-[#10b981] font-bold' : 'border-transparent text-slate-200 hover:bg-white/10 hover:text-white'}`}
                title="Monitoring & Kepatuhan Bulanan"
              >
                <Activity size={18} aria-hidden="true" className={isSidebarOpen || isMobileMenuOpen ? "mr-4 shrink-0" : "mx-auto shrink-0 group-hover:mr-4 group-hover:mx-0"} />
                <span className={`text-xs font-semibold ${isSidebarOpen || isMobileMenuOpen ? 'block' : 'hidden group-hover:block'}`}>
                  Monitoring Bulanan
                </span>
              </button>
            )}
            
            <button 
              type="button"
              onClick={() => {
                setActiveTab('berita-acara');
                window.history.pushState({}, '', '?tab=berita-acara');
                setIsMobileMenuOpen(false);
              }} 
              className={`w-full min-h-[44px] md:min-h-[40px] flex items-center px-3 py-2 rounded-xl transition-colors border-l-2 ${activeTab === 'berita-acara' ? 'bg-[#10b981]/20 text-white border-[#10b981] font-bold' : 'border-transparent text-slate-200 hover:bg-white/10 hover:text-white'}`}
              title="Cetak Berita Acara Logbook"
            >
              <FileText size={18} aria-hidden="true" className={isSidebarOpen || isMobileMenuOpen ? "mr-4 shrink-0" : "mx-auto shrink-0 group-hover:mr-4 group-hover:mx-0"} />
              <span className={`text-xs font-semibold truncate ${isSidebarOpen || isMobileMenuOpen ? 'block' : 'hidden group-hover:block'}`}>
                Berita Acara
              </span>
            </button>
          </div>

          {/* Group 4: Referensi SAP PM */}
          <div className="space-y-1 pt-2 border-t border-white/10">
            <p className={`text-[10px] font-bold text-emerald-200 uppercase tracking-widest px-3 mb-2 ${isSidebarOpen || isMobileMenuOpen ? 'block' : 'hidden group-hover:block'}`}>
              Referensi SAP PM
            </p>
            <button 
              type="button"
              onClick={() => {
                setActiveTab('sap-guide');
                window.history.pushState({}, '', '?tab=sap-guide');
                setIsMobileMenuOpen(false);
              }} 
              className={`w-full flex items-center px-3 py-2.5 rounded-xl transition-colors border-l-2 ${(activeTab === 'sap-guide' || activeTab === 'guide') ? 'bg-[#10b981]/15 text-[#34d399] border-[#10b981]' : 'border-transparent text-slate-300 hover:bg-slate-800/50 hover:text-white'}`}
              title="Panduan T-Code SAP PM"
            >
              <BookOpen size={18} aria-hidden="true" className={isSidebarOpen || isMobileMenuOpen ? "mr-4 shrink-0" : "mx-auto group-hover:mr-4 group-hover:mx-0 shrink-0"} />
              <span className={`text-xs font-semibold truncate ${isSidebarOpen || isMobileMenuOpen ? 'block' : 'hidden group-hover:block'}`}>
                Panduan T-Code SAP
              </span>
            </button>

            <button 
              type="button"
              onClick={() => openNormaReference({ subTab: 'katalog-hm', search: '' })} 
              className={`w-full flex items-center px-3 py-2.5 rounded-xl transition-colors border-l-2 ${activeTab === 'norma-pm' && normaRefParams.subTab !== 'dev-rumusan' ? 'bg-[#10b981]/15 text-[#34d399] border-[#10b981]' : 'border-transparent text-slate-300 hover:bg-slate-800/50 hover:text-white'}`}
              title="Referensi Norma PM & Monitoring Solar"
            >
              <Wrench size={18} aria-hidden="true" className={isSidebarOpen || isMobileMenuOpen ? "mr-4 shrink-0" : "mx-auto group-hover:mr-4 group-hover:mx-0 shrink-0"} />
              <span className={`text-xs font-semibold truncate ${isSidebarOpen || isMobileMenuOpen ? 'block' : 'hidden group-hover:block'}`}>
                Referensi Norma PM
              </span>
            </button>

            {canViewDevFormulas && (
              <button 
                type="button"
                onClick={() => openNormaReference({ subTab: 'dev-rumusan', search: '' })} 
                className={`w-full flex items-center px-3 py-2.5 rounded-xl transition-colors border-l-2 ${activeTab === 'norma-pm' && normaRefParams.subTab === 'dev-rumusan' ? 'bg-amber-500/15 text-amber-200 border-amber-400' : 'border-transparent text-slate-300 hover:bg-slate-800/50 hover:text-white'}`}
                title="Rumusan Sistem Aktif (Khusus DEV)"
              >
                <Terminal size={18} aria-hidden="true" className={isSidebarOpen || isMobileMenuOpen ? "mr-4 shrink-0 text-amber-300" : "mx-auto group-hover:mr-4 group-hover:mx-0 shrink-0 text-amber-300"} />
                <span className={`text-xs font-semibold truncate ${isSidebarOpen || isMobileMenuOpen ? 'flex items-center gap-2' : 'hidden group-hover:flex items-center gap-2'}`}>
                  <span>Rumusan Sistem</span>
                  <span className="font-mono text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 border border-amber-300/30">
                    DEV
                  </span>
                </span>
              </button>
            )}

            <a 
              href="https://cmms.ptpn4.co.id/"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center px-3 py-2.5 rounded-xl transition-colors border-l-2 border-transparent text-slate-300 hover:bg-slate-800/50 hover:text-emerald-300"
              title="Portal CMMS PTPN IV (cmms.ptpn4.co.id)"
            >
              <ExternalLink size={18} aria-hidden="true" className={isSidebarOpen || isMobileMenuOpen ? "mr-4 shrink-0 text-emerald-400" : "mx-auto shrink-0 text-emerald-400 group-hover:mr-4 group-hover:mx-0"} />
              <span className={`text-xs font-semibold truncate ${isSidebarOpen || isMobileMenuOpen ? 'block' : 'hidden group-hover:block'}`}>
                Portal CMMS PTPN IV
              </span>
            </a>
          </div>

          {/* Group 5: Sistem & Akun */}
          <div className="space-y-1 pt-2 border-t border-white/10">
            <p className={`text-[10px] font-bold text-emerald-200 uppercase tracking-widest px-3 mb-2 ${isSidebarOpen || isMobileMenuOpen ? 'block' : 'hidden group-hover:block'}`}>
              Sistem &amp; Akun
            </p>
            {isAdmin ? (
              <button 
                type="button"
                onClick={() => {
                  setActiveTab('settings');
                  setIsMobileMenuOpen(false);
                }} 
                className={`w-full min-h-[44px] md:min-h-[40px] flex items-center px-3 py-2 rounded-xl transition-colors border-l-2 ${activeTab === 'settings' ? 'bg-[#10b981]/20 text-white border-[#10b981] font-bold' : 'border-transparent text-slate-200 hover:bg-white/10 hover:text-white'}`}
                title="Pengaturan Sistem"
              >
                <Settings size={18} aria-hidden="true" className={isSidebarOpen || isMobileMenuOpen ? "mr-4 shrink-0" : "mx-auto group-hover:mr-4 group-hover:mx-0 shrink-0"} />
                <span className={`text-xs font-semibold ${isSidebarOpen || isMobileMenuOpen ? 'block' : 'hidden group-hover:block'}`}>
                  Pengaturan
                </span>
              </button>
            ) : (
              <button 
                type="button"
                onClick={() => {
                  setActiveTab('settings');
                  setIsMobileMenuOpen(false);
                }} 
                className={`w-full min-h-[44px] md:min-h-[40px] flex items-center px-3 py-2 rounded-xl transition-colors border-l-2 ${activeTab === 'settings' ? 'bg-[#10b981]/20 text-white border-[#10b981] font-bold' : 'border-transparent text-slate-200 hover:bg-white/10 hover:text-white'}`}
                title="Informasi Akun"
              >
                <User size={18} aria-hidden="true" className={isSidebarOpen || isMobileMenuOpen ? "mr-4 shrink-0" : "mx-auto group-hover:mr-4 group-hover:mx-0 shrink-0"} />
                <span className={`text-xs font-semibold ${isSidebarOpen || isMobileMenuOpen ? 'block' : 'hidden group-hover:block'}`}>
                  Info Akun
                </span>
              </button>
            )}

            {/* Inbox Tab - visible only for DEV */}
            {isDev && (
              <button
                type="button"
                onClick={() => { setActiveTab('inbox'); setIsMobileMenuOpen(false); }}
                className={`w-full min-h-[44px] md:min-h-[40px] flex items-center px-3 py-2 rounded-xl transition-colors border-l-2 ${activeTab === 'inbox' ? 'bg-[#10b981]/20 text-white border-[#10b981] font-bold' : 'border-transparent text-slate-200 hover:bg-white/10 hover:text-white'}`}
                title="Inbox Bantuan"
              >
                <MessageSquare size={18} aria-hidden="true" className={isSidebarOpen || isMobileMenuOpen ? "mr-4 shrink-0" : "mx-auto group-hover:mr-4 group-hover:mx-0 shrink-0"} />
                <span className={`text-xs font-semibold truncate ${isSidebarOpen || isMobileMenuOpen ? 'block' : 'hidden group-hover:block'}`}>
                  Inbox Bantuan
                </span>
              </button>
            )}
          </div>
        </nav>

        {/* Sidebar Footer & Toggle */}
        <div className="hidden md:flex p-4 border-t border-white/10 justify-center relative z-10">
          <button
            type="button"
            aria-label={isSidebarOpen ? 'Ciutkan panel samping' : 'Perluas panel samping'}
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="p-2 bg-black/15 border border-white/10 hover:bg-white/10 hover:text-white rounded-xl text-emerald-100 transition-colors"
          >
            {isSidebarOpen ? <ChevronsLeft size={16} aria-hidden="true" /> : <ChevronsRight size={16} aria-hidden="true" />}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col h-[100dvh] overflow-hidden print:h-auto print:overflow-visible print:w-full print:block">
        {/* Top Navbar */}
        <header className="bg-white border-b border-slate-200 h-[60px] sm:h-[64px] flex items-center justify-between px-3 sm:px-6 shrink-0 z-[100] shadow-sm relative print:hidden">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              aria-label="Buka menu navigasi"
              aria-expanded={isMobileMenuOpen}
              className="md:hidden min-h-[44px] px-2.5 -ml-1 inline-flex items-center gap-1.5 text-slate-700 hover:bg-slate-100 active:bg-slate-200 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-[#064e3b] shrink-0"
              onClick={() => setIsMobileMenuOpen(true)}
            >
              <Menu size={18} aria-hidden="true" />
              <span className="text-xs font-bold">Menu</span>
            </button>
            <Database className="text-[#0f766e] hidden sm:block shrink-0" size={20} aria-hidden="true" />
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <h1 className="text-[clamp(0.875rem,1.5vw,1rem)] font-bold text-slate-800 tracking-tight truncate">PM Regional 5</h1>
              {IS_DEV_ENV && (
                <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-800 border border-amber-500/30 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" aria-hidden="true"></span>
                  <span className="hidden sm:inline">DEV PLAYGROUND</span>
                  <span className="sm:hidden">DEV</span>
                </span>
              )}
            </div>
          </div>
          
          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            <HeaderClock />

            <div className="hidden lg:block h-6 w-px bg-slate-200" aria-hidden="true"></div>
            
            <div className="relative">
              <button
                type="button"
                aria-expanded={isProfileDropdownOpen}
                aria-label={`Menu akun ${currentUser.name}`}
                className="flex items-center gap-2.5 min-h-[44px] px-1.5 sm:px-2 rounded-lg hover:bg-slate-50 active:bg-slate-100 transition-colors focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
              >
                <div className="bg-[#0f766e]/10 p-2 rounded-full border border-[#0f766e]/20 text-[#0f766e]">
                  <User size={16} aria-hidden="true" />
                </div>
                <div className="hidden md:flex items-center gap-1">
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wide truncate max-w-[150px]">{currentUser.name}</span>
                  <ChevronDown size={12} aria-hidden="true" className={`text-slate-600 transition-transform ${isProfileDropdownOpen ? 'rotate-180' : ''}`} />
                </div>
              </button>

              {/* Dropdown Menu */}
              {isProfileDropdownOpen && (
                <>
                  <div 
                    className="fixed inset-0 z-40" 
                    onClick={() => setIsProfileDropdownOpen(false)}
                  ></div>
                  <div className="absolute right-0 mt-2 w-64 bg-white text-slate-800 rounded-2xl shadow-2xl border border-slate-200/90 z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200 ring-1 ring-black/5">
                    <div className="p-3.5 border-b border-slate-100 bg-slate-50/70 flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#064e3b]/10 border border-[#064e3b]/20 flex items-center justify-center font-bold text-[#064e3b] text-xs shadow-inner shrink-0">
                        {getInitials(currentUser.name)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <h4 className="text-xs font-bold text-slate-800 uppercase truncate">{currentUser.name}</h4>
                          <span className={`text-[9px] font-black px-1.5 py-0.5 rounded uppercase ${
                            currentUser?.role?.toUpperCase() === 'DEV' ? 'bg-emerald-100 text-emerald-800' :
                            currentUser?.role?.toUpperCase() === 'ADMIN' ? 'bg-purple-100 text-purple-800' :
                            'bg-blue-100 text-blue-800'
                          }`}>
                            {currentUser?.role || 'USER'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 font-mono truncate">{currentUser.nik}@ptpn4.id</p>
                      </div>
                    </div>
                    <div className="p-1.5 space-y-0.5">
                      <button 
                        onClick={() => {
                          setActiveTab('settings');
                          setIsProfileDropdownOpen(false);
                          setIsMobileMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:text-[#064e3b] hover:bg-emerald-50/60 rounded-xl transition-colors text-left cursor-pointer"
                      >
                        <Settings size={14} className="text-slate-600" aria-hidden="true" />
                        <span>Settings</span>
                      </button>

                    </div>
                    <div className="p-1.5 border-t border-slate-100 bg-slate-50/40">
                      <button 
                        onClick={() => {
                          setCurrentUser(null);
                          localStorage.removeItem('sapApp_session_nik');
                          setIsProfileDropdownOpen(false);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-600 font-semibold hover:bg-red-50 rounded-xl transition-colors text-left cursor-pointer"
                      >
                        <LogOut size={14} />
                        <span>Log out</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Content */}
        <main className={`flex-1 overflow-y-auto ${(activeTab === 'sap-guide' || activeTab === 'guide' || activeTab === 'norma-pm') ? 'p-0' : 'p-3 sm:p-6 lg:p-8'} print:overflow-visible print:block print:p-0`}>
          
          {activeTab !== 'dashboard' && activeTab !== 'monitoring' && activeTab !== 'verifikasi' && activeTab !== 'berita-acara' && activeTab !== 'sap-guide' && activeTab !== 'guide' && activeTab !== 'norma-pm' && activeTab !== 'work-order' && activeTab !== 'inbox' && activeTab !== 'knowledge-base' && (
            <div className="flex justify-between items-end mb-8">
              <h2 className="text-[26px] font-light text-slate-800 tracking-tight">
                {activeTab === 'table' && 'Tabel & Ekspor SAP'}
                {activeTab === 'master' && 'Master Data Equipment'}
                {activeTab === 'settings' && 'Pengaturan Sistem'}
                {activeTab === 'inbox' && 'Inbox Bantuan (Live Chat)'}
              </h2>
              
              {activeTab === 'table' && templateData && (
                <button 
                  type="button"
                  onClick={handleExport}
                  className="bg-[#064e3b] hover:bg-[#047857] transition-colors text-white px-5 py-2.5 min-h-[44px] rounded-xl shadow-xs flex items-center gap-2 font-bold text-sm"
                >
                  <Download size={18} aria-hidden="true" />
                  Export to SAP
                </button>
              )}
            </div>
          )}

          {/* TAB: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="-mx-3 -my-3 sm:-mx-6 sm:-my-6 lg:-mx-8 lg:-my-8 h-[calc(100dvh-60px)] sm:h-[calc(100dvh-64px)]">
              {loading ? (
                <div className="flex flex-col items-center justify-center py-28 bg-white rounded-2xl shadow-sm border border-slate-200 m-8 space-y-4">
                  <div className="relative flex items-center justify-center">
                    <div className="w-16 h-16 border-4 border-emerald-200 border-t-[#064e3b] rounded-full animate-spin"></div>
                    <RefreshCw size={24} className="absolute text-[#064e3b]" aria-hidden="true" />
                  </div>
                  <div className="text-center space-y-1">
                    <h3 className="text-lg font-bold text-slate-900">Memuat Data PM Regional 5...</h3>
                    <p className="text-xs text-slate-600 font-medium">Mohon tunggu sebentar, sedang mengunduh master data &amp; logbook dari server.</p>
                  </div>
                </div>
              ) : (
                <DailyDashboard 
                  masterMap={masterMap}
                  templateData={templateData} 
                  equipments={equipments} 
                  setEquipments={setEquipments}
                  currentUser={currentUser}
                  sapSyncedDates={sapSyncedDates}
                  setSapSyncedDates={setSapSyncedDates}
                  initialSubTab={dashboardSubTab}
                  onOpenNormaReference={openNormaReference}
                />
              )}
            </div>
          )}

          {/* TAB: MONITORING BULANAN */}
          {activeTab === 'monitoring' && (
            <div className="-mx-3 -my-3 sm:-mx-6 sm:-my-6 lg:-mx-8 lg:-my-8 h-[calc(100vh-100px)]">
              <MonitoringDashboard 
                equipments={equipments} 
                currentUser={currentUser} 
              />
            </div>
          )}

          {/* TAB: VERIFIKASI SAP */}
          {activeTab === 'verifikasi' && (
            <div className="-mx-3 -my-3 sm:-mx-6 sm:-my-6 lg:-mx-8 lg:-my-8 h-[calc(100vh-100px)]">
              <SAPVerificationView 
                equipments={equipments}
                currentUser={currentUser}
              />
            </div>
          )}

          {/* TAB: VEHICLE MONITORING */}
          {activeTab === 'vehicle' && (
            <div className="-mx-3 -my-3 sm:-mx-6 sm:-my-6 lg:-mx-8 lg:-my-8 min-h-[calc(100vh-100px)]">
              <VehicleMonitoringView
                currentUser={currentUser}
                initialSubTab={vehicleSubTab}
                onSubTabChange={setVehicleSubTab}
                onOpenNormaReference={openNormaReference}
              />
            </div>
          )}

          {/* TAB: BERITA ACARA */}
          {activeTab === 'berita-acara' && (
            <div className="-mx-3 -my-3 sm:-mx-6 sm:-my-6 lg:-mx-8 lg:-my-8 min-h-[calc(100vh-100px)]">
              <BeritaAcaraView currentUser={currentUser} masterMap={masterMap} equipments={equipments} />
            </div>
          )}

          {/* TAB: SAP GUIDE */}
          {(activeTab === 'sap-guide' || activeTab === 'guide') && (
            <div className="min-h-full">
              <SAPTransactionGuideView isDev={canViewDevFormulas} />
            </div>
          )}

          {/* TAB: WORK ORDER MONITORING */}
          {activeTab === 'work-order' && (
            <div className="-mx-3 -my-3 sm:-mx-6 sm:-my-6 lg:-mx-8 lg:-my-8 min-h-[calc(100vh-100px)]">
              <WorkOrderMonitoringView currentUser={currentUser} />
            </div>
          )}

          {/* TAB: REFERENSI NORMA PM (ALL NORMS UNIFIED) */}
          {activeTab === 'norma-pm' && (
            <div className="min-h-full bg-[#f8fafc]">
              <NormaPMReferenceView
                key={normaRefParams.key}
                initialSubTab={normaRefParams.subTab}
                initialSearch={normaRefParams.search}
                standalone
                isDev={canViewDevFormulas}
              />
            </div>
          )}

          {/* TAB: KNOWLEDGE BASE / CMMS DOCS */}
          {activeTab === 'knowledge-base' && (
            <div className="-mx-3 -my-3 sm:-mx-6 sm:-my-6 lg:-mx-8 lg:-my-8 min-h-screen">
              <DocsKnowledgeBaseView currentUser={currentUser} onBackToApp={() => setActiveTab('dashboard')} />
            </div>
          )}

          {error && (
            <div className={`bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center gap-3 mb-6 shadow-sm ${(activeTab === 'sap-guide' || activeTab === 'guide') ? 'mx-4 my-4 sm:mx-6 lg:mx-8' : ''}`}>
              <AlertCircle size={20} />
              <p>{error}</p>
            </div>
          )}

          {/* TAB: SETTINGS & PROFILE */}
          {activeTab === 'settings' && (
            <div className="space-y-8 max-w-6xl mx-auto pb-12">
              
              {/* Page Title & Breadcrumb */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-[#064e3b]/10 border border-[#064e3b]/20 flex items-center justify-center text-[#064e3b] shadow-inner">
                    <Settings size={24} />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-slate-800 tracking-tight">Pengaturan & Profil Pengguna</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Kelola informasi akun, kredensial sandi, dan manajemen konfigurasi sistem PM Regional 5.</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 text-[#064e3b] border border-emerald-200">
                    <span className="w-2 h-2 rounded-full bg-emerald-600" aria-hidden="true"></span>
                    Database Cloud Aktif
                  </span>
                </div>
              </div>

              {/* Profile Card (Executive ID Style) */}
              <div className="bg-white rounded-2xl overflow-hidden shadow-sm border border-slate-200 relative">
                {/* Clean Forest Canopy Header */}
                <div className="h-32 bg-[#064e3b] relative overflow-hidden">
                  <div className="absolute right-6 top-6 flex items-center gap-2">
                    <span className={`font-mono text-[10px] font-black tracking-widest px-3 py-1 rounded-md uppercase border ${
                      currentUser?.role?.toUpperCase() === 'DEV' ? 'bg-emerald-900 text-emerald-100 border-emerald-700' :
                      currentUser?.role?.toUpperCase() === 'ADMIN' ? 'bg-slate-800 text-white border-slate-700' :
                      'bg-white text-[#064e3b] border-slate-200'
                    }`}>
                      ROLE {currentUser?.role || 'USER'}
                    </span>
                  </div>
                </div>
                
                <div className="px-6 sm:px-8 pb-8 pt-0 relative">
                  {/* Avatar & Header Info */}
                  <div className="flex flex-col sm:flex-row gap-6 items-start sm:items-end -mt-16 mb-6">
                    <div className="w-28 h-28 rounded-2xl bg-white p-1.5 shadow-md border-2 border-slate-200 flex-shrink-0">
                      <div className="w-full h-full rounded-xl bg-[#064e3b] flex items-center justify-center text-white font-extrabold text-3xl">
                        {getInitials(currentUser.name)}
                      </div>
                    </div>
                    <div className="flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-3">
                        <h2 className="text-2xl font-black text-slate-900 tracking-tight">{currentUser.name || 'Pengguna'}</h2>
                        <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-md border border-slate-200">
                          NIK: {currentUser.nik}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-[#064e3b] flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" aria-hidden="true"></span>
                        {currentUser.jabatan || 'Personil PM Regional 5'} • {currentUser.plant ? `${currentUser.plant} - ${getUnitName(currentUser.plant, currentUser.unit_name)}` : 'Regional Office'}
                      </p>
                    </div>
                  </div>

                  {/* Profile Meta Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-200">
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-emerald-100 text-[#064e3b] flex items-center justify-center shrink-0">
                        <User size={18} aria-hidden="true" />
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600">Hak Akses Sistem</p>
                        <p className="text-xs font-black text-slate-900">{currentUser?.role?.toUpperCase() || 'USER'} Level</p>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-emerald-100 text-[#064e3b] flex items-center justify-center shrink-0">
                        <FileSpreadsheet size={18} aria-hidden="true" />
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600">Unit / Kebun Induk</p>
                        <p className="text-xs font-black text-slate-900">{currentUser.plant || 'ALL'} ({getUnitName(currentUser.plant, currentUser.unit_name)})</p>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-emerald-100 text-[#064e3b] flex items-center justify-center shrink-0">
                        <CheckCircle size={18} aria-hidden="true" />
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600">Status Akun</p>
                        <p className="text-xs font-black text-[#047857] flex items-center gap-1">
                          <span className="w-1.5 h-1.5 bg-[#047857] rounded-full" aria-hidden="true"></span> Terverifikasi Aktif
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* PASSWORD CHANGE SECTION */}
                <div className="px-8 pb-8 pt-4 bg-slate-50/50 border-t border-slate-100">
                  <div className="flex flex-col lg:flex-row gap-8 items-start">
                    <div className="lg:w-1/3 space-y-2">
                      <div className="inline-flex p-2 rounded-xl bg-emerald-100/60 text-[#064e3b]">
                        <Key size={20} />
                      </div>
                      <h3 className="text-base font-black text-slate-800">Ubah Kata Sandi</h3>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        Pastikan menggunakan kombinasi sandi yang aman. Minimal panjang 8 karakter untuk menjaga keamanan akun Anda.
                      </p>
                    </div>

                    <div className="lg:w-2/3 w-full">
                      <form onSubmit={handleUpdatePassword} className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-sm space-y-4">
                        {passwordError && (
                          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-xs flex items-center gap-2 font-medium">
                            <AlertCircle size={16} className="shrink-0 text-red-500" />
                            <span>{passwordError}</span>
                          </div>
                        )}
                        {passwordSuccess && (
                          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-xs flex items-center gap-2 font-medium">
                            <CheckCircle size={16} className="shrink-0 text-emerald-600" />
                            <span>{passwordSuccess}</span>
                          </div>
                        )}

                        <div>
                          <label htmlFor="currentPassword" className="block text-xs font-bold text-slate-700 mb-1.5">Kata Sandi Saat Ini *</label>
                          <div className="relative">
                            <input 
                              id="currentPassword"
                              type={showCurrentPassword ? 'text' : 'password'} 
                              required
                              value={passwordForm.current}
                              onChange={e => setPasswordForm({...passwordForm, current: e.target.value})}
                              className="w-full bg-slate-50/50 border border-slate-300 rounded-xl pl-4 pr-10 py-2.5 text-slate-800 text-xs focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 transition-all outline-none font-medium"
                              placeholder="Masukkan kata sandi saat ini"
                            />
                            <button
                              type="button"
                              aria-label={showCurrentPassword ? 'Sembunyikan kata sandi saat ini' : 'Tampilkan kata sandi saat ini'}
                              onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                              className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-600 hover:text-slate-900 transition-colors rounded-lg"
                            >
                              {showCurrentPassword ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label htmlFor="newPassword" className="block text-xs font-bold text-slate-700 mb-1.5">Kata Sandi Baru *</label>
                            <div className="relative">
                              <input 
                                id="newPassword"
                                type={showNewPassword ? 'text' : 'password'} 
                                required
                                minLength={8}
                                value={passwordForm.new}
                                onChange={e => setPasswordForm({...passwordForm, new: e.target.value})}
                                className="w-full bg-slate-50/50 border border-slate-300 rounded-xl pl-4 pr-10 py-2.5 text-slate-800 text-xs focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 transition-all outline-none font-medium"
                                placeholder="Minimal 8 karakter"
                              />
                              <button
                                type="button"
                                aria-label={showNewPassword ? 'Sembunyikan kata sandi baru' : 'Tampilkan kata sandi baru'}
                                onClick={() => setShowNewPassword(!showNewPassword)}
                                className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-600 hover:text-slate-900 transition-colors rounded-lg"
                              >
                                {showNewPassword ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                              </button>
                            </div>
                          </div>

                          <div>
                            <label htmlFor="confirmPassword" className="block text-xs font-bold text-slate-700 mb-1.5">Konfirmasi Kata Sandi Baru *</label>
                            <div className="relative">
                              <input 
                                id="confirmPassword"
                                type={showConfirmPassword ? 'text' : 'password'} 
                                required
                                minLength={8}
                                value={passwordForm.confirm}
                                onChange={e => setPasswordForm({...passwordForm, confirm: e.target.value})}
                                className="w-full bg-slate-50/50 border border-slate-300 rounded-xl pl-4 pr-10 py-2.5 text-slate-800 text-xs focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 transition-all outline-none font-medium"
                                placeholder="Ketik ulang sandi baru"
                              />
                              <button
                                type="button"
                                aria-label={showConfirmPassword ? 'Sembunyikan konfirmasi kata sandi' : 'Tampilkan konfirmasi kata sandi'}
                                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-600 hover:text-slate-900 transition-colors rounded-lg"
                              >
                                {showConfirmPassword ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="flex justify-end pt-2">
                          <button 
                            type="submit" 
                            disabled={isUpdatingPassword}
                            className="bg-[#064e3b] hover:bg-[#047857] text-white font-bold text-xs px-6 py-2.5 rounded-xl transition-all shadow-md active:scale-95 disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                          >
                            {isUpdatingPassword ? (
                              <>
                                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                <span>Menyimpan Sandi...</span>
                              </>
                            ) : (
                              <>
                                <Check size={15} />
                                <span>Perbarui Kata Sandi</span>
                              </>
                            )}
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>
                </div>
              </div>

              {/* Only show Manajemen File Dasar to DEV */}
              {currentUser?.role?.toUpperCase() === 'DEV' && (
                <div className="space-y-8 pt-2">
                  

                  {/* Manajemen File Dasar Section */}
                  <div className="bg-white rounded-2xl p-6 sm:p-7 border border-slate-200 shadow-sm space-y-6">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-200 pb-5">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#064e3b]">
                          <FileSpreadsheet size={22} aria-hidden="true" />
                        </div>
                        <div>
                          <h3 className="text-base font-black text-slate-900">Manajemen File Master &amp; Template SAP</h3>
                          <p className="text-xs text-slate-600 mt-0.5">Konfigurasi database file Excel referensi untuk parser dan template ekspor regional.</p>
                        </div>
                      </div>
                      {(masterMap || templateData || hierarchyData) && (
                        <button 
                          type="button"
                          onClick={handleClearData}
                          className="bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 transition-colors px-4 py-2 min-h-[44px] sm:min-h-[38px] rounded-xl flex items-center gap-2 font-bold text-xs shadow-xs"
                        >
                          <Trash2 size={14} aria-hidden="true" />
                          <span>Hapus File Tersimpan</span>
                        </button>
                      )}
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                      {/* Step 1: Master EQ */}
                      <div className={`p-6 rounded-2xl border-2 transition-colors relative overflow-hidden ${masterMap ? 'border-emerald-600/40 bg-emerald-50/40 shadow-xs' : 'border-dashed border-slate-300 bg-slate-50/60 hover:border-emerald-500 hover:bg-white'}`}>
                        <div className="flex items-center justify-between mb-4">
                          <span className="font-mono text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-slate-200 text-slate-800">Langkah 1</span>
                          {masterMap && <span className="text-[10px] font-bold text-[#064e3b] bg-emerald-100 px-2 py-0.5 rounded-md flex items-center gap-1"><CheckCircle size={10} aria-hidden="true" /> Aktif</span>}
                        </div>
                        <label className="flex flex-col items-center justify-center cursor-pointer min-h-[140px] text-center">
                          {masterMap ? (
                            <>
                              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-[#064e3b] flex items-center justify-center mb-2">
                                <CheckCircle size={24} aria-hidden="true" />
                              </div>
                              <span className="font-bold text-slate-900 text-sm">Master EQ Tersimpan</span>
                              <span className="text-xs text-[#064e3b] font-semibold mt-1 bg-white px-2.5 py-1 rounded-lg border border-emerald-200">{masterMap.size} equipment dimuat</span>
                            </>
                          ) : (
                            <>
                              <div className="w-12 h-12 rounded-2xl bg-slate-200 text-slate-700 flex items-center justify-center mb-2">
                                <Upload size={22} aria-hidden="true" />
                              </div>
                              <span className="font-bold text-slate-800 text-xs">Upload Master EQ.xlsx</span>
                              <span className="text-[11px] text-slate-600 mt-1">Klik atau drag file master ke sini</span>
                            </>
                          )}
                          <input type="file" className="hidden" accept=".xlsx, .xls" onClick={(e) => { e.target.value = ''; }} onChange={handleMasterUpload} />
                        </label>
                      </div>

                      {/* Step 2: Hierarchy */}
                      <div className={`p-6 rounded-2xl border-2 transition-colors relative overflow-hidden ${hierarchyData ? 'border-emerald-600/40 bg-emerald-50/40 shadow-xs' : 'border-dashed border-slate-300 bg-slate-50/60 hover:border-emerald-500 hover:bg-white'}`}>
                        <div className="flex items-center justify-between mb-4">
                          <span className="font-mono text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-slate-200 text-slate-800">Langkah 2</span>
                          {hierarchyData && <span className="text-[10px] font-bold text-[#064e3b] bg-emerald-100 px-2 py-0.5 rounded-md flex items-center gap-1"><CheckCircle size={10} aria-hidden="true" /> Aktif</span>}
                        </div>
                        <label className="flex flex-col items-center justify-center cursor-pointer min-h-[140px] text-center">
                          {hierarchyData ? (
                            <>
                              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-[#064e3b] flex items-center justify-center mb-2">
                                <CheckCircle size={24} aria-hidden="true" />
                              </div>
                              <span className="font-bold text-slate-900 text-sm">Referensi Pengelompokan</span>
                              <span className="text-xs text-[#064e3b] font-semibold mt-1 bg-white px-2.5 py-1 rounded-lg border border-emerald-200">{Object.keys(hierarchyData.mapping).length} item dikenali</span>
                            </>
                          ) : (
                            <>
                              <div className="w-12 h-12 rounded-2xl bg-slate-200 text-slate-700 flex items-center justify-center mb-2">
                                <Upload size={22} aria-hidden="true" />
                              </div>
                              <span className="font-bold text-slate-800 text-xs">Upload data mesin pabrik.xlsx</span>
                              <span className="text-[11px] text-slate-600 mt-1">Hierarki kelompok mesin</span>
                            </>
                          )}
                          <input type="file" className="hidden" accept=".xlsx, .xls" onClick={(e) => { e.target.value = ''; }} onChange={handleHierarchyUpload} />
                        </label>
                      </div>

                      {/* Step 3: Template */}
                      <div className={`p-6 rounded-2xl border-2 transition-colors relative overflow-hidden ${templateData ? 'border-emerald-600/40 bg-emerald-50/40 shadow-xs' : 'border-dashed border-slate-300 bg-slate-50/60 hover:border-emerald-500 hover:bg-white'} ${!masterMap ? 'opacity-60 cursor-not-allowed' : ''}`}>
                        <div className="flex items-center justify-between mb-4">
                          <span className="font-mono text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-slate-200 text-slate-800">Langkah 3</span>
                          {templateData && <span className="text-[10px] font-bold text-[#064e3b] bg-emerald-100 px-2 py-0.5 rounded-md flex items-center gap-1"><CheckCircle size={10} aria-hidden="true" /> Siap</span>}
                        </div>
                        <label className={`flex flex-col items-center justify-center min-h-[140px] text-center ${masterMap ? 'cursor-pointer' : 'cursor-not-allowed'}`}>
                          {templateData ? (
                            <>
                              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-[#064e3b] flex items-center justify-center mb-2">
                                <CheckCircle size={24} aria-hidden="true" />
                              </div>
                              <span className="font-bold text-slate-900 text-sm">Template Regional Siap</span>
                              <span className="text-xs text-[#064e3b] font-semibold mt-1 bg-white px-2.5 py-1 rounded-lg border border-emerald-200">{equipments.length} equipment terisi</span>
                            </>
                          ) : (
                            <>
                              <div className="w-12 h-12 rounded-2xl bg-slate-200 text-slate-700 flex items-center justify-center mb-2">
                                <FileSpreadsheet size={22} aria-hidden="true" />
                              </div>
                              <span className="font-bold text-slate-800 text-xs">Upload REGIONAL 5 MP.xlsx</span>
                              <span className="text-[11px] text-slate-600 mt-1">Template output format SAP</span>
                            </>
                          )}
                          <input type="file" className="hidden" accept=".xlsx, .xls" onClick={(e) => { e.target.value = ''; }} onChange={handleTemplateUpload} disabled={!masterMap} />
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* DAFTAR USER (Admin Only) */}
                  <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between px-6 sm:px-7 py-5 border-b border-slate-200 bg-slate-50 gap-4">
                      <div className="flex items-center gap-3.5">
                        <div className="w-11 h-11 rounded-2xl bg-[#064e3b]/10 border border-[#064e3b]/20 flex items-center justify-center text-[#064e3b]">
                          <User size={20} aria-hidden="true" />
                        </div>
                        <div>
                          <h3 className="text-base font-black text-slate-900">Daftar Pengguna Terdaftar</h3>
                          <p className="text-xs text-slate-600 mt-0.5">Total: <strong className="text-slate-900">{allUsers.length}</strong> akun aktif terdaftar di database cloud Supabase</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5">
                        {currentUser?.role?.toUpperCase() !== 'USER' && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingUser(null);
                              setUserForm({ nik: '', name: '', password: '123', role: 'USER', plant: '', jabatan: '', unit_name: '' });
                              setIsUserModalOpen(true);
                            }}
                            className="flex items-center gap-2 text-xs font-bold text-white bg-[#064e3b] hover:bg-[#047857] px-4 py-2 min-h-[44px] sm:min-h-[38px] rounded-xl transition-colors shadow-xs"
                          >
                            <Plus size={14} aria-hidden="true" />
                            <span>Tambah User</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            setLoadingUsers(true);
                            const { data } = await fetchAllUsers();
                            if (data) setAllUsers(data);
                            setLoadingUsers(false);
                          }}
                          className="flex items-center gap-2 text-xs font-bold text-[#064e3b] bg-[#064e3b]/10 hover:bg-[#064e3b]/20 px-3.5 py-2 min-h-[44px] sm:min-h-[38px] rounded-xl transition-colors"
                        >
                          <RefreshCw size={14} className={loadingUsers ? 'animate-spin' : ''} aria-hidden="true" />
                          <span>Muat Ulang</span>
                        </button>
                      </div>
                    </div>

                    {/* Filter & Search Bar */}
                    <div className="p-5 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                      <div className="flex gap-2 items-center w-full sm:w-80">
                        <div className="relative flex-1">
                          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" size={15} aria-hidden="true" />
                          <input 
                            type="text" 
                            aria-label="Cari pengguna berdasarkan nama, NIK, plant, atau jabatan"
                            placeholder="Cari nama, NIK, plant, jabatan..." 
                            value={userSearchQuery} 
                            onChange={e => setUserSearchQuery(e.target.value)}
                            className="w-full min-h-[44px] sm:min-h-[38px] pl-10 pr-9 py-2 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-[#064e3b]/20 focus:border-[#064e3b] bg-white font-medium text-slate-900 placeholder:text-slate-500"
                          />
                          {userSearchQuery && (
                            <button type="button" aria-label="Hapus pencarian user" onClick={() => setUserSearchQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-600 hover:text-slate-900 rounded-lg">
                              <X size={14} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex gap-2 flex-wrap items-center">
                        {['ALL', 'DEV', 'ADMIN', 'USER'].map(r => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setUserRoleFilter(r)}
                            className={`px-3.5 py-1.5 min-h-[40px] sm:min-h-[34px] rounded-xl text-xs font-bold transition-colors ${
                              userRoleFilter === r
                                ? 'bg-[#064e3b] text-white shadow-xs'
                                : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-300'
                            }`}
                          >
                            {r === 'ALL' ? `Semua (${allUsers.length})` : `${r} (${allUsers.filter(u => u.role === r).length})`}
                          </button>
                        ))}
                      </div>
                    </div>

                    {loadingUsers ? (
                      <div className="py-16 text-center text-slate-600 text-sm space-y-3">
                        <div className="w-10 h-10 border-4 border-emerald-200 border-t-[#064e3b] rounded-full animate-spin mx-auto"></div>
                        <p className="font-bold text-xs text-slate-800">Memuat daftar user dari database...</p>
                      </div>
                    ) : allUsers.length === 0 ? (
                      <div className="py-12 text-center text-slate-600 text-sm space-y-2">
                        <User size={40} className="mx-auto text-slate-500" aria-hidden="true" />
                        <p className="font-semibold text-slate-800">Belum ada data user termuat</p>
                        <p className="text-xs text-slate-600">Klik tombol <strong>Muat Ulang</strong> di atas untuk memuat daftar akun.</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
                        <table className="w-full text-sm">
                          <thead className="sticky top-0 bg-slate-100 z-10">
                            <tr className="border-b border-slate-200">
                              <th className="text-left px-6 py-3.5 text-[11px] font-black text-slate-700 uppercase tracking-wider">#</th>
                              <th className="text-left px-6 py-3.5 text-[11px] font-black text-slate-700 uppercase tracking-wider">Nama Pengguna</th>
                              <th className="text-left px-6 py-3.5 text-[11px] font-black text-slate-700 uppercase tracking-wider">NIK / User ID</th>
                              <th className="text-left px-6 py-3.5 text-[11px] font-black text-slate-700 uppercase tracking-wider">Unit / Kebun</th>
                              <th className="text-left px-6 py-3.5 text-[11px] font-black text-slate-700 uppercase tracking-wider">Jabatan</th>
                              <th className="text-left px-6 py-3.5 text-[11px] font-black text-slate-700 uppercase tracking-wider">Role</th>
                              {currentUser?.role?.toUpperCase() !== 'USER' && (
                                <th className="text-right px-6 py-3.5 text-[11px] font-black text-slate-700 uppercase tracking-wider">Aksi</th>
                              )}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {allUsers
                              .filter(u => {
                                if (userRoleFilter !== 'ALL' && u.role !== userRoleFilter) return false;
                                if (!userSearchQuery.trim()) return true;
                                const q = userSearchQuery.toLowerCase();
                                return (
                                  (u.name || '').toLowerCase().includes(q) ||
                                  (u.nik || '').toLowerCase().includes(q) ||
                                  (u.plant || '').toLowerCase().includes(q) ||
                                  (u.jabatan || '').toLowerCase().includes(q) ||
                                  (u.unit_name || '').toLowerCase().includes(q)
                                );
                              })
                              .map((u, idx) => (
                              <tr key={u.nik} className="hover:bg-emerald-50/40 transition-colors">
                                <td className="px-6 py-3.5 text-slate-600 text-xs font-mono">{idx + 1}</td>
                                <td className="px-6 py-3.5">
                                  <div className="flex items-center gap-3">
                                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-white text-xs font-black flex-shrink-0 ${u.role === 'DEV' ? 'bg-[#064e3b]' : u.role === 'ADMIN' ? 'bg-slate-800' : 'bg-[#0f766e]'}`}>
                                      {(u.name || u.nik).charAt(0).toUpperCase()}
                                    </div>
                                    <span className="font-bold text-slate-900 text-xs">{u.name || '-'}</span>
                                  </div>
                                </td>
                                <td className="px-6 py-3.5">
                                  <code className="bg-slate-100 text-slate-800 text-xs font-bold font-mono px-2.5 py-1 rounded-lg border border-slate-200">{u.nik}</code>
                                </td>
                                <td className="px-6 py-3.5 text-xs text-slate-700 font-semibold">
                                  {u.plant ? `${u.plant} - ${getUnitName(u.plant, u.unit_name)}` : '-'}
                                </td>
                                <td className="px-6 py-3.5 text-xs text-slate-600 font-medium">
                                  {u.jabatan || '-'}
                                </td>
                                <td className="px-6 py-3.5">
                                  <span className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-bold px-2.5 py-1 rounded-md uppercase tracking-wider ${
                                    u.role === 'DEV' ? 'bg-emerald-50 text-[#064e3b] border border-emerald-200' :
                                    u.role === 'ADMIN' ? 'bg-slate-100 text-slate-800 border border-slate-300' : 
                                    'bg-amber-50 text-amber-800 border border-amber-200'
                                  }`}>
                                    {u.role}
                                  </span>
                                </td>
                                {currentUser?.role?.toUpperCase() !== 'USER' && (
                                  <td className="px-6 py-3.5 text-right">
                                    <div className="flex items-center justify-end gap-1.5">
                                      <button 
                                        type="button"
                                        aria-label={`Edit pengguna ${u.name || u.nik}`}
                                        onClick={() => {
                                          setEditingUser(u);
                                          setUserForm({
                                            nik: u.nik, name: u.name, password: '123', 
                                            role: u.role, plant: u.plant || '', 
                                            jabatan: u.jabatan || '', unit_name: u.unit_name || ''
                                          });
                                          setIsUserModalOpen(true);
                                        }}
                                        className="p-2 min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-600 hover:text-[#064e3b] hover:bg-emerald-50 rounded-lg transition-colors"
                                        title="Edit User"
                                      >
                                        <Edit3 size={15} aria-hidden="true" />
                                      </button>
                                      <button 
                                        type="button"
                                        aria-label={`Hapus pengguna ${u.name || u.nik}`}
                                        onClick={() => handleDeleteUser(u.nik)}
                                        className="p-2 min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                                        title="Hapus User"
                                      >
                                        <Trash2 size={15} aria-hidden="true" />
                                      </button>
                                    </div>
                                  </td>
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                  
                  {/* User Modal */}
                  {isUserModalOpen && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="user-modal-title">
                      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200" onClick={() => !isSavingUser && setIsUserModalOpen(false)}></div>
                      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden relative z-10 animate-in zoom-in-95 duration-200 border border-slate-200">
                        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-200 bg-slate-50">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-[#064e3b]/10 text-[#064e3b] flex items-center justify-center font-bold">
                              <User size={18} aria-hidden="true" />
                            </div>
                            <div>
                              <h3 id="user-modal-title" className="text-base font-black text-slate-900">{editingUser ? 'Edit Akun Pengguna' : 'Tambah Pengguna Baru'}</h3>
                              <p className="text-[11px] text-slate-600">Pastikan NIK SAP dan Kode Plant terdaftar sesuai standar.</p>
                            </div>
                          </div>
                          <button type="button" aria-label="Tutup dialog pengguna" onClick={() => setIsUserModalOpen(false)} className="text-slate-600 hover:text-slate-900 p-2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-slate-200 transition-colors">
                            <X size={18} aria-hidden="true" />
                          </button>
                        </div>
                        <form onSubmit={handleSaveUser} className="p-7 space-y-4">
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <label className="block text-xs font-bold text-slate-700 mb-1.5">NIK SAP *</label>
                              <input required type="text" value={userForm.nik} onChange={e => setUserForm({...userForm, nik: e.target.value})} disabled={!!editingUser} className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 disabled:bg-slate-100 outline-none" placeholder="1300xxxx" />
                            </div>
                            <div>
                              <label className="block text-xs font-bold text-slate-700 mb-1.5">Nama Lengkap *</label>
                              <input required type="text" value={userForm.name} onChange={e => setUserForm({...userForm, name: e.target.value})} className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-bold focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none" placeholder="Nama..." />
                            </div>
                          </div>
                          
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <label className="block text-xs font-bold text-slate-700 mb-1.5">Role *</label>
                              <select value={userForm.role} onChange={e => setUserForm({...userForm, role: e.target.value})} className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-bold focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 bg-white outline-none">
                                <option value="USER">USER</option>
                                <option value="ADMIN">ADMIN</option>
                                {currentUser?.role?.toUpperCase() === 'DEV' && <option value="DEV">DEV</option>}
                              </select>
                            </div>
                            <div>
                              <label className="block text-xs font-bold text-slate-700 mb-1.5">Password</label>
                              <input type="text" value={userForm.password} onChange={e => setUserForm({...userForm, password: e.target.value})} className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-mono focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none" placeholder="Default: 123" />
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <label className="block text-xs font-bold text-slate-700 mb-1.5">Kode Unit / Plant</label>
                              <input type="text" value={userForm.plant} onChange={e => setUserForm({...userForm, plant: e.target.value})} className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none" placeholder="5Fxx" />
                            </div>
                            <div>
                              <label className="block text-xs font-bold text-slate-700 mb-1.5">Nama Unit Kebun</label>
                              <input type="text" value={userForm.unit_name} onChange={e => setUserForm({...userForm, unit_name: e.target.value})} className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-bold focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none" placeholder="PABRIK..." />
                            </div>
                          </div>
                          
                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1.5">Jabatan</label>
                            <input type="text" value={userForm.jabatan} onChange={e => setUserForm({...userForm, jabatan: e.target.value})} className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none" placeholder="Asisten Teknik..." />
                          </div>

                          <div className="flex justify-end gap-3 pt-5 border-t border-slate-100">
                            <button type="button" onClick={() => setIsUserModalOpen(false)} className="px-5 py-2.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all cursor-pointer">Batal</button>
                            <button type="submit" disabled={isSavingUser} className="px-5 py-2.5 text-xs font-bold text-white bg-[#064e3b] hover:bg-[#047857] disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-all shadow-md active:scale-95 flex items-center gap-2 cursor-pointer">
                              {isSavingUser ? (
                                <>
                                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                  <span>Menyimpan...</span>
                                </>
                              ) : (
                                <>
                                  <Check size={14} />
                                  <span>Simpan Data User</span>
                                </>
                              )}
                            </button>
                          </div>
                        </form>
                      </div>
                    </div>
                  )}

                  {/* ===== KNOWLEDGE BASE & FAQ ENGINE (DEV ONLY) ===== */}
                  <KnowledgeBaseManager currentUser={currentUser} />
                </div>
              )}
            </div>
          )}

          {/* TAB: MASTER DATA */}
          {activeTab === 'master' && (
            <div className="bg-white p-2 rounded-xl shadow border border-slate-200 min-h-full">
              <MasterDataView masterMap={masterMap} equipments={equipments} currentUser={currentUser} />
            </div>
          )}

          {/* TAB: TABEL & EKSPOR SAP */}
          {activeTab === 'table' && (
            <>
              {!templateData ? (
                <div className="text-center py-24 bg-white rounded-xl shadow-sm border border-slate-200 mt-4">
                  <LayoutDashboard size={64} className="mx-auto text-slate-300 mb-4" />
                  <h2 className="text-2xl font-bold text-slate-700">Data Belum Siap</h2>
                  <p className="text-slate-500 mt-2 max-w-md mx-auto">
                    {isAdmin 
                      ? "Silakan unggah Master Data dan Template di menu Pengaturan terlebih dahulu agar form input muncul." 
                      : "Silakan hubungi tim Regional untuk mengatur Master Data & Template pada perangkat ini."}
                  </p>
                </div>
              ) : (
                <div className="space-y-8">
                  {/* Summary Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {/* Card 1: Total Equipment */}
                    <div className="bg-[#064e3b] text-white p-6 rounded-2xl shadow-xs relative overflow-hidden flex flex-col justify-between h-32">
                      <div className="relative z-10">
                        <p className="text-emerald-100 text-sm font-medium mb-1">Total Equipment Tersedia</p>
                        <h3 className="text-4xl font-bold">{totalEquipmentCount}</h3>
                      </div>
                      <Database className="absolute -right-4 -bottom-4 text-white opacity-15 w-32 h-32" aria-hidden="true" />
                    </div>
                    
                    {/* Card 2: Sudah Diisi */}
                    <div className="bg-[#0f766e] text-white p-6 rounded-2xl shadow-xs relative overflow-hidden flex flex-col justify-between h-32">
                      <div className="relative z-10">
                        <p className="text-teal-100 text-sm font-medium mb-1">Sudah Diisi (Selesai)</p>
                        <h3 className="text-4xl font-bold">{filledEquipmentCount}</h3>
                      </div>
                      <CheckCircle className="absolute -right-4 -bottom-4 text-white opacity-15 w-32 h-32" aria-hidden="true" />
                    </div>
                    
                    {/* Card 3: Belum Diisi */}
                    <div className="bg-slate-800 text-white p-6 rounded-2xl shadow-xs relative overflow-hidden flex flex-col justify-between h-32">
                      <div className="relative z-10">
                        <p className="text-slate-200 text-sm font-medium mb-1">Belum Diisi (Pending)</p>
                        <h3 className="text-4xl font-bold">{pendingEquipmentCount}</h3>
                      </div>
                      <AlertCircle className="absolute -right-4 -bottom-4 text-white opacity-15 w-32 h-32" aria-hidden="true" />
                    </div>
                  </div>

                  <section className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                    <h3 className="text-lg font-bold text-slate-800 mb-4 border-b border-slate-100 pb-2">Informasi Dokumen Harian</h3>
                    <div className="grid md:grid-cols-4 gap-6">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1 flex items-center gap-2"><Calendar size={16} className="text-slate-600" aria-hidden="true" /> Measurement Date</label>
                        <input 
                          type="date" 
                          value={docDetails.date} 
                          onChange={(e) => handleDocDetailsChange('date', e.target.value)}
                          className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#064e3b]/30 focus:border-[#064e3b] bg-slate-50 text-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1 flex items-center gap-2"><Clock size={16} className="text-slate-600" aria-hidden="true" /> Measurement Time</label>
                        <input 
                          type="time" 
                          value={docDetails.time} 
                          onChange={(e) => handleDocDetailsChange('time', e.target.value)}
                          className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#064e3b]/30 focus:border-[#064e3b] bg-slate-50 text-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1 flex items-center gap-2"><User size={16} className="text-slate-600" aria-hidden="true" /> Read By</label>
                        <input 
                          type="text" 
                          maxLength={12}
                          value={docDetails.readBy} 
                          onChange={(e) => handleDocDetailsChange('readBy', e.target.value)}
                          placeholder="Maks. 12 huruf"
                          className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#064e3b]/30 focus:border-[#064e3b] bg-slate-50 text-slate-800 placeholder:text-slate-500"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1 flex items-center gap-2"><FileText size={16} className="text-slate-600" aria-hidden="true" /> Short Text</label>
                        <input 
                          type="text" 
                          maxLength={30}
                          value={docDetails.shortText} 
                          onChange={(e) => handleDocDetailsChange('shortText', e.target.value)}
                          placeholder="Keterangan singkat..."
                          className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#064e3b]/30 focus:border-[#064e3b] bg-slate-50 text-slate-800 placeholder:text-slate-500"
                        />
                      </div>
                    </div>
                  </section>

                  <section className="space-y-6">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                      <h3 className="text-lg font-bold text-slate-800">Daftar Equipment</h3>
                      <div className="flex items-center gap-2">
                        <button
                          id="copy-all-equipment-btn"
                          onClick={() => {
                            // Build tab-separated table: No | Plant | Equipment | Deskripsi | Measuring Point | Counter Reading
                            const header = ['No', 'Plant', 'No. Equipment', 'Deskripsi', 'Measuring Point', 'HM (Counter Reading)'].join('\t');
                            const rows = equipments.map((eq, idx) =>
                              [idx + 1, eq.plant || '', eq.eqNum || '', eq.description || eq.induk || '', eq.measuringPoint || '', eq.reading || ''].join('\t')
                            );
                            const text = [header, ...rows].join('\n');
                            navigator.clipboard.writeText(text).then(() => {
                              const btn = document.getElementById('copy-all-equipment-btn');
                              if (btn) {
                                btn.setAttribute('data-copied', 'true');
                                setTimeout(() => btn.removeAttribute('data-copied'), 2000);
                              }
                            }).catch(() => alert('Gagal menyalin ke clipboard'));
                          }}
                          className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-slate-700 rounded-lg text-sm font-medium transition-colors border border-slate-200 hover:border-emerald-200"
                        >
                          {typeof document !== 'undefined' && document.getElementById('copy-all-equipment-btn')?.getAttribute('data-copied') ? (
                            <><ClipboardCheck size={15} className="text-green-600" /> Tersalin!</>
                          ) : (
                            <><Copy size={15} /> Salin Semua Baris ({equipments.length})</>
                          )}
                        </button>
                        <div className="relative w-72">
                          <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
                          <input 
                            type="text" 
                            placeholder="Cari alat, nomor, titik ukur..." 
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-[#4a89f3] focus:outline-none text-sm bg-white shadow-sm"
                          />
                        </div>
                      </div>
                    </div>
                    
                    {Object.keys(groupedEquipments).length === 0 ? (
                      <div className="text-center py-16 text-slate-500 bg-white rounded-xl border border-slate-200 border-dashed">
                        <Search size={48} className="mx-auto text-slate-300 mb-4" />
                        <p>Tidak ada alat yang cocok dengan "{searchQuery}"</p>
                      </div>
                    ) : (
                      Object.entries(groupedEquipments).sort(([a], [b]) => a.localeCompare(b)).map(([plant, eqs]) => (
                        <div key={plant} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden mb-6">
                          <PlantGroup 
                            plant={plant} 
                            equipments={eqs} 
                            onReadingChange={handleReadingChange}
                            hierarchyData={hierarchyData}
                            searchQuery={searchQuery}
                          />
                        </div>
                      ))
                    )}
                  </section>
                </div>
              )}
            </>
          )}

          {activeTab === 'inbox' && currentUser?.role?.toUpperCase() === 'DEV' && (
            <AdminInbox currentUser={currentUser} />
          )}

          {/* AI Assistant Help (Only for role DEV) */}
          {currentUser?.role?.toUpperCase() === 'DEV' && <AfraChatbot currentUser={currentUser} />}

        </main>
      </div>
    </div>
  );
}

const COST_CENTER_DESC = {
  "5F01STAS01": "Jembatan Timbang",
  "5F01STAS02": "Loading Ramp",
  "5F01STAS03": "Sterilizer",
  "5F01STAS04": "Rail Track",
  "5F01STAS05": "Thresser & Hoisting",
  "5F01STAS06": "Pressan",
  "5F01STAS07": "Klarifikasi",
  "5F01STAS08": "Pengolahan Inti Sawi",
  "5F01STAS09": "Boiler",
  "5F01STAS10": "Pengolahan Air",
  "5F01STAS11": "Kamar Mesin",
  "5F01STAS12": "Tangki Timbun dan Ke",
  "5F01STAS13": "Limbah",
  "5F01STAS14": "Empty Bunch Hopper",
  "5F01STAS19": "Laboratorium",
  "5F04STAS01": "Jembatan Timbang",
  "5F04STAS02": "Loading Ramp",
  "5F04STAS03": "Sterilizer",
  "5F04STAS04": "Rail Track",
  "5F04STAS05": "Thresser & Hoisting",
  "5F04STAS06": "Pressan",
  "5F04STAS07": "Klarifikasi",
  "5F04STAS08": "Pengolahan Inti Sawi",
  "5F04STAS09": "Boiler",
  "5F04STAS10": "Pengolahan Air",
  "5F04STAS11": "Kamar Mesin",
  "5F04STAS12": "Tangki Timbun dan Ke",
  "5F04STAS13": "Limbah",
  "5F04STAS14": "Empty Bunch Hopper",
  "5F04STAS19": "Laboratorium",
  "5F07STAS01": "Jembatan Timbang",
  "5F07STAS02": "Loading Ramp",
  "5F07STAS03": "Sterilizer",
  "5F07STAS04": "Rail Track",
  "5F07STAS05": "Thresser & Hoisting",
  "5F07STAS06": "Pressan",
  "5F07STAS07": "Klarifikasi",
  "5F07STAS08": "Pengolahan Inti Sawi",
  "5F07STAS09": "Boiler",
  "5F07STAS10": "Pengolahan Air",
  "5F07STAS11": "Kamar Mesin",
  "5F07STAS12": "Tangki Timbun dan Ke",
  "5F07STAS13": "Limbah",
  "5F07STAS14": "Empty Bunch Hopper",
  "5F07STAS19": "Laboratorium",
  "5F08STAS01": "Jembatan Timbang",
  "5F08STAS02": "Loading Ramp",
  "5F08STAS03": "Sterilizer",
  "5F08STAS04": "Rail Track",
  "5F08STAS05": "Thresser & Hoisting",
  "5F08STAS06": "Pressan",
  "5F08STAS07": "Klarifikasi",
  "5F08STAS08": "Pengolahan Inti Sawi",
  "5F08STAS09": "Boiler",
  "5F08STAS10": "Pengolahan Air",
  "5F08STAS11": "Kamar Mesin",
  "5F08STAS12": "Tangki Timbun dan Ke",
  "5F08STAS13": "Limbah",
  "5F08STAS14": "Empty Bunch Hopper",
  "5F08STAS19": "Laboratorium",
  "5F09STAS01": "Jembatan Timbang",
  "5F09STAS02": "Loading Ramp",
  "5F09STAS03": "Sterilizer",
  "5F09STAS05": "Thresser & Hoisting",
  "5F09STAS06": "Pressan",
  "5F09STAS07": "Klarifikasi",
  "5F09STAS08": "Pengolahan Inti Sawi",
  "5F09STAS09": "Boiler",
  "5F09STAS10": "Pengolahan Air",
  "5F09STAS11": "Kamar Mesin",
  "5F09STAS12": "Tangki Timbun dan Ke",
  "5F09STAS13": "Limbah",
  "5F09STAS14": "Empty Bunch Hopper",
  "5F09STAS19": "Laboratorium",
  "5F14STAS01": "Jembatan Timbang",
  "5F14STAS02": "Loading Ramp",
  "5F14STAS03": "Sterilizer",
  "5F14STAS05": "Thresser & Hoisting",
  "5F14STAS06": "Pressan",
  "5F14STAS07": "Klarifikasi",
  "5F14STAS08": "Pengolahan Inti Sawi",
  "5F14STAS09": "Boiler",
  "5F14STAS10": "Pengolahan Air",
  "5F14STAS11": "Kamar Mesin",
  "5F14STAS12": "Tangki Timbun dan Ke",
  "5F14STAS13": "Limbah",
  "5F14STAS14": "Empty Bunch Hopper",
  "5F14STAS19": "Laboratorium",
  "5F15STAS01": "Jembatan Timbang",
  "5F15STAS02": "Loading Ramp",
  "5F15STAS03": "Sterilizer",
  "5F15STAS05": "Thresser & Hoisting",
  "5F15STAS06": "Pressan",
  "5F15STAS07": "Klarifikasi",
  "5F15STAS08": "Pengolahan Inti Sawi",
  "5F15STAS09": "Boiler",
  "5F15STAS10": "Pengolahan Air",
  "5F15STAS11": "Kamar Mesin",
  "5F15STAS12": "Tangki Timbun dan Ke",
  "5F15STAS13": "Limbah",
  "5F15STAS14": "Empty Bunch Hopper",
  "5F15STAS19": "Laboratorium",
  "5F20STKC01": "Penerimaan Bahan Baku PPKR",
  "5F20STKC02": "Prebreaker PPKR",
  "5F20STKC03": "Crepper PPKR",
  "5F20STKC04": "Dryer PPKR",
  "5F20STKC05": "Lump Crusher / Hammer Mill PPKR",
  "5F20STKC06": "Bak Sirkulasi PPKR",
  "5F20STKC07": "Blanket PPKR",
  "5F20STKC08": "Macerator PPKR",
  "5F20STKC09": "Trolley / Box Dryer PPKR",
  "5F20STKC10": "Cutter / Schredder PPKR",
  "5F20STKC11": "Thermal Oil Heater PPKR",
  "5F20STKC12": "Sortasi Bahan Jadi PPKR",
  "5F20STKC13": "Limbah PPKR",
  "5F20STKC19": "Laboraturium PKR",
  "5F22STAS01": "Jembatan Timbang",
  "5F22STAS02": "Loading Ramp",
  "5F22STAS03": "Sterilizer",
  "5F22STAS04": "Rail Track",
  "5F22STAS05": "Thresser & Hoisting",
  "5F22STAS06": "Pressan",
  "5F22STAS07": "Klarifikasi",
  "5F22STAS08": "Pengolahan Inti Sawi",
  "5F22STAS09": "Boiler",
  "5F22STAS10": "Pengolahan Air",
  "5F22STAS11": "Kamar Mesin",
  "5F22STAS12": "Tangki Timbun dan Ke",
  "5F22STAS13": "Limbah",
  "5F22STAS14": "Empty Bunch Hopper",
  "5F22STAS19": "Laboratorium"
};

function MasterDataView({ masterMap, equipments = [], currentUser }) {
  const isAdmin = currentUser && (
    currentUser.role === 'Admin' ||
    currentUser.role?.toUpperCase() === 'ADMIN' ||
    currentUser.role?.toUpperCase() === 'DEV' ||
    ['1', '2', '3'].includes(String(currentUser.role_id))
  );
  const [plantFilter, setPlantFilter] = useState('');
  const [vhcFilter, setVhcFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const itemsPerPage = 100;

  const effectiveMap = useMemo(() => {
    const m = new Map();

    // 1. Populate from equipments (from master_equipment DB table)
    if (Array.isArray(equipments) && equipments.length > 0) {
      equipments.forEach(e => {
        const key = e.eqNum || e.eq_num;
        if (key) {
          m.set(key, {
            plant: e.plant || '',
            description: e.description || key,
            functionalLoc: e.functionalLoc || e.functional_loc || '',
            flDescription: e.flDescription || e.fl_description || '',
            costCenter: e.costCenter || e.cost_center || ''
          });
        }
      });
    }

    // 2. Augment / merge with masterMap so all equipment from both sources are present
    if (masterMap instanceof Map && masterMap.size > 0) {
      masterMap.forEach((info, key) => {
        if (!info) return;
        const plant = typeof info === 'string' ? info : (info.plant || '');
        const desc = typeof info === 'string' ? key : (info.description || key);
        const functionalLoc = typeof info === 'string' ? '' : (info.functionalLoc || '');
        const flDescription = typeof info === 'string' ? '' : (info.flDescription || '');
        const costCenter = typeof info === 'string' ? '' : (info.costCenter || '');
        if (m.has(key)) {
          const existing = m.get(key);
          if (!existing.plant && plant) existing.plant = plant;
          if ((!existing.description || existing.description === key) && desc) existing.description = desc;
          if (!existing.functionalLoc && functionalLoc) existing.functionalLoc = functionalLoc;
          if (!existing.flDescription && flDescription) existing.flDescription = flDescription;
          if (!existing.costCenter && costCenter) existing.costCenter = costCenter;
        } else {
          m.set(key, { plant, description: desc, functionalLoc, flDescription, costCenter });
        }
      });
    } else if (masterMap && typeof masterMap === 'object' && !Array.isArray(masterMap)) {
      Object.entries(masterMap).forEach(([key, info]) => {
        if (!m.has(key)) {
          m.set(key, {
            plant: info?.plant || '',
            description: info?.description || key,
            functionalLoc: info?.functionalLoc || '',
            flDescription: info?.flDescription || '',
            costCenter: info?.costCenter || ''
          });
        }
      });
    }

    return m.size > 0 ? m : null;
  }, [masterMap, equipments]);

  const dataList = useMemo(() => {
    if (!effectiveMap) return [];
    const list = [];
    effectiveMap.forEach((info, eqNum) => {
      if (!info) return;
      const plant = typeof info === 'string' ? info : (info.plant || '');
      const desc = typeof info === 'string' ? 'Deskripsi tidak tersedia (Silakan Hapus Data & Re-upload Master EQ)' : (info.description || '');
      const functionalLoc = typeof info === 'string' ? '' : info.functionalLoc || '';
      const flDescription = typeof info === 'string' ? '' : info.flDescription || '';
      const costCenter = typeof info === 'string' ? '' : info.costCenter || '';
      const ccDescription = costCenter ? (COST_CENTER_DESC[costCenter] || '-') : '-';
      const searchStr = `${eqNum} ${desc} ${functionalLoc} ${flDescription} ${costCenter} ${ccDescription}`.toLowerCase();
      list.push({ eqNum, plant, description: desc, functionalLoc, flDescription, costCenter, ccDescription, searchStr });
    });
    return list;
  }, [effectiveMap]);

  const uniquePlants = useMemo(() => {
    const plants = new Set();
    dataList.forEach(item => {
      if (item.plant) plants.add(item.plant);
    });
    // Ensure all 30 registered plants (Pabrik, Kebun, Distrik) are available in the dropdown
    Object.keys(PLANT_INFO).forEach(p => plants.add(p));
    return Array.from(plants).sort();
  }, [dataList]);

  const filteredData = useMemo(() => {
    let result = dataList;
    const effectivePlant = (!isAdmin && currentUser?.plant && currentUser.plant !== 'ALL' && currentUser.plant !== '5R00')
      ? currentUser.plant
      : plantFilter;
    if (effectivePlant) {
      result = result.filter(item => item.plant === effectivePlant);
    }
    if (vhcFilter) {
      result = result.filter(item => item.eqNum && String(item.eqNum).startsWith(vhcFilter));
    }
    if (searchQuery) {
      const words = searchQuery.toLowerCase().split(' ').filter(w => w);
      result = result.filter(item => {
        return words.every(word => item.searchStr.includes(word));
      });
    }
    return result;
  }, [dataList, plantFilter, vhcFilter, searchQuery, isAdmin, currentUser]);

  // Reset page when filter changes
  useEffect(() => {
    setPage(1);
  }, [plantFilter, vhcFilter, searchQuery]);

  // Set default plantFilter for Unit role
  useEffect(() => {
    if (currentUser && !isAdmin && currentUser.plant && currentUser.plant !== 'ALL' && currentUser.plant !== '5R00') {
      setPlantFilter(currentUser.plant);
    }
  }, [currentUser, isAdmin]);

  const totalPages = Math.ceil(filteredData.length / itemsPerPage);
  const currentData = filteredData.slice((page - 1) * itemsPerPage, page * itemsPerPage);

  if (!effectiveMap || dataList.length === 0) {
    return (
      <div className="text-center py-24 bg-white rounded-xl shadow-sm border border-slate-200 mt-8 flex flex-col items-center justify-center">
        <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mb-5 border border-slate-100 shadow-sm">
          <FileSpreadsheet size={32} className="text-slate-400" />
        </div>
        <h2 className="text-xl font-bold text-slate-800">Master EQ Belum Diunggah</h2>
        <p className="text-slate-500 mt-2 max-w-md">Silakan unggah Master EQ di menu Input Harian terlebih dahulu agar data dapat ditampilkan.</p>
      </div>
    );
  }

  const handleExport = () => {
    const ws = XLSX.utils.json_to_sheet(filteredData.map((item, idx) => ({
      "No": idx + 1,
      "Equipment": item.eqNum,
      "Description": item.description,
      "Functional Loc": item.functionalLoc,
      "FLoc Description": item.flDescription,
      "Cost Center": item.costCenter,
      "CC Description": item.ccDescription,
      "Plant": item.plant
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "MasterData");
    XLSX.writeFile(wb, `Master_Data_Equipment_${format(new Date(), 'dd-MM-yyyy')}.xlsx`);
  };

  const handleCopyEqNums = () => {
    const eqNums = filteredData.map(item => item.eqNum).join('\n');
    navigator.clipboard.writeText(eqNums).then(() => {
      alert(`Berhasil menyalin ${filteredData.length} nomor equipment ke clipboard!`);
    }).catch(err => {
      alert('Gagal menyalin: ' + err);
    });
  };

  return (
    <div className="bg-white sm:rounded-xl shadow-sm border-y sm:border border-slate-200 overflow-hidden -mx-3 sm:mx-0">
      <div className="p-4 sm:p-6 border-b border-slate-200 bg-slate-50">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
          <h2 className="text-xl font-bold text-slate-800">Pencarian Master Data</h2>
          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <button 
              onClick={() => {
                const url = `${window.location.origin}/?tab=master`;
                navigator.clipboard.writeText(url);
                alert('Link khusus Master Data berhasil disalin!\nAnda bisa membagikan link ini: ' + url);
              }}
              className="bg-blue-50 border border-blue-200 hover:bg-blue-100 text-blue-700 px-4 py-2 rounded-lg font-medium flex items-center gap-2 text-sm transition-all shadow-sm flex-1 justify-center md:flex-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1"
            >
              <Share2 size={16} /> Bagikan Link
            </button>
            <button 
              onClick={handleExport}
              className="bg-white border border-slate-300 hover:bg-slate-50 hover:text-slate-800 text-slate-700 px-4 py-2 rounded-lg font-medium flex items-center gap-2 text-sm transition-all shadow-sm flex-1 justify-center md:flex-none focus:outline-none focus:ring-2 focus:ring-slate-200 focus:ring-offset-1"
            >
              <Download size={16} /> Ekspor Excel
            </button>
            <button 
              onClick={handleCopyEqNums}
              title="Salin semua nomor equipment yang tampil"
              className="bg-slate-800 border border-slate-700 hover:bg-slate-900 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2 text-sm transition-all shadow-sm flex-1 justify-center md:flex-none focus:outline-none focus:ring-2 focus:ring-slate-800 focus:ring-offset-1"
            >
              <Copy size={16} /> Copy No. EQ
            </button>
          </div>
        </div>
        <div className="grid md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="master-plant-filter" className="block text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-2"><Filter size={16} className="text-slate-600" aria-hidden="true" /> Filter Plant</label>
            <select 
              id="master-plant-filter"
              value={!isAdmin && currentUser?.plant ? currentUser.plant : plantFilter} 
              onChange={(e) => setPlantFilter(e.target.value)}
              disabled={!isAdmin}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#064e3b]/30 focus:border-[#064e3b] disabled:bg-slate-100 disabled:text-slate-600 disabled:border-slate-200 disabled:cursor-not-allowed transition-shadow hover:border-slate-400"
            >
              {isAdmin && <option value="">Semua Plant</option>}
              {uniquePlants.filter(p => isAdmin || p === currentUser?.plant).map(p => (
                <option key={p} value={p}>
                  {p} {PLANT_INFO[p] ? PLANT_INFO[p].desc : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="master-vhc-filter" className="block text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-2"><Filter size={16} className="text-slate-600" aria-hidden="true" /> Jenis Equipment</label>
            <select 
              id="master-vhc-filter"
              value={vhcFilter} 
              onChange={(e) => setVhcFilter(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#064e3b]/30 focus:border-[#064e3b] transition-shadow hover:border-slate-400"
            >
              <option value="">Semua Jenis</option>
              <option value="1">Pabrik (1)</option>
              <option value="2">Kendaraan (2)</option>
            </select>
          </div>
          <div>
            <label htmlFor="master-search-input" className="block text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-2"><Search size={16} className="text-slate-600" aria-hidden="true" /> Cari Bebas</label>
            <input 
              id="master-search-input"
              type="text" 
              placeholder="Cari (misal: STERILIZER NO 1 atau FLoc/CC)" 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#064e3b]/30 focus:border-[#064e3b] transition-shadow hover:border-slate-400 placeholder:text-slate-500"
            />
          </div>
        </div>
      </div>
      
      <div className="overflow-auto max-h-[calc(100vh-270px)] w-full relative">
        <table className="w-full text-left text-sm text-slate-600 border-collapse">
          <thead className="bg-slate-100 text-slate-800 uppercase text-[10px] sm:text-xs font-bold border-b-2 border-slate-300 sticky top-0 z-30 shadow-xs">
            <tr>
              <th className="px-3 sm:px-6 py-3 sm:py-4 w-12 sm:w-16 whitespace-nowrap sticky top-0 bg-slate-100 text-slate-800 z-30 border-b-2 border-slate-300">No</th>
              <th className="px-3 sm:px-6 py-3 sm:py-4 whitespace-nowrap sticky top-0 bg-slate-100 text-slate-800 z-30 border-b-2 border-slate-300">Equipment</th>
              <th className="px-3 sm:px-6 py-3 sm:py-4 min-w-[200px] sticky top-0 bg-slate-100 text-slate-800 z-30 border-b-2 border-slate-300">Deskripsi</th>
              <th className="px-3 sm:px-6 py-3 sm:py-4 whitespace-nowrap sticky top-0 bg-slate-100 text-slate-800 z-30 border-b-2 border-slate-300">Functional Loc.</th>
              <th className="px-3 sm:px-6 py-3 sm:py-4 min-w-[200px] sticky top-0 bg-slate-100 text-slate-800 z-30 border-b-2 border-slate-300">FLoc Description</th>
              <th className="px-3 sm:px-6 py-3 sm:py-4 whitespace-nowrap sticky top-0 bg-slate-100 text-slate-800 z-30 border-b-2 border-slate-300">Cost Center</th>
              <th className="px-3 sm:px-6 py-3 sm:py-4 min-w-[150px] sticky top-0 bg-slate-100 text-slate-800 z-30 border-b-2 border-slate-300">CC Description</th>
              <th className="px-3 sm:px-6 py-3 sm:py-4 whitespace-nowrap sticky top-0 bg-slate-100 text-slate-800 z-30 border-b-2 border-slate-300">UNIT</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
            {currentData.length > 0 ? currentData.map((item, idx) => (
              <tr key={`${item.eqNum}-${idx}`} className="hover:bg-slate-50/80 transition-colors bg-white group">
                <td className="px-3 sm:px-6 py-2.5 sm:py-3.5 text-slate-400 whitespace-nowrap">{(page - 1) * itemsPerPage + idx + 1}</td>
                <td className="px-3 sm:px-6 py-2.5 sm:py-3.5 font-medium text-slate-800 whitespace-nowrap group-hover:text-blue-600 transition-colors"><span translate="no" className="notranslate">{item.eqNum}</span></td>
                <td className="px-3 sm:px-6 py-2.5 sm:py-3.5 min-w-[200px] leading-relaxed text-slate-700">{item.description}</td>
                <td className="px-3 sm:px-6 py-2.5 sm:py-3.5 text-slate-500 font-mono text-[10px] sm:text-xs whitespace-nowrap">{item.functionalLoc}</td>
                <td className="px-3 sm:px-6 py-2.5 sm:py-3.5 text-slate-500 text-[10px] sm:text-xs min-w-[200px] leading-relaxed">{item.flDescription}</td>
                <td className="px-3 sm:px-6 py-2.5 sm:py-3.5 text-slate-500 font-mono text-[10px] sm:text-xs whitespace-nowrap">{item.costCenter}</td>
                <td className="px-3 sm:px-6 py-2.5 sm:py-3.5 text-slate-500 text-[10px] sm:text-xs min-w-[150px] leading-relaxed">{item.ccDescription}</td>
                <td className="px-3 sm:px-6 py-2.5 sm:py-3.5 whitespace-nowrap"><span className="bg-blue-50 text-blue-700 px-2 py-1 rounded-md font-medium text-[10px] sm:text-xs border border-blue-200/60 shadow-sm">{item.plant}</span></td>
              </tr>
            )) : (
              <tr>
                <td colSpan="8" className="px-6 py-16 text-center text-slate-500 bg-white">
                  <div className="flex flex-col items-center justify-center space-y-3">
                    <div className="p-3 bg-slate-50 rounded-full border border-slate-100">
                      <Search size={24} className="text-slate-400" />
                    </div>
                    <p>Tidak ada alat yang cocok dengan filter pencarian.</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="p-4 sm:p-5 border-t border-slate-200 flex flex-col md:flex-row items-center justify-between gap-4 bg-white rounded-b-xl">
          <span className="text-sm text-slate-500 text-center md:text-left font-medium">
            Menampilkan <span className="text-slate-700 font-semibold">{((page - 1) * itemsPerPage) + 1}</span> - <span className="text-slate-700 font-semibold">{Math.min(page * itemsPerPage, filteredData.length)}</span> dari <span className="text-slate-700 font-semibold">{filteredData.length}</span> data
          </span>
          <div className="flex gap-3 w-full md:w-auto justify-center">
            <button 
              disabled={page === 1}
              onClick={() => setPage(p => p - 1)}
              className="px-4 py-2 border border-slate-200 rounded-lg bg-white text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-50 hover:border-slate-300 transition-all shadow-sm font-medium focus:outline-none focus:ring-2 focus:ring-slate-200"
            >
              Sebelumnya
            </button>
            <button 
              disabled={page === totalPages}
              onClick={() => setPage(p => p + 1)}
              className="px-4 py-2 border border-slate-200 rounded-lg bg-white text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-50 hover:border-slate-300 transition-all shadow-sm font-medium focus:outline-none focus:ring-2 focus:ring-slate-200"
            >
              Selanjutnya
            </button>
          </div>
        </div>
      )}
      
      {/* AI Assistant has been moved to main App component */}
    </div>
  );
}

function PlantGroup({ plant, equipments, onReadingChange, hierarchyData, searchQuery }) {
  const [isOpen, setIsOpen] = useState(plant !== 'Uncategorized');

  const filledCount = equipments.filter(eq => eq.reading !== undefined && eq.reading !== '').length;
  const isComplete = filledCount === equipments.length;

  const groupedInduks = useMemo(() => {
    const groups = {};
    equipments.forEach(eq => {
      const induk = eq.induk || eq.description || 'Lainnya';
      if (!groups[induk]) groups[induk] = { sInduks: {}, subs: [], allEqs: [] };
      groups[induk].allEqs.push(eq);
      
      const sInduk = eq.sInduk;
      if (sInduk) {
        if (!groups[induk].sInduks[sInduk]) groups[induk].sInduks[sInduk] = { eqs: [], headerEq: null };
        groups[induk].sInduks[sInduk].eqs.push(eq);
      } else {
        groups[induk].subs.push(eq);
      }
    });

    Object.values(groups).forEach(group => {
      const remainingSubs = [];
      group.subs.forEach(eq => {
        if (group.sInduks[eq.description]) {
          group.sInduks[eq.description].headerEq = eq;
        } else {
          remainingSubs.push(eq);
        }
      });
      group.subs = remainingSubs;
    });

    return Object.entries(groups).sort(([indukA], [indukB]) => {
      if (!hierarchyData || !hierarchyData.order) return indukA.localeCompare(indukB);
      
      const idxA = hierarchyData.order.indexOf(indukA);
      const idxB = hierarchyData.order.indexOf(indukB);
      
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return indukA.localeCompare(indukB);
    });
  }, [equipments, hierarchyData]);

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden transition-colors">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full px-6 py-4 flex items-center justify-between bg-slate-50 hover:bg-slate-100 transition-colors ${isOpen ? 'border-b border-slate-200' : ''}`}
      >
        <div className="flex items-center gap-3">
          <div className={`w-3 h-3 rounded-full ${isComplete ? 'bg-green-500' : 'bg-amber-400'}`}></div>
          <h3 className="font-semibold text-lg text-slate-800">{plant}</h3>
          <span className="bg-slate-200 text-slate-600 text-xs px-2 py-1 rounded-full font-medium">
            {filledCount} / {equipments.length}
          </span>
        </div>
        {isOpen ? <Minus className="text-slate-500" /> : <Plus className="text-slate-500" />}
      </button>

      {isOpen && (
        <div className="p-0 overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold">
              <tr>
                <th className="px-6 py-3 w-16">No</th>
                <th className="px-6 py-3 w-48">Equipment</th>
                <th className="px-6 py-3">Deskripsi</th>
                <th className="px-6 py-3 w-48">Measuring Pt.</th>
                <th className="px-6 py-3 w-64">HM Induk / Komponen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {groupedInduks.map(([indukName, data]) => (
                <IndukEquipmentGroup 
                  key={indukName} 
                  indukName={indukName} 
                  data={data} 
                  onReadingChange={onReadingChange} 
                  searchQuery={searchQuery}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function IndukEquipmentGroup({ indukName, data, onReadingChange, searchQuery }) {
  const [isExpanded, setIsExpanded] = useState(false);

  // Auto-expand when searching
  useEffect(() => {
    if (searchQuery && searchQuery.trim() !== '') {
      setIsExpanded(true);
    } else {
      setIsExpanded(false);
    }
  }, [searchQuery]);

  return (
    <React.Fragment>
      <tr className="bg-slate-100/80 hover:bg-slate-200/80 transition-colors">
        <td colSpan="4" className="py-2 pr-6 pl-2 font-semibold text-slate-800 border-t border-slate-300">
          <button
            type="button"
            aria-expanded={isExpanded}
            onClick={() => setIsExpanded(!isExpanded)}
            className="w-full flex items-center gap-2 py-1 text-left rounded-lg hover:text-[#064e3b]"
          >
            {isExpanded ? <Minus size={18} className="text-slate-600 shrink-0" aria-hidden="true" /> : <Plus size={18} className="text-slate-600 shrink-0" aria-hidden="true" />}
            <span>{indukName} <span className="text-sm font-normal text-slate-600 ml-2">({data.allEqs.length} komponen)</span></span>
          </button>
        </td>
        <td className="px-6 py-3 border-t border-slate-300">
          <input 
            type="number" 
            aria-label={`Jam jalan ${indukName}`}
            value={data.allEqs[0]?.reading || ''}
            onChange={(e) => onReadingChange(indukName, e.target.value)}
            placeholder="Input Jam Jalan..."
            className={`w-full px-3 py-2 border rounded-lg font-bold focus:ring-2 focus:ring-[#064e3b]/30 transition-shadow shadow-inner ${data.allEqs[0]?.reading ? 'bg-emerald-50 border-emerald-500 text-emerald-950' : 'bg-white border-slate-300'}`}
          />
        </td>
      </tr>
      
      {isExpanded && (() => {
        const children = [];
        Object.entries(data.sInduks).forEach(([sIndukName, sIndukData]) => {
          const sortIdx = sIndukData.headerEq ? sIndukData.headerEq.rowIndex : (sIndukData.eqs[0] ? sIndukData.eqs[0].rowIndex : 0);
          children.push({ type: 'sInduk', sortIdx, sIndukName, sIndukData });
        });
        data.subs.forEach(eq => {
          children.push({ type: 'sub', sortIdx: eq.rowIndex, eq });
        });
        children.sort((a, b) => a.sortIdx - b.sortIdx);

        return children.map((item, idx) => {
          if (item.type === 'sInduk') {
            return <SubIndukGroup key={`sinduk-${item.sIndukName}`} sIndukName={item.sIndukName} sIndukData={item.sIndukData} searchQuery={searchQuery} />;
          } else {
            return <EquipmentRow key={`sub-${item.eq.rowIndex}`} eq={item.eq} idx={idx} isSub={false} />;
          }
        });
      })()}
    </React.Fragment>
  );
}

function SubIndukGroup({ sIndukName, sIndukData, searchQuery }) {
  const headerEq = sIndukData.headerEq;
  const childEqs = sIndukData.eqs;

  return (
    <React.Fragment>
      {headerEq ? (
        <tr className="bg-blue-50/40 hover:bg-blue-100/40 transition-colors cursor-default">
          <td className="px-6 py-2 text-slate-500 pl-10 border-t border-slate-200 whitespace-nowrap">
            {headerEq.no}
          </td>
          <td className="px-6 py-2 font-medium text-blue-900 border-t border-slate-200">{headerEq.eqNum}</td>
          <td className="px-6 py-2 font-bold text-blue-900 border-t border-slate-200">{headerEq.description}</td>
          <td className="px-6 py-2 text-blue-700/70 border-t border-slate-200">{headerEq.measuringPoint}</td>
          <td className="px-6 py-2 border-t border-slate-200">
            <span className="text-slate-600 italic px-3 font-mono bg-white border border-slate-200 py-1 rounded">
              {headerEq.reading ? headerEq.reading + ' (Auto)' : 'Menunggu Induk...'}
            </span>
          </td>
        </tr>
      ) : (
        <tr className="bg-blue-50/40 hover:bg-blue-100/40 transition-colors cursor-default">
          <td colSpan="5" className="px-6 py-2 font-bold text-blue-900 pl-10 border-t border-slate-200">
            <span>{sIndukName} <span className="text-xs font-normal text-blue-800 ml-2">({childEqs.length} sub)</span></span>
          </td>
        </tr>
      )}
      {childEqs.map((eq, idx) => (
        <EquipmentRow key={eq.rowIndex} eq={eq} idx={idx} isSub={true} />
      ))}
    </React.Fragment>
  );
}

function EquipmentRow({ eq, idx, isSub }) {
  return (
    <tr className="hover:bg-blue-50/30 transition-colors bg-white">
      <td className={`px-6 py-2 text-slate-600 ${isSub ? 'pl-20' : 'pl-10'}`}>
        {isSub && <span className="text-slate-500 mr-2 font-bold">↳</span>}
        {eq.no || idx + 1}
      </td>
      <td className="px-6 py-2 font-medium text-slate-800">{eq.eqNum}</td>
      <td className="px-6 py-2">{eq.description}</td>
      <td className="px-6 py-2 text-slate-600">{eq.measuringPoint}</td>
      <td className="px-6 py-2">
        <span className="text-slate-600 italic px-3 font-mono bg-slate-50 border border-slate-200 py-1 rounded">
          {eq.reading ? eq.reading + ' (Auto)' : 'Menunggu Induk...'}
        </span>
      </td>
    </tr>
  );
}

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("React Error Boundary Caught Error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-6 text-center font-sans">
          <div className="bg-white p-8 rounded-2xl shadow-xl max-w-lg w-full space-y-4 border border-slate-200">
            <div className="w-16 h-16 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto">
              <AlertCircle size={36} />
            </div>
            <h2 className="text-xl font-bold text-slate-800">Pembaruan Tampilan Aplikasi</h2>
            <p className="text-xs text-red-600 bg-red-50 p-3 rounded-xl font-mono text-left overflow-auto max-h-32">
              {this.state.error?.toString() || 'React Render Initialization Issue'}
            </p>
            <p className="text-xs text-slate-500">
              Sistem telah mengamankan UI dari crash. Silakan klik tombol di bawah untuk memuat ulang versi terbaru.
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.reload();
              }}
              className="inline-flex items-center gap-2 px-6 py-2.5 min-h-[44px] bg-[#064e3b] hover:bg-[#047857] text-white rounded-xl text-xs font-bold shadow-sm transition-colors"
            >
              <RefreshCw size={14} aria-hidden="true" />
              <span>Refresh Tampilan</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function AppWithBoundary() {
  return (
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}
