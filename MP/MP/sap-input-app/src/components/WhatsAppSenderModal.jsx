import React, { useState, useEffect } from 'react';
import { Send, CheckCircle2, AlertCircle, Copy, ExternalLink, Settings, Clock, Smartphone, MessageSquare, ShieldCheck, Image as ImageIcon } from 'lucide-react';
import { toPng } from 'html-to-image';
import { fetchWAConfig, saveWAConfig, fetchWALogs, saveWALog } from '../lib/supabaseService';
import { authHeaders } from '../lib/session';

export default function WhatsAppSenderModal({ isOpen, onClose, summaryData, targetInputDate }) {
  const isDev = import.meta.env.VITE_APP_ENV === 'dev' || 
                (typeof window !== 'undefined' && (
                  window.location.hostname.includes('dev') || 
                  window.location.hostname === 'localhost' || 
                  window.location.hostname === '127.0.0.1'
                ));
  const STRICT_PROD_GROUPS = ['120363041780234935'];

  const [targetPhone, setTargetPhone] = useState('120363041780234935@g.us');
  const [targetGroup, setTargetGroup] = useState('PM Regional V (120363041780234935@g.us)');
  const [provider, setProvider] = useState('gowa');
  const [apiToken, setApiToken] = useState('');
  const [gowaUrl, setGowaUrl] = useState('https://gowa.afratarigan.my.id');
  const [gowaUser, setGowaUser] = useState('admin');
  const [gowaPass, setGowaPass] = useState('');
  const [gowaDevice, setGowaDevice] = useState('6285135734210@s.whatsapp.net');
  const [autoSendEnabled, setAutoSendEnabled] = useState(!isDev);
  const [sendTime, setSendTime] = useState('07:00, 08:00, 14:00 & 16:00 WIB');
  const [sending, setSending] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);
  const [activeTab, setActiveTab] = useState('send'); // 'send', 'settings', 'logs'
  const [logs, setLogs] = useState([]);

  const loadConfig = async () => {
    const { data } = await fetchWAConfig();
    if (data) {
      const isStrictProd = data.targetPhone && STRICT_PROD_GROUPS.some(id => String(data.targetPhone).includes(id));
      if (data.targetPhone !== undefined && !(isDev && isStrictProd)) {
        setTargetPhone(data.targetPhone);
      }
      if (data.targetGroup && !(isDev && isStrictProd)) {
        setTargetGroup(data.targetGroup);
      }
      if (data.provider) setProvider(data.provider);
      if (data.apiToken) setApiToken(data.apiToken);
      if (data.gowaUrl) setGowaUrl(data.gowaUrl);
      if (data.gowaUser) setGowaUser(data.gowaUser);
      if (data.gowaPass) setGowaPass(data.gowaPass);
      if (data.gowaDevice) setGowaDevice(data.gowaDevice);
      if (data.autoSendEnabled !== undefined) setAutoSendEnabled(isDev ? false : data.autoSendEnabled);
      if (data.sendTime) setSendTime(data.sendTime);
    }
  };

  const loadLogs = async () => {
    const { data } = await fetchWALogs();
    if (data) setLogs(data);
  };

  useEffect(() => {
    if (isOpen) {
      loadConfig();
      loadLogs();
    }
  }, [isOpen]);

  const handleSaveConfig = async () => {
    if (isDev && STRICT_PROD_GROUPS.some(id => String(targetPhone).includes(id))) {
      setStatusMsg({ type: 'error', text: '🛡️ [DEV SAFETY GUARD] Tidak boleh menyimpan ID Grup PROD resmi di lingkungan DEV!' });
      return;
    }
    const config = {
      targetPhone,
      targetGroup,
      provider,
      apiToken,
      gowaUrl,
      gowaUser,
      gowaPass,
      gowaDevice,
      autoSendEnabled: isDev ? false : autoSendEnabled,
      sendTime,
      updatedAt: new Date().toISOString()
    };
    const { error } = await saveWAConfig(config);
    if (error) {
      setStatusMsg({ type: 'error', text: 'Gagal menyimpan konfigurasi: ' + error.message });
    } else {
      setStatusMsg({ type: 'success', text: 'Konfigurasi WhatsApp berhasil disimpan ke database!' });
      setTimeout(() => setStatusMsg(null), 4000);
    }
  };

  // Generate WA text
  const generateWAText = () => {
    let reportDateStr;
    try {
      const parts = (targetInputDate || '').split('-');
      const d = new Date(parts[0], parts[1] - 1, parts[2]);
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
      reportDateStr = `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`;
    } catch (_e) {
      reportDateStr = targetInputDate || '-';
    }

    const now = new Date();
    const timeFormatted = `${String(now.getHours()).padStart(2, '0')}.${String(now.getMinutes()).padStart(2, '0')}`;

    let text = isDev ? `🧪 *[DEV TESTING - BUKAN DATA RESMI]*\n` : ``;
    text += `*Monitoring Transaksi Logbook tanggal 1 s.d ${reportDateStr} ${timeFormatted}*\n`;
    text += `*REGIONAL 5 ${isDev ? '(DEV)' : ''}*\n`;
    text += `Target input logbook : *${reportDateStr}* (H-1)\n\n`;

    text += `\`\`\`\n`;
    text += `+-------+-------------------------+------+----------+-----+-----+--------+------------+------+\n`;
    text += `| Plant | Description             | Veh  | Total Tx | UTD | TUTD| % UTD  | Last Log   | Rank |\n`;
    text += `+-------+-------------------------+------+----------+-----+-----+--------+------------+------+\n`;

    const sorted = [...(summaryData || [])].sort((a, b) => (a.rank || 0) - (b.rank || 0));
    sorted.forEach(item => {
      const pCode = (item.plant || '').padEnd(5);
      const dDesc = (item.desc || '').length > 23 ? item.desc.substring(0, 20) + '...' : (item.desc || '').padEnd(23);
      const vCount = String(item.vehicleCount || 0).padStart(4);
      const tTx = String(item.totalTx || 0).padStart(8);
      const utd = String(item.utdCount || 0).padStart(3);
      const tutd = String(item.tutdCount || 0).padStart(3);
      const pct = `${(item.pctUtd || 0).toFixed(1)}%`.padStart(6);
      const lastD = (item.lastLogDate ? item.lastLogDate.split('-').reverse().join('/') : '-').padStart(10);
      const rk = String(item.rank || '-').padStart(4);

      text += `| ${pCode} | ${dDesc} | ${vCount} | ${tTx} | ${utd} | ${tutd} | ${pct} | ${lastD} | ${rk} |\n`;
    });

    text += `+-------+-------------------------+------+----------+-----+-----+--------+------------+------+\n`;
    text += `\`\`\`\n`;
    text += isDev 
      ? `\n_🧪 Laporan pengujian simulasi DEV dari ${window.location.origin}_`
      : `\n_Laporan otomatis dikirim setiap jam 08:00 WIB dari ${window.location.origin}_`;

    return text;
  };

  const handleCopyText = () => {
    const text = generateWAText();
    navigator.clipboard.writeText(text);
    setStatusMsg({ type: 'success', text: 'Teks laporan WhatsApp berhasil disalin ke clipboard!' });
    setTimeout(() => setStatusMsg(null), 3000);
  };

  const handleOpenWAWeb = () => {
    const cleanPhone = targetPhone.replace(/[^0-9]/g, '');
    if (isDev && STRICT_PROD_GROUPS.some(id => cleanPhone.includes(id))) {
      setStatusMsg({
        type: 'error',
        text: '🛡️ [DEV SAFETY GUARD] Pengiriman ke grup PROD resmi utama diblokir pada mode DEV! Ubah target ke nomor/grup testing Anda di tab Pengaturan.'
      });
      return;
    }
    const text = generateWAText();
    const formattedPhone = cleanPhone.startsWith('0') ? '62' + cleanPhone.substring(1) : cleanPhone;
    const url = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  const handleSendNow = async () => {
    if (!targetPhone) {
      setStatusMsg({ type: 'error', text: 'Target WhatsApp belum diisi!' });
      return;
    }
    const cleanPhone = targetPhone.replace(/[^0-9]/g, '');
    if (isDev && STRICT_PROD_GROUPS.some(id => cleanPhone.includes(id))) {
      setStatusMsg({
        type: 'error',
        text: '🛡️ [DEV SAFETY GUARD] Pengiriman ke grup PROD resmi utama diblokir pada mode DEV!'
      });
      return;
    }
    setSending(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/send-wa?force=true', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          targetPhone,
          message: generateWAText(),
          force: true
        })
      });
      const data = await res.json();
      if (data.success && !data.devSafetyGuard) {
        const msgId = data.dispatchResult?.detail?.results?.message_id || data.dispatchResult?.detail?.message_id || '';
        setStatusMsg({
          type: 'success',
          text: `🎉 Berhasil! Pesan WhatsApp terkirim ke ${data.target || targetPhone} via Gateway! ${msgId ? '(ID: ' + msgId + ')' : ''}`
        });
        loadLogs();
      } else if (data.devSafetyGuard) {
        setStatusMsg({
          type: 'error',
          text: data.message
        });
      } else {
        setStatusMsg({
          type: 'error',
          text: `Gagal mengirim: ${data.message || data.error || 'Response tidak sukses'}`
        });
      }
    } catch (e) {
      setStatusMsg({
        type: 'error',
        text: `Error pengiriman: ${e.message}`
      });
    } finally {
      setSending(false);
    }
  };

  const handleSendImageNow = async () => {
    if (!targetPhone) {
      setStatusMsg({ type: 'error', text: 'Target WhatsApp belum diisi!' });
      return;
    }
    const cleanPhone = targetPhone.replace(/[^0-9]/g, '');
    if (isDev && STRICT_PROD_GROUPS.some(id => cleanPhone.includes(id))) {
      setStatusMsg({
        type: 'error',
        text: '🛡️ [DEV SAFETY GUARD] Pengiriman ke grup PROD resmi utama diblokir pada mode DEV!'
      });
      return;
    }
    setSending(true);
    setStatusMsg({ type: 'info', text: '📸 Mengambil screenshot HD tabel rekap...' });

    let imageBase64 = null;
    try {
      const sheetEl = document.getElementById('excel-report-sheet');
      if (sheetEl) {
        imageBase64 = await toPng(sheetEl, { quality: 0.95, pixelRatio: 2 });
      }
    } catch (err) {
      console.warn('DOM screenshot capture warning, fallback to server image:', err.message);
    }

    try {
      setStatusMsg({ type: 'info', text: '📤 Mengirim Gambar Rekap HD ke WhatsApp Gateway...' });
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}.${String(now.getMinutes()).padStart(2, '0')}`;
      const caption = isDev
        ? `🧪 *[DEV TESTING - devpmreg5.afratarigan.my.id]*\n*Monitoring Transaksi Logbook REGIONAL 5*\n*Update ${timeStr} WIB*\n\n_Laporan rekap kendaraan format HD Gambar via GoWA Gateway._`
        : `*Monitoring Transaksi Logbook REGIONAL 5*\n*Update ${timeStr} WIB*\n\n_Laporan otomatis format HD Gambar via GoWA Gateway._`;

      const res = await fetch('/api/send-wa?force=true', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          targetPhone,
          message: caption,
          imageBase64: imageBase64 || undefined,
          sendImage: true,
          force: true
        })
      });
      const data = await res.json();
      if (data.success && !data.devSafetyGuard) {
        const msgId = data.dispatchResult?.detail?.results?.message_id || data.dispatchResult?.detail?.message_id || '';
        setStatusMsg({
          type: 'success',
          text: `🎉 Berhasil! Gambar Rekap HD terkirim ke ${data.target || targetPhone}! ${msgId ? '(ID: ' + msgId + ')' : ''}`
        });
        loadLogs();
      } else if (data.devSafetyGuard) {
        setStatusMsg({ type: 'error', text: data.message });
      } else {
        setStatusMsg({ type: 'error', text: `Gagal mengirim gambar: ${data.message || data.error || 'Response error'}` });
      }
    } catch (e) {
      setStatusMsg({ type: 'error', text: `Error pengiriman: ${e.message}` });
    } finally {
      setSending(false);
    }
  };

  if (!isOpen) return null;

  const currentReportText = generateWAText();

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Modal Header */}
        <div className={`p-5 flex justify-between items-center text-white ${
          isDev 
            ? 'bg-gradient-to-r from-amber-700 via-orange-700 to-amber-900' 
            : 'bg-gradient-to-r from-emerald-800 to-teal-700'
        }`}>
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-2xl border ${
              isDev ? 'bg-amber-600/50 border-amber-400/30' : 'bg-emerald-600/50 border-emerald-400/30'
            }`}>
              <MessageSquare size={22} className={isDev ? 'text-amber-200' : 'text-emerald-200'} />
            </div>
            <div>
              <h2 className="font-extrabold text-base tracking-wide flex items-center gap-2">
                Otomatisasi WhatsApp Logbook
                {isDev ? (
                  <span className="bg-amber-400 text-slate-900 font-extrabold text-[10px] px-2.5 py-0.5 rounded-full shadow-sm">
                    🧪 DEV TESTING (SAFE MODE)
                  </span>
                ) : (
                  <span className="bg-emerald-500/40 text-emerald-100 text-[10px] px-2 py-0.5 rounded-full border border-emerald-300/30">
                    Daily 08:00 AM
                  </span>
                )}
              </h2>
              <p className={`text-xs mt-0.5 ${isDev ? 'text-amber-100/90' : 'text-emerald-100/90'}`}>
                {isDev 
                  ? 'Lingkungan Pengembangan DEV terisolasi - Grup PROD dilindungi' 
                  : `Pengiriman Laporan Rekap Regional 5 ke ${targetPhone} (${targetGroup})`}
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="bg-white/10 hover:bg-white/20 text-white w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm transition"
          >
            ✕
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-6 pt-3 gap-2">
          <button
            onClick={() => setActiveTab('send')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-xl transition flex items-center gap-2 ${
              activeTab === 'send' 
                ? 'bg-white text-emerald-800 border-t-2 border-emerald-600 shadow-sm' 
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Send size={14} /> Kirim & Preview WA
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-xl transition flex items-center gap-2 ${
              activeTab === 'settings' 
                ? 'bg-white text-emerald-800 border-t-2 border-emerald-600 shadow-sm' 
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Settings size={14} /> Pengaturan API & Jadwal 8 AM
          </button>
          <button
            onClick={() => setActiveTab('logs')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-xl transition flex items-center gap-2 ${
              activeTab === 'logs' 
                ? 'bg-white text-emerald-800 border-t-2 border-emerald-600 shadow-sm' 
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Clock size={14} /> Riwayat Pengiriman ({logs.length})
          </button>
        </div>

        {/* Status Message */}
        {statusMsg && (
          <div className={`mx-6 mt-4 p-3 rounded-2xl text-xs font-medium flex items-center gap-2 ${
            statusMsg.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}>
            {statusMsg.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            <span>{statusMsg.text}</span>
          </div>
        )}

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          
          {/* TAB 1: Kirim & Preview */}
          {activeTab === 'send' && (
            <div className="space-y-4">
              
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Smartphone size={14} className="text-emerald-600" />
                    Target WhatsApp Rekap:
                  </div>
                  <div className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <span>{targetPhone}</span>
                    <span className="text-xs font-semibold text-slate-500 bg-slate-200 px-2 py-0.5 rounded-full">
                      {targetGroup}
                    </span>
                  </div>
                </div>

                <div className="flex gap-2 flex-wrap items-center">
                  <button
                    onClick={handleSendImageNow}
                    disabled={sending}
                    className="flex items-center gap-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:from-emerald-400 disabled:to-teal-400 text-white px-4 py-2 rounded-xl text-xs font-bold transition shadow-md"
                  >
                    <ImageIcon size={14} className={sending ? 'animate-spin' : ''} />
                    {sending ? 'Memproses...' : '📸 Kirim Gambar Rekap HD'}
                  </button>
                  <button
                    onClick={handleSendNow}
                    disabled={sending}
                    className="flex items-center gap-1.5 bg-slate-700 hover:bg-slate-800 disabled:bg-slate-400 text-white px-3.5 py-2 rounded-xl text-xs font-bold transition shadow-sm"
                  >
                    <Send size={12} className={sending ? 'animate-spin' : ''} />
                    💬 Kirim Teks
                  </button>
                  <button
                    onClick={handleCopyText}
                    className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-xl text-xs font-bold transition border border-slate-300"
                  >
                    <Copy size={13} /> Salin Teks
                  </button>
                  <button
                    onClick={handleOpenWAWeb}
                    className="flex items-center gap-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 px-4 py-2 rounded-xl text-xs font-bold transition"
                  >
                    <ExternalLink size={13} /> Buka di WA Web
                  </button>
                </div>
              </div>

              {/* Preview Box */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex justify-between items-center">
                  <span>Pratinjau Format Pesan WhatsApp:</span>
                  <span className="text-[10px] text-slate-500 font-normal">Monospace Table View</span>
                </label>
                <div className="bg-slate-950 text-emerald-400 p-4 rounded-2xl font-mono text-[11px] leading-relaxed overflow-x-auto border border-slate-800 shadow-inner max-h-72 whitespace-pre">
                  {currentReportText}
                </div>
              </div>

            </div>
          )}

          {/* TAB 2: Settings */}
          {activeTab === 'settings' && (
            <div className="space-y-4">
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nomor WhatsApp / Target Group:
                  </label>
                  <input
                    type="text"
                    value={targetPhone}
                    onChange={e => setTargetPhone(e.target.value)}
                    placeholder="081251334618"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                  <span className="text-[10px] text-slate-500 mt-1 block">
                    Gunakan format 0812... atau Group ID
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Label Nama Group / Penerima:
                  </label>
                  <input
                    type="text"
                    value={targetGroup}
                    onChange={e => setTargetGroup(e.target.value)}
                    placeholder="Group PM"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Penyedia WA Gateway API:
                  </label>
                  <select
                    value={provider}
                    onChange={e => setProvider(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  >
                    <option value="gowa">GoWA Self-Hosted API Gateway (gowa.afratarigan.my.id)</option>
                    <option value="fonnte">Fonnte API (fonnte.com)</option>
                    <option value="custom">Custom Webhook Endpoint</option>
                  </select>
                </div>

                {provider === 'gowa' ? (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      GoWA Server URL:
                    </label>
                    <input
                      type="text"
                      value={gowaUrl}
                      onChange={e => setGowaUrl(e.target.value)}
                      placeholder="https://gowa.afratarigan.my.id"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Fonnte / Gateway Token:
                    </label>
                    <input
                      type="password"
                      value={apiToken}
                      onChange={e => setApiToken(e.target.value)}
                      placeholder="Masukkan API Token Fonnte..."
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {provider === 'gowa' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">GoWA Admin Username:</label>
                    <input
                      type="text"
                      value={gowaUser}
                      onChange={e => setGowaUser(e.target.value)}
                      placeholder="admin"
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-xl text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">GoWA Password:</label>
                    <input
                      type="password"
                      value={gowaPass}
                      onChange={e => setGowaPass(e.target.value)}
                      placeholder=""
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-xl text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Device ID:</label>
                    <input
                      type="text"
                      value={gowaDevice}
                      onChange={e => setGowaDevice(e.target.value)}
                      placeholder="6285135734210@s.whatsapp.net"
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-xl text-xs font-semibold"
                    />
                  </div>
                </div>
              )}

              {/* Schedule Info Box */}
              <div className="bg-emerald-50/80 border border-emerald-200 p-4 rounded-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock size={16} className="text-emerald-700" />
                    <span className="text-xs font-bold text-emerald-900">
                      Jadwal Otomatis: 07:00, 08:00, 14:00 &amp; 16:00 WIB (4x sehari)
                    </span>
                  </div>
                  <button
                    onClick={() => setAutoSendEnabled(!autoSendEnabled)}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition ${
                      autoSendEnabled ? 'bg-emerald-600 text-white' : 'bg-slate-300 text-slate-700'
                    }`}
                  >
                    {autoSendEnabled ? 'Status: AKTIF' : 'Status: NON-AKTIF'}
                  </button>
                </div>

                <p className="text-[11px] text-emerald-800 leading-relaxed">
                  Laporan rekap kendaraan Regional 5 dikirim 4x sehari (07:00, 08:00, 14:00 &amp; 16:00 WIB) dalam format Gambar/Screenshot via GoWA Gateway (<code className="bg-emerald-100 px-1 py-0.5 rounded">https://gowa.afratarigan.my.id</code>).
                </p>
              </div>

              <div className="flex justify-end">
                <button
                  onClick={handleSaveConfig}
                  className="flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-2.5 rounded-xl text-xs font-bold shadow-md transition"
                >
                  <ShieldCheck size={14} /> Simpan Konfigurasi
                </button>
              </div>

            </div>
          )}

          {/* TAB 3: Logs */}
          {activeTab === 'logs' && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-slate-700">Riwayat Eksekusi Pengiriman WA:</h3>
              {logs.length === 0 ? (
                <div className="text-center py-8 bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-500">
                  Belum ada log pengiriman tercatat.
                </div>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {logs.map((log, idx) => (
                    <div key={idx} className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs flex justify-between items-center gap-3">
                      <div>
                        <div className="font-bold text-slate-800 flex items-center gap-2">
                          <span>Target: {log.target}</span>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                            log.status === 'SUCCESS' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {log.status}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {new Date(log.timestamp).toLocaleString('id-ID')} - {log.summaryCount} plant diproses
                        </div>
                      </div>
                      <div className="text-[10px] text-slate-400 max-w-xs truncate">
                        {typeof log.detail === 'string' ? log.detail : JSON.stringify(log.detail)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="bg-slate-100 px-6 py-3 border-t border-slate-200 flex justify-between items-center">
          <span className="text-[11px] text-slate-500">
            PTPN IV Regional 5 - Logbook Kendaraan Dispatcher
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl text-xs font-bold transition"
          >
            Tutup
          </button>
        </div>

      </div>
    </div>
  );
}
