import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  FileText, RefreshCw, Printer, ExternalLink, AlertTriangle,
  Upload, X, FolderOpen, Trash2, Clock, CheckCircle2, Loader2, FileUp
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  BA_UNIT_GROUPS,
  findUnitValueByPlant,
  readCachedBaDoc,
  saveBaDraftLocal,
  persistBaDoc,
  scheduleSaveBaDoc,
  cancelScheduledBaSave,
  flushDirtyBaKeepalive,
  loadBaUnit,
  buildPembukaan,
  getMasterVehiclesForPlant,
  fetchMasterVehiclesFromSupabase,
  mergeMasterVehiclesIntoBaDoc,
} from '../lib/baService';

const T_PDF_UPLOADS = 'pdf_uploads';

const DRIVE_UPLOAD_GAS_URL = 'https://script.google.com/macros/s/AKfycbyDTupiGzQkcIMB9NhPF452qcRbAsqO5GcEnzluhVim0RRZoGo7VJiF4WkUjIbXstVXEw/exec';
const DRIVE_PARENT_FOLDER_ID = '1JbdKfnnLtFEEX1Ket-zDG-vSWUJouXOK';

export default function BeritaAcaraView({ currentUser, masterMap = null, equipments = [] }) {
  const [selectedUnit, setSelectedUnit] = useState(() => {
    try { return localStorage.getItem('ba_selected_unit') || ''; } catch (_e) { return ''; }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [baData, setBaData] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [syncState, setSyncState] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'error'
  const [loadedPlant, setLoadedPlant] = useState('');

  const activePlantRef = useRef('');
  const loadSeqRef = useRef(0);

  const [selectedUnitName = '', selectedPlantCode = ''] = selectedUnit ? selectedUnit.split('|') : ['', ''];
  const hasMasterCatalog =
    (masterMap instanceof Map && masterMap.size > 0) ||
    (Array.isArray(equipments) && equipments.length > 0);
  const masterVehicles = useMemo(
    () => getMasterVehiclesForPlant(selectedPlantCode, masterMap, equipments),
    [selectedPlantCode, masterMap, equipments]
  );

  // Upload PDF state
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadNotes, setUploadNotes] = useState('');
  const [uploadFile, setUploadFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState(null);
  const [uploadMessage, setUploadMessage] = useState('');
  const [uploadHistory, setUploadHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [isDeletingId, setIsDeletingId] = useState(null);

  const isAdmin = currentUser && (
    currentUser.role === 'Admin' ||
    currentUser.role?.toUpperCase() === 'ADMIN' ||
    currentUser.role?.toUpperCase() === 'REGIONAL' ||
    currentUser.role?.toUpperCase() === 'DEV'
  );

  const isUserRole = !isAdmin || currentUser?.role?.toUpperCase() === 'USER' || currentUser?.role?.toUpperCase() === 'UNIT';
  const isRestricted = currentUser && (currentUser.plant !== '5R00' && currentUser.plant !== 'ALL');

  useEffect(() => {
    if ((isRestricted || isUserRole) && currentUser?.plant) {
      const match = findUnitValueByPlant(currentUser.plant, currentUser.unit_name);
      if (match) {
        setSelectedUnit(match);
      }
    }
  }, [currentUser, isRestricted, isUserRole]);

  // Flush any pending unsaved edits via keepalive if the user refreshes or closes the tab.
  useEffect(() => {
    const flushNow = () => {
      if (activePlantRef.current) {
        flushDirtyBaKeepalive(activePlantRef.current);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushNow();
    };
    window.addEventListener('pagehide', flushNow);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flushNow);
      document.removeEventListener('visibilitychange', onVisibility);
      if (activePlantRef.current) cancelScheduledBaSave(activePlantRef.current);
    };
  }, []);

  const handleLoad = useCallback(async (overrideUnit = null) => {
    const unitToLoad = overrideUnit || selectedUnit;
    if (!unitToLoad) {
      setError('Silakan pilih unit terlebih dahulu.');
      return;
    }

    const [unitName, plantCode] = unitToLoad.split('|');
    if (!plantCode) {
      setError('Kode unit tidak valid.');
      return;
    }

    if (activePlantRef.current && activePlantRef.current !== plantCode) {
      cancelScheduledBaSave(activePlantRef.current);
      flushDirtyBaKeepalive(activePlantRef.current);
    }
    activePlantRef.current = plantCode;

    const seq = ++loadSeqRef.current;
    setError(null);
    setLoading(true);
    setSyncState('idle');
    setStatusMsg(`Memuat data [${plantCode}] ${unitName}...`);

    const cached = readCachedBaDoc(plantCode, unitName);
    setBaData(cached || null);

    try {
      const localMasterVehicles = getMasterVehiclesForPlant(plantCode, masterMap, equipments);
      const [{ doc, syncError, fromCache }, fetchedMasterVehicles] = await Promise.all([
        loadBaUnit(plantCode, unitName, currentUser),
        hasMasterCatalog
          ? Promise.resolve(localMasterVehicles)
          : fetchMasterVehiclesFromSupabase(plantCode),
      ]);
      if (seq !== loadSeqRef.current) return;

      const vehiclesForUnit = hasMasterCatalog ? localMasterVehicles : fetchedMasterVehicles;
      const allowEmptyReplace = hasMasterCatalog || vehiclesForUnit.length > 0;
      const { doc: mergedDoc, changed } = mergeMasterVehiclesIntoBaDoc(doc, vehiclesForUnit, {
        allowEmptyReplace,
      });

      let finalDoc = mergedDoc;
      let finalSyncError = syncError;

      if (changed) {
        finalDoc = {
          ...mergedDoc,
          rev: (Number(doc.rev) || 0) + 1,
          updatedAt: new Date().toISOString(),
          updatedBy: currentUser?.name || currentUser?.nik || 'master-sync',
        };
        saveBaDraftLocal(finalDoc, true);
        const { error: persistErr } = await persistBaDoc(finalDoc);
        if (persistErr) finalSyncError = persistErr;
      }

      if (seq !== loadSeqRef.current) return;
      setBaData(finalDoc);
      setLoadedPlant(plantCode);

      const masterCount = vehiclesForUnit.length;
      if (finalSyncError) {
        setSyncState('error');
        setStatusMsg(
          fromCache
            ? `Menampilkan data lokal [${plantCode}] ${unitName}. Sinkronisasi server tertunda (${finalSyncError.message || 'koneksi bermasalah'}).`
            : `Perubahan lokal belum tersimpan ke server (${finalSyncError.message || 'error'}).`
        );
      } else {
        setSyncState('saved');
        setStatusMsg(
          `Data Berita Acara [${plantCode}] ${unitName} berhasil dimuat (${masterCount} kendaraan dari Master Data).`
        );
      }
    } catch (err) {
      if (seq !== loadSeqRef.current) return;
      console.error('[BA] Error loading unit:', err);
      setError(err.message || 'Gagal memuat data Berita Acara.');
    } finally {
      if (seq === loadSeqRef.current) setLoading(false);
    }
  }, [selectedUnit, currentUser, masterMap, equipments, hasMasterCatalog]);

  useEffect(() => {
    if (selectedUnit) {
      handleLoad(selectedUnit);
    }
  }, [selectedUnit]);

  // Re-sync automatically if App.jsx finishes loading or updates Master Data while a unit is open.
  useEffect(() => {
    if (!hasMasterCatalog || !selectedPlantCode || loadedPlant !== selectedPlantCode) return;
    const latest = readCachedBaDoc(selectedPlantCode, selectedUnitName);
    if (!latest) return;

    const { doc: mergedDoc, changed } = mergeMasterVehiclesIntoBaDoc(latest, masterVehicles, {
      allowEmptyReplace: true,
    });
    if (!changed) return;

    const next = {
      ...mergedDoc,
      rev: (Number(latest.rev) || 0) + 1,
      updatedAt: new Date().toISOString(),
      updatedBy: currentUser?.name || currentUser?.nik || 'master-sync',
    };
    saveBaDraftLocal(next, true);
    setBaData(next);
    setSyncState('saving');
    persistBaDoc(next).then(({ error: saveErr }) => {
      if (activePlantRef.current !== selectedPlantCode) return;
      if (saveErr) {
        setSyncState('error');
        setStatusMsg(`Sinkronisasi Master Data tertunda (${saveErr.message || 'error'}).`);
      } else {
        setSyncState('saved');
        setStatusMsg(
          `Data Berita Acara [${selectedPlantCode}] ${selectedUnitName} tersinkronisasi (${masterVehicles.length} kendaraan dari Master Data).`
        );
      }
    });
  }, [masterVehicles, hasMasterCatalog, selectedPlantCode, selectedUnitName, loadedPlant, currentUser]);

  // ─── Persist BA document (localStorage outbox immediately + Supabase debounced/immediate) ───
  const flushSaveToServer = useCallback(async (doc) => {
    if (!doc?.plantCode) return;
    setSyncState('saving');
    const { error: saveErr } = await persistBaDoc(doc);
    if (saveErr) {
      console.error('[BA] Gagal menyimpan ke Supabase:', saveErr);
      setSyncState('error');
      setStatusMsg(`Perubahan disimpan di browser, belum tersinkron ke server (${saveErr.message || 'error'}).`);
      return;
    }
    setSyncState('saved');
  }, []);

  const applyBaMutation = useCallback((updater, { immediate = false, updateState = true } = {}) => {
    if (!baData?.plantCode) return;
    const base = readCachedBaDoc(baData.plantCode, baData.unitName) || baData;
    const nextRaw = updater(base);
    const next = {
      ...nextRaw,
      rev: (Number(base.rev) || 0) + 1,
      updatedAt: new Date().toISOString(),
      updatedBy: currentUser?.name || currentUser?.nik || 'Unknown',
    };

    saveBaDraftLocal(next, true);
    if (updateState) setBaData(next);

    if (immediate) {
      flushSaveToServer(next);
    } else {
      setSyncState('saving');
      scheduleSaveBaDoc(next, ({ error: saveErr }) => {
        if (saveErr) {
          console.error('[BA] Gagal menyimpan ke Supabase:', saveErr);
          setSyncState('error');
          setStatusMsg(`Perubahan disimpan di browser, belum tersinkron ke server (${saveErr.message || 'error'}).`);
        } else {
          setSyncState('saved');
        }
      }, 450);
    }
  }, [baData, currentUser, flushSaveToServer]);

  const handleRowFieldChange = (idx, field, value, immediate = false) => {
    const editedFlagByField = {
      name: 'userEditedName',
      cc: 'userEditedCc',
      status: 'userEditedStatus',
      kepemilikan: 'userEditedKepemilikan',
    };
    const flagKey = editedFlagByField[field];
    applyBaMutation(
      (doc) => ({
        ...doc,
        equipmentRows: doc.equipmentRows.map((r, i) =>
          i === idx
            ? { ...r, [field]: value, ...(flagKey ? { [flagKey]: true } : {}) }
            : r
        ),
      }),
      { immediate, updateState: true }
    );
  };

  const handleFlushCurrentDoc = () => {
    if (!baData?.plantCode) return;
    const latest = readCachedBaDoc(baData.plantCode, baData.unitName) || baData;
    flushSaveToServer(latest);
  };

  const handleAddRow = () => {
    if (!baData?.plantCode) return;
    const plant = baData.plantCode;
    const newId = `new_${plant}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    applyBaMutation(
      (doc) => ({
        ...doc,
        equipmentRows: [
          ...doc.equipmentRows,
          {
            id: newId,
            no: String(doc.equipmentRows.length + 1),
            name: '',
            noEq: '',
            cc: '',
            status: '',
            kepemilikan: '',
            source: 'manual',
          },
        ],
      }),
      { immediate: true, updateState: true }
    );
  };

  const handleDeleteRow = (idx) => {
    if (!baData?.plantCode) return;
    applyBaMutation(
      (doc) => {
        const target = doc.equipmentRows[idx];
        const deletedKey =
          target && (target.source === 'master' || target.masterEqNum)
            ? String(target.masterEqNum || target.noEq || '').trim()
            : '';
        const deletedMasterEqNums = deletedKey
          ? Array.from(new Set([...(doc.deletedMasterEqNums || []), deletedKey]))
          : (doc.deletedMasterEqNums || []);
        return {
          ...doc,
          deletedMasterEqNums,
          equipmentRows: doc.equipmentRows
            .filter((_, i) => i !== idx)
            .map((r, i) => ({ ...r, no: String(i + 1) })),
        };
      },
      { immediate: true, updateState: true }
    );
  };

  const handleUnitDraftInput = (field, value) => {
    applyBaMutation(
      (doc) => {
        const next = { ...doc, [field]: value };
        if (field === 'perihal') {
          next.formattedUnitName = value.replace(/^Equipment Aktif Di Unit\s*/i, '').trim();
          next.pembukaan = buildPembukaan(value, doc.unitName);
        }
        return next;
      },
      { immediate: false, updateState: false }
    );
  };

  const handleAutoSaveUnit = (field, value) => {
    applyBaMutation(
      (doc) => {
        const next = { ...doc, [field]: value };
        if (field === 'perihal') {
          next.formattedUnitName = value.replace(/^Equipment Aktif Di Unit\s*/i, '').trim();
          next.pembukaan = buildPembukaan(value, doc.unitName);
        }
        return next;
      },
      { immediate: true, updateState: true }
    );
  };

  // ─── Load upload history from Supabase ───
  const loadUploadHistory = useCallback(async (plantCode) => {
    if (!plantCode || !supabase) return;
    setLoadingHistory(true);
    try {
      const { data, error: histErr } = await supabase
        .from(T_PDF_UPLOADS)
        .select('*')
        .eq('unit_code', plantCode)
        .order('uploaded_at', { ascending: false })
        .limit(20);
      if (!histErr) setUploadHistory(data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    if (baData?.plantCode) {
      loadUploadHistory(baData.plantCode);
    }
  }, [baData?.plantCode, loadUploadHistory]);

  const getAutoFileName = (plantCode, unitName) => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const h = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    const s = String(now.getSeconds()).padStart(2, '0');
    const cleanUnitName = unitName ? unitName.replace(/\s+/g, '_').toUpperCase() : 'UNIT';
    return `${plantCode}_${cleanUnitName}_${y}${m}${d}${h}${min}${s}.pdf`;
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file && file.type === 'application/pdf') {
      setUploadFile(file);
    } else {
      alert('Hanya file PDF yang diperbolehkan.');
      e.target.value = '';
    }
  };

  const handleUploadPDF = async () => {
    if (!uploadFile) { alert('Pilih file PDF terlebih dahulu.'); return; }
    if (!baData?.plantCode) { alert('Data unit belum dimuat.'); return; }

    const fileName = getAutoFileName(baData.plantCode, baData.unitName);
    setIsUploading(true);
    setUploadStatus(null);
    setUploadMessage('');

    let newTab = null;
    try {
      newTab = window.open('about:blank', '_blank');
      if (newTab) {
        newTab.document.write(`
          <div style="font-family: sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; color: #475569;">
            <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="animation: spin 1s linear infinite;"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
            <h2 style="margin-top: 20px;">Mengupload ke Google Drive...</h2>
            <p>Mohon tunggu sebentar, halaman ini akan otomatis dialihkan ke folder Anda.</p>
            <style>@keyframes spin { 100% { transform: rotate(360deg); } }</style>
          </div>
        `);
      }
    } catch (e) {
      console.warn('Gagal membuka tab baru:', e);
    }

    try {
      const reader = new FileReader();
      const base64Data = await new Promise((resolve, reject) => {
        reader.onload = (e) => resolve(e.target.result.split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(uploadFile);
      });

      const payload = {
        action: 'upload_pdf',
        parentFolderId: DRIVE_PARENT_FOLDER_ID,
        unitCode: baData.plantCode,
        unitName: `${baData.plantCode} ${baData.unitName}`,
        fileName,
        notes: uploadNotes,
        fileData: base64Data,
        mimeType: 'application/pdf',
      };

      let driveFileId = null;
      let driveFolderUrl = `https://drive.google.com/drive/folders/${DRIVE_PARENT_FOLDER_ID}`;
      let driveFolderId = DRIVE_PARENT_FOLDER_ID;

      if (DRIVE_UPLOAD_GAS_URL && DRIVE_UPLOAD_GAS_URL !== 'YOUR_APPS_SCRIPT_WEBAP_URL_HERE') {
        const resp = await fetch(DRIVE_UPLOAD_GAS_URL, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        const result = await resp.json();
        if (result.status !== 'success') {
          throw new Error(result.message || 'Upload ke Google Drive gagal.');
        }
        driveFileId = result.fileId;
        driveFolderUrl = result.folderUrl || driveFolderUrl;
        driveFolderId = result.folderId || driveFolderId;
      }

      const { error: sbError } = await supabase.from(T_PDF_UPLOADS).insert({
        unit_code: baData.plantCode,
        file_name: fileName,
        notes: uploadNotes || null,
        drive_file_id: driveFileId,
        drive_folder_id: driveFolderId,
        drive_folder_url: driveFolderUrl,
        uploaded_by: currentUser?.name || currentUser?.nik || 'Unknown',
        uploaded_at: new Date().toISOString(),
      });
      if (sbError) throw new Error('Gagal menyimpan riwayat ke database.');

      setUploadStatus('success');
      setUploadMessage(`File "${fileName}" berhasil diupload!`);
      await loadUploadHistory(baData.plantCode);

      if (newTab && !newTab.closed) {
        newTab.location.href = driveFolderUrl;
      }
    } catch (err) {
      console.error(err);
      setUploadStatus('error');
      setUploadMessage(err.message || 'Terjadi kesalahan saat upload.');
      if (newTab && !newTab.closed) {
        newTab.close();
      }
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteUpload = async (id) => {
    if (!window.confirm('Hapus riwayat upload ini? (File di Google Drive tidak akan terhapus dari sini)')) return;
    setIsDeletingId(id);
    try {
      await supabase.from(T_PDF_UPLOADS).delete().eq('id', id);
      setUploadHistory((prev) => prev.filter((r) => r.id !== id));
    } catch (e) {
      console.error(e);
    } finally {
      setIsDeletingId(null);
    }
  };

  const getChunkedRows = () => {
    if (!baData || !baData.equipmentRows || baData.equipmentRows.length === 0) return [];
    const chunks = [];
    const rows = baData.equipmentRows;
    chunks.push(rows.slice(0, 30));
    let currentIdx = 30;
    while (currentIdx < rows.length) {
      chunks.push(rows.slice(currentIdx, currentIdx + 40));
      currentIdx += 40;
    }
    return chunks;
  };

  const chunkedRows = getChunkedRows();

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 max-w-5xl mx-auto">
      <style>{`
        @media screen {
          .hidden-on-web, .print-only {
            display: none !important;
          }
        }
        @media print {
          body {
            visibility: hidden !important;
            background: #ffffff !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .no-print {
            display: none !important;
          }
          .print-only {
            display: block !important;
            color: #000000 !important;
            font-size: 11px !important;
            line-height: 1.4 !important;
          }
          .print-border-bottom {
            border-bottom: 1.5px solid #000000 !important;
          }
          .print-spacer {
            display: table-row !important;
            height: 10mm !important;
            border-top: hidden !important;
            border-left: hidden !important;
            border-right: hidden !important;
          }
          #print-area-wrapper {
            visibility: visible !important;
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 4mm 8mm !important;
            border: none !important;
            box-shadow: none !important;
            background: #ffffff !important;
            box-sizing: border-box !important;
          }
          #print-area-wrapper * {
            visibility: visible !important;
          }
          html, body {
            height: auto !important;
            overflow: visible !important;
            position: static !important;
          }
          #print-area-wrapper > div.ba-document-box {
            width: 100% !important;
            min-height: unset !important;
            border: none !important;
            box-shadow: none !important;
            margin: 0 auto !important;
            display: block !important;
            box-sizing: border-box !important;
          }
          #print-area-wrapper > div.ba-footer {
            width: 100% !important;
            border-top: 1.2px solid #000000 !important;
            margin: 4px auto 0 !important;
          }
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            color-adjust: exact !important;
          }
          table {
            width: 100% !important;
            border-collapse: collapse !important;
            font-size: 11px !important;
          }
          th {
            background-color: #ffc000 !important;
            color: #000000 !important;
            font-weight: bold !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          td, th {
            padding: 4px 6px !important;
            color: #000000 !important;
          }
          @page {
            size: A4 portrait;
            margin: 4mm 6mm;
          }
        }
      `}</style>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5 mb-6">
        <div>
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <FileText className="text-teal-600" size={24} />
            Berita Acara Inventarisasi Equipment SAP
          </h2>
          <p className="text-sm text-slate-500 mt-1">Preview & Cetak Berita Acara per Unit</p>
        </div>
        {baData && syncState !== 'idle' && (
          <div className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full bg-slate-50 border border-slate-200 self-start md:self-auto">
            {syncState === 'saving' && (
              <>
                <Loader2 size={13} className="animate-spin text-blue-600" />
                <span className="text-blue-700">Menyimpan...</span>
              </>
            )}
            {syncState === 'saved' && (
              <>
                <CheckCircle2 size={13} className="text-emerald-600" />
                <span className="text-emerald-700">Tersimpan</span>
              </>
            )}
            {syncState === 'error' && (
              <>
                <AlertTriangle size={13} className="text-amber-600" />
                <span className="text-amber-700">Belum tersinkron</span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3 bg-slate-50 p-4 rounded-xl mb-6">
        <div className="flex items-center gap-2 flex-1 min-w-[280px]">
          <span className="text-sm font-semibold text-slate-600 whitespace-nowrap">
            Pilih Unit:
          </span>
          <select
            value={selectedUnit}
            onChange={(e) => {
              setSelectedUnit(e.target.value);
              try { localStorage.setItem('ba_selected_unit', e.target.value); } catch (_e) {}
            }}
            disabled={isRestricted}
            className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500 shadow-sm disabled:bg-slate-100 disabled:cursor-not-allowed"
          >
            <option value="">-- Pilih Unit/Kebun --</option>
            {BA_UNIT_GROUPS.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.options.map((opt) => (
                  <option key={opt.plantCode} value={opt.value}>{opt.label}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        {!isUserRole && (
          <button
            onClick={() => handleLoad(selectedUnit)}
            disabled={loading}
            className="bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm px-4 py-2 rounded-lg transition-colors flex items-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
          >
            {loading ? <RefreshCw className="animate-spin" size={16} /> : <RefreshCw size={16} />}
            Muat Data
          </button>
        )}

        {isUserRole && loading && (
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-800 bg-blue-50 border border-blue-200 px-3 py-2 rounded-lg">
            <RefreshCw className="animate-spin text-blue-700" size={14} aria-hidden="true" />
            <span>Memuat data unit otomatis...</span>
          </div>
        )}

        <button
          type="button"
          onClick={() => window.print()}
          disabled={!baData}
          className="bg-[#064e3b] hover:bg-[#047857] text-white font-medium text-sm px-4 py-2 rounded-lg transition-colors flex items-center gap-2 shadow-sm disabled:opacity-50"
        >
          <Printer size={16} aria-hidden="true" />
          Cetak / PDF
        </button>

        {baData && (
          <button
            onClick={() => { setShowUploadModal(true); setUploadStatus(null); setUploadMessage(''); setUploadFile(null); setUploadNotes(''); }}
            className="bg-purple-600 hover:bg-purple-700 text-white font-medium text-sm px-4 py-2 rounded-lg transition-colors flex items-center gap-2 shadow-sm"
          >
            <Upload size={16} />
            Upload PDF ke Drive
          </button>
        )}
      </div>

      {/* Upload PDF Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-purple-100 rounded-xl flex items-center justify-center">
                  <FileUp size={20} className="text-purple-600" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 text-base">Upload PDF ke Google Drive</h3>
                  <p className="text-xs text-slate-500">Unit: <span className="font-semibold text-purple-600">{baData?.plantCode}</span></p>
                </div>
              </div>
              <button onClick={() => setShowUploadModal(false)} className="text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg p-1.5 transition-colors">
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Nama File Otomatis</p>
                <p className="font-mono text-sm font-bold text-purple-700">{baData ? getAutoFileName(baData.plantCode, baData.unitName) : ''}</p>
                <p className="text-xs text-slate-400 mt-1">Format: KodeUnit_NamaUnit_YYYYMMDDHHmmss.pdf</p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Pilih File PDF *</label>
                <label className="flex items-center gap-3 cursor-pointer border-2 border-dashed border-slate-300 hover:border-purple-400 rounded-xl p-4 transition-colors group">
                  <Upload size={20} className="text-slate-400 group-hover:text-purple-500 transition-colors" />
                  <div className="flex-1 min-w-0">
                    {uploadFile
                      ? <p className="text-sm font-medium text-slate-700 truncate">{uploadFile.name}</p>
                      : <p className="text-sm text-slate-400">Klik untuk memilih file PDF...</p>}
                  </div>
                  <input type="file" accept=".pdf,application/pdf" onChange={handleFileChange} className="hidden" />
                </label>
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex gap-3 text-amber-800">
                <AlertTriangle size={20} className="shrink-0 text-amber-600" />
                <p className="text-sm leading-relaxed">
                  <span className="font-semibold block mb-0.5">Perhatian</span>
                  Pastikan Berita Acara Equipment yang diupload telah memiliki Tanda tangan dan Cap yang lengkap
                </p>
              </div>

              {uploadStatus === 'success' && (
                <div className="flex items-center gap-2.5 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl p-3.5">
                  <CheckCircle2 size={18} className="shrink-0" />
                  <div>
                    <p className="text-sm font-semibold">{uploadMessage}</p>
                    <p className="text-xs mt-0.5">Folder Drive unit akan terbuka di tab baru.</p>
                  </div>
                </div>
              )}
              {uploadStatus === 'error' && (
                <div className="flex items-center gap-2.5 bg-red-50 border border-red-200 text-red-700 rounded-xl p-3.5">
                  <AlertTriangle size={18} className="shrink-0" />
                  <p className="text-sm">{uploadMessage}</p>
                </div>
              )}
            </div>

            <div className="flex gap-3 px-6 pb-6">
              <button
                onClick={() => setShowUploadModal(false)}
                className="flex-1 px-4 py-2.5 text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
              >
                Tutup
              </button>
              <button
                onClick={handleUploadPDF}
                disabled={isUploading || !uploadFile}
                className="flex-1 px-4 py-2.5 text-sm font-medium text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                {isUploading ? <><Loader2 size={16} className="animate-spin" /> Mengupload...</> : <><Upload size={16} /> Upload Sekarang</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Info Status / Error */}
      {statusMsg && !error && (
        <div className={`text-xs font-medium mb-4 pl-1 flex items-center gap-1.5 ${syncState === 'error' ? 'text-amber-800' : 'text-blue-700'}`}>
          {syncState === 'error' && <AlertTriangle size={14} aria-hidden="true" />}
          <span>{statusMsg}</span>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl flex items-start gap-3 mb-6 shadow-sm">
          <AlertTriangle className="shrink-0 mt-0.5" size={18} />
          <div>
            <p className="font-semibold text-sm">Gagal memuat Berita Acara:</p>
            <p className="text-xs mt-1">{error}</p>
          </div>
        </div>
      )}

      {/* BA Preview Area */}
      <div id="print-area-wrapper" className="bg-[#f1f5f9] p-4 sm:p-8 rounded-xl border border-slate-200 overflow-x-auto">
        {baData ? (
          <>
            <div
              key={baData.plantCode}
              className="ba-document-box"
              style={{
                fontFamily: 'Arial, Helvetica, sans-serif',
                fontSize: '13px',
                lineHeight: '1.6',
                color: '#000000',
                border: 'none',
                padding: '0',
                backgroundColor: '#ffffff',
                width: '800px',
                minHeight: '1030px',
                display: 'flex',
                flexDirection: 'column',
                margin: '0 auto',
                boxSizing: 'border-box',
              }}
            >
              {/* Header Title Box */}
              <div
                style={{
                  textAlign: 'center',
                  borderTop: '2.2px solid #000000',
                  borderLeft: '2.2px solid #000000',
                  borderRight: '2.2px solid #000000',
                  borderBottom: '1.5px solid #000000',
                  padding: '12px 16px',
                  fontWeight: 'bold',
                  backgroundColor: '#ffffff',
                  margin: '0',
                  boxSizing: 'border-box',
                }}
              >
                <div style={{ fontSize: '15px', textDecoration: 'underline', textTransform: 'uppercase', marginBottom: '4px', letterSpacing: '0.5px' }}>
                  {baData.titleBA || 'BERITA ACARA INVENTARISASI EQUIPMENT SAP'}
                </div>
                <div style={{ fontSize: '13px', fontWeight: 'bold', display: 'flex', justifyContent: 'center' }}>
                  <div
                    contentEditable suppressContentEditableWarning
                    onInput={(e) => handleUnitDraftInput('nomorBA', e.currentTarget.innerText)}
                    onBlur={(e) => handleAutoSaveUnit('nomorBA', e.currentTarget.innerText)}
                    className="hover:bg-slate-50 transition-colors cursor-text min-w-[200px]"
                    style={{ outline: 'none', borderBottom: '1px solid transparent' }}
                  >{baData.nomorBA.replace(/&nbsp;/g, ' ')}</div>
                </div>
              </div>

              {/* Perihal Box */}
              <div style={{ borderLeft: '2.2px solid #000000', borderRight: '2.2px solid #000000', borderBottom: '1.5px solid #000000', padding: '10px 16px', fontWeight: 'bold', textAlign: 'left', margin: '0', boxSizing: 'border-box' }}>
                Perihal : <span
                  contentEditable suppressContentEditableWarning
                  onInput={(e) => handleUnitDraftInput('perihal', 'Equipment Aktif Di Unit ' + e.currentTarget.innerText)}
                  onBlur={(e) => handleAutoSaveUnit('perihal', 'Equipment Aktif Di Unit ' + e.currentTarget.innerText)}
                  className="hover:bg-slate-50 transition-colors cursor-text inline-block min-w-[200px]"
                  style={{ outline: 'none', borderBottom: '1px solid transparent' }}
                >{baData.perihal.replace(/^Equipment Aktif Di Unit\s*/i, '').trim()}</span>
              </div>

              {/* Pembukaan Box */}
              <div style={{ borderLeft: '2.2px solid #000000', borderRight: '2.2px solid #000000', borderBottom: '1.5px solid #000000', padding: '16px', textAlign: 'justify', margin: '0', boxSizing: 'border-box' }}>
                {baData.pembukaan}
              </div>

              {/* Equipment Tables (Chunked for pagination) */}
              {chunkedRows.length > 0 ? (
                chunkedRows.map((chunk, chunkIdx) => (
                  <div key={chunkIdx} style={{ pageBreakInside: 'avoid', pageBreakBefore: chunkIdx > 0 ? 'always' : 'auto' }} className={`table-wrapper ${chunkIdx > 0 ? 'pt-0 print:pt-0' : ''}`}>
                    <table
                      style={{
                        width: '100%',
                        tableLayout: 'fixed',
                        borderCollapse: 'collapse',
                        fontSize: '12px',
                        margin: '0',
                        borderLeft: '2.2px solid #000000',
                        borderRight: '2.2px solid #000000',
                        borderTop: chunkIdx > 0 ? '2.2px solid #000000' : 'none',
                        borderBottom: (chunkIdx < chunkedRows.length - 1) ? '2.2px solid #000000' : '1.5px solid #000000',
                        boxSizing: 'border-box',
                      }}
                    >
                      <colgroup>
                        <col style={{ width: '45px' }} />
                        <col style={{ width: 'auto' }} />
                        <col style={{ width: '125px' }} />
                        <col style={{ width: '110px' }} />
                        <col style={{ width: '100px' }} />
                        <col style={{ width: '100px' }} />
                      </colgroup>
                      <thead className={chunkIdx > 0 ? 'hidden-on-web' : ''}>
                        <tr style={{ backgroundColor: '#ffc000', fontWeight: 'bold', color: '#000000' }}>
                          <th className="text-center" style={{ border: '1px solid #000000', borderTop: '1.5px solid #000000', borderLeft: 'none', padding: '8px', textAlign: 'center', width: '45px', verticalAlign: 'middle' }}>No</th>
                          <th className="text-center" style={{ border: '1px solid #000000', borderTop: '1.5px solid #000000', padding: '8px', textAlign: 'center', verticalAlign: 'middle' }}>Nama Equipment</th>
                          <th className="text-center" style={{ border: '1px solid #000000', borderTop: '1.5px solid #000000', padding: '8px', textAlign: 'center', width: '125px', verticalAlign: 'middle' }}>No Equipment</th>
                          <th className="text-center" style={{ border: '1px solid #000000', borderTop: '1.5px solid #000000', padding: '8px', textAlign: 'center', width: '110px', verticalAlign: 'middle' }}>Cost Center</th>
                          <th className="text-center" style={{ border: '1px solid #000000', borderTop: '1.5px solid #000000', padding: '8px', textAlign: 'center', width: '100px', verticalAlign: 'middle' }}>Status Kendaraan</th>
                          <th className="text-center" style={{ border: '1px solid #000000', borderTop: '1.5px solid #000000', borderRight: 'none', padding: '8px', textAlign: 'center', width: '100px', verticalAlign: 'middle' }}>Kepemilikan</th>
                        </tr>
                      </thead>
                      <tbody>
                        {chunk.map((eq, innerIdx) => {
                          const idx = chunkIdx === 0 ? innerIdx : 30 + (chunkIdx - 1) * 40 + innerIdx;
                          return (
                            <tr key={eq.id || idx}>
                              <td style={{ border: '1px solid #000000', borderLeft: 'none', padding: '4px 6px', textAlign: 'center', verticalAlign: 'middle' }}>
                                <div className="no-print">
                                  <input
                                    type="text"
                                    value={eq.no}
                                    onChange={(e) => handleRowFieldChange(idx, 'no', e.target.value)}
                                    onBlur={handleFlushCurrentDoc}
                                    className="w-full text-center bg-transparent border border-transparent hover:border-slate-300 rounded px-1 py-0.5 text-xs focus:outline-none focus:border-teal-500 transition-colors"
                                  />
                                </div>
                                <span className="print-only font-medium" style={{ textAlign: 'center' }}>{eq.no}</span>
                              </td>
                              <td style={{ border: '1px solid #000000', padding: '4px 6px', verticalAlign: 'middle', textAlign: 'left' }}>
                                <div className="no-print">
                                  <input
                                    type="text"
                                    value={eq.name}
                                    onChange={(e) => handleRowFieldChange(idx, 'name', e.target.value)}
                                    onBlur={handleFlushCurrentDoc}
                                    className="w-full text-left bg-transparent border border-transparent hover:border-slate-300 rounded px-1 py-0.5 text-xs focus:outline-none focus:border-teal-500 transition-colors"
                                  />
                                </div>
                                <span className="print-only" style={{ textAlign: 'left' }}>{eq.name}</span>
                              </td>
                              <td style={{ border: '1px solid #000000', padding: '4px 6px', textAlign: 'center', verticalAlign: 'middle' }}>
                                <div className="no-print">
                                  <input
                                    type="text"
                                    value={eq.noEq}
                                    onChange={(e) => handleRowFieldChange(idx, 'noEq', e.target.value)}
                                    onBlur={handleFlushCurrentDoc}
                                    className="w-full text-center bg-transparent border border-transparent hover:border-slate-300 rounded px-1 py-0.5 text-xs focus:outline-none focus:border-teal-500 transition-colors"
                                  />
                                </div>
                                <span className="print-only" style={{ textAlign: 'center' }}>{eq.noEq}</span>
                              </td>
                              <td style={{ border: '1px solid #000000', padding: '4px 6px', textAlign: 'center', verticalAlign: 'middle' }}>
                                <div className="no-print">
                                  <input
                                    type="text"
                                    value={eq.cc}
                                    onChange={(e) => handleRowFieldChange(idx, 'cc', e.target.value)}
                                    onBlur={handleFlushCurrentDoc}
                                    className="w-full text-center bg-transparent border border-transparent hover:border-slate-300 rounded px-1 py-0.5 text-xs focus:outline-none focus:border-teal-500 transition-colors"
                                  />
                                </div>
                                <span className="print-only" style={{ textAlign: 'center' }}>{eq.cc}</span>
                              </td>
                              <td style={{ border: '1px solid #000000', padding: '4px 6px', textAlign: 'center', verticalAlign: 'middle' }}>
                                <div className="no-print">
                                  <select
                                    value={eq.status || ''}
                                    onChange={(e) => handleRowFieldChange(idx, 'status', e.target.value, true)}
                                    className="w-full text-center bg-transparent border border-transparent hover:border-slate-300 rounded px-1 py-0.5 text-xs focus:outline-none focus:border-teal-500 transition-colors cursor-pointer appearance-none"
                                    style={{ textAlignLast: 'center' }}
                                  >
                                    <option value="">-</option>
                                    <option value="Baik">Baik</option>
                                    <option value="Rusak">Rusak</option>
                                  </select>
                                </div>
                                <span className="print-only" style={{ textAlign: 'center' }}>{eq.status || '-'}</span>
                              </td>
                              <td style={{ border: '1px solid #000000', borderRight: 'none', padding: '4px 6px', textAlign: 'center', verticalAlign: 'middle' }}>
                                <div className="no-print flex items-center gap-1">
                                  <select
                                    value={eq.kepemilikan || ''}
                                    onChange={(e) => handleRowFieldChange(idx, 'kepemilikan', e.target.value, true)}
                                    className="w-full text-center bg-transparent border border-transparent hover:border-slate-300 rounded px-1 py-0.5 text-xs focus:outline-none focus:border-teal-500 transition-colors cursor-pointer appearance-none"
                                    style={{ textAlignLast: 'center' }}
                                  >
                                    <option value="">-</option>
                                    <option value="Sewa">Sewa</option>
                                    <option value="Perusahaan">Perusahaan</option>
                                  </select>
                                  <button
                                    onClick={() => handleDeleteRow(idx)}
                                    className="no-print p-0.5 text-slate-400 hover:text-red-500 rounded bg-white hover:bg-red-50 ml-1 flex-shrink-0 transition-colors"
                                    title="Hapus baris"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                                <span className="print-only" style={{ textAlign: 'center' }}>{eq.kepemilikan || '-'}</span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ))
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', margin: '0', borderLeft: '2.2px solid #000000', borderRight: '2.2px solid #000000', borderBottom: '1.5px solid #000000' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#ffc000', fontWeight: 'bold', color: '#000000' }}>
                      <th className="text-center" style={{ border: '1px solid #000000', borderTop: '1.5px solid #000000', borderLeft: 'none', padding: '8px', textAlign: 'center', width: '45px', verticalAlign: 'middle' }}>No</th>
                      <th className="text-center" style={{ border: '1px solid #000000', borderTop: '1.5px solid #000000', padding: '8px', textAlign: 'center', verticalAlign: 'middle' }}>Nama Equipment</th>
                      <th className="text-center" style={{ border: '1px solid #000000', borderTop: '1.5px solid #000000', padding: '8px', textAlign: 'center', width: '125px', verticalAlign: 'middle' }}>No Equipment</th>
                      <th className="text-center" style={{ border: '1px solid #000000', borderTop: '1.5px solid #000000', padding: '8px', textAlign: 'center', width: '110px', verticalAlign: 'middle' }}>Cost Center</th>
                      <th className="text-center" style={{ border: '1px solid #000000', borderTop: '1.5px solid #000000', padding: '8px', textAlign: 'center', width: '100px', verticalAlign: 'middle' }}>Status Kendaraan</th>
                      <th className="text-center" style={{ border: '1px solid #000000', borderTop: '1.5px solid #000000', borderRight: 'none', padding: '8px', textAlign: 'center', width: '100px', verticalAlign: 'middle' }}>Kepemilikan</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td colSpan="6" style={{ border: '1px solid #000000', borderLeft: 'none', borderRight: 'none', padding: '20px', textAlign: 'center', color: '#888888' }}>
                        Tidak ada data equipment.
                      </td>
                    </tr>
                  </tbody>
                </table>
              )}

              {/* Add Row button */}
              <div
                className="no-print"
                style={{
                  borderLeft: '2.2px solid #000000',
                  borderRight: '2.2px solid #000000',
                  borderBottom: '1.5px solid #000000',
                  padding: '6px 12px',
                  backgroundColor: '#f8fafc',
                  margin: '0',
                  boxSizing: 'border-box',
                }}
              >
                <button
                  onClick={handleAddRow}
                  className="flex items-center gap-1.5 text-xs text-teal-600 hover:text-teal-800 font-semibold hover:bg-teal-50 px-3 py-1.5 rounded-lg transition-colors border border-dashed border-teal-300 hover:border-teal-500 w-full justify-center bg-white shadow-sm"
                >
                  <span className="text-base leading-none">+</span> Tambah Baris
                </button>
              </div>

              {/* Penutup Box */}
              <div
                contentEditable
                suppressContentEditableWarning
                onInput={(e) => handleUnitDraftInput('penutup', e.currentTarget.innerHTML)}
                onBlur={(e) => handleAutoSaveUnit('penutup', e.currentTarget.innerHTML)}
                dangerouslySetInnerHTML={{ __html: baData.penutup }}
                className="hover:bg-slate-50 transition-colors cursor-text"
                style={{
                  borderLeft: '2.2px solid #000000',
                  borderRight: '2.2px solid #000000',
                  borderBottom: '1.5px solid #000000',
                  padding: '16px',
                  textAlign: 'justify',
                  margin: '0',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />

              {/* Spacer before signatures */}
              <div style={{
                flex: 1,
                minHeight: '25px',
                borderLeft: '2.2px solid #000000',
                borderRight: '2.2px solid #000000',
                margin: '0',
                boxSizing: 'border-box',
              }} />

              {/* Signatures Block */}
              <div style={{
                borderLeft: '2.2px solid #000000',
                borderRight: '2.2px solid #000000',
                borderBottom: '2.2px solid #000000',
                padding: '0 30px 30px 30px',
                marginTop: '0',
                marginBottom: '0',
                boxSizing: 'border-box',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-around', textAlign: 'center', width: '100%' }}>
                  <div style={{ minWidth: '220px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', height: '140px' }}>
                    <div>
                      <div
                        contentEditable suppressContentEditableWarning
                        onInput={(e) => handleUnitDraftInput('sigBuat', e.currentTarget.innerText)}
                        onBlur={(e) => handleAutoSaveUnit('sigBuat', e.currentTarget.innerText)}
                        className="hover:bg-slate-50 transition-colors cursor-text"
                        style={{ fontWeight: 'bold', fontSize: '13px', outline: 'none', minWidth: '100px' }}
                      >{baData.sigBuat}</div>
                      <div
                        contentEditable suppressContentEditableWarning
                        onInput={(e) => handleUnitDraftInput('jabatanBuat', e.currentTarget.innerText)}
                        onBlur={(e) => handleAutoSaveUnit('jabatanBuat', e.currentTarget.innerText)}
                        className="hover:bg-slate-50 transition-colors cursor-text"
                        style={{ fontWeight: 'bold', fontSize: '13px', outline: 'none', minWidth: '100px' }}
                      >{baData.jabatanBuat}</div>
                    </div>
                    <div
                      contentEditable suppressContentEditableWarning
                      onInput={(e) => handleUnitDraftInput('namaBuat', e.currentTarget.innerText)}
                      onBlur={(e) => handleAutoSaveUnit('namaBuat', e.currentTarget.innerText)}
                      className="hover:bg-slate-50 transition-colors cursor-text"
                      style={{ width: '180px', fontWeight: 'bold', fontSize: '13px', paddingBottom: '2px', outline: 'none', borderBottom: '1px solid transparent' }}
                    >{baData.namaBuat}</div>
                  </div>
                  <div style={{ minWidth: '220px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', height: '140px' }}>
                    <div>
                      <div
                        contentEditable suppressContentEditableWarning
                        onInput={(e) => handleUnitDraftInput('sigKetahui', e.currentTarget.innerText)}
                        onBlur={(e) => handleAutoSaveUnit('sigKetahui', e.currentTarget.innerText)}
                        className="hover:bg-slate-50 transition-colors cursor-text"
                        style={{ fontWeight: 'bold', fontSize: '13px', outline: 'none', minWidth: '100px' }}
                      >{baData.sigKetahui}</div>
                      <div
                        contentEditable suppressContentEditableWarning
                        onInput={(e) => handleUnitDraftInput('jabatanKetahui', e.currentTarget.innerText)}
                        onBlur={(e) => handleAutoSaveUnit('jabatanKetahui', e.currentTarget.innerText)}
                        className="hover:bg-slate-50 transition-colors cursor-text"
                        style={{ fontWeight: 'bold', fontSize: '13px', outline: 'none', minWidth: '100px' }}
                      >{baData.jabatanKetahui}</div>
                    </div>
                    <div
                      contentEditable suppressContentEditableWarning
                      onInput={(e) => handleUnitDraftInput('namaKetahui', e.currentTarget.innerText)}
                      onBlur={(e) => handleAutoSaveUnit('namaKetahui', e.currentTarget.innerText)}
                      className="hover:bg-slate-50 transition-colors cursor-text"
                      style={{ width: '180px', fontWeight: 'bold', fontSize: '13px', paddingBottom: '2px', outline: 'none', borderBottom: '1px solid transparent' }}
                    >{baData.namaKetahui}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer inside print wrapper */}
            <div className="ba-footer" style={{
              fontFamily: 'Arial, Helvetica, sans-serif',
              fontSize: '11px',
              color: '#002060',
              fontWeight: 'bold',
              width: '800px',
              margin: '15px auto 0',
              padding: '10px 0 0 2px',
              textAlign: 'left',
              borderTop: '1.2px solid #000000',
              boxSizing: 'border-box',
            }}>
              <span style={{ color: '#00b0f0' }}>AKHLAK</span>-Amanah, Kompeten, Harmonis, Loyal, Adaptif, Kolaboratif-PTPN XIII Bangkit
            </div>
          </>
        ) : (
          <div className="text-center py-20 text-slate-400 bg-white rounded-xl border border-dashed border-slate-200">
            <FileText size={48} className="mx-auto text-slate-300 mb-3" />
            <p className="text-sm">
              {loading ? (
                <span className="flex items-center justify-center gap-2 text-teal-600 font-semibold">
                  <RefreshCw className="animate-spin" size={16} /> Memuat data Berita Acara...
                </span>
              ) : isUserRole ? (
                'Memuat data Berita Acara unit Anda...'
              ) : (
                <>Pilih unit dan klik <strong>Muat Data</strong> untuk menampilkan Berita Acara</>
              )}
            </p>
          </div>
        )}
      </div>

      {/* Upload History Section */}
      {baData && (
        <div className="mt-8 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50">
            <div className="flex items-center gap-2">
              <FolderOpen size={18} className="text-purple-600" />
              <h3 className="font-bold text-slate-800 text-sm">Riwayat Upload PDF</h3>
              <span className="text-xs text-slate-500">(Unit {baData.plantCode})</span>
            </div>
            <button
              onClick={() => loadUploadHistory(baData.plantCode)}
              className="text-xs text-slate-500 hover:text-slate-700 flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-slate-200 transition-colors"
            >
              <RefreshCw size={12} /> Refresh
            </button>
          </div>

          {loadingHistory ? (
            <div className="flex items-center justify-center py-10 gap-2 text-slate-400">
              <Loader2 size={18} className="animate-spin" />
              <span className="text-sm">Memuat riwayat...</span>
            </div>
          ) : uploadHistory.length === 0 ? (
            <div className="text-center py-10 text-slate-400">
              <FileText size={36} className="mx-auto mb-2 text-slate-300" />
              <p className="text-sm">Belum ada file yang diupload untuk unit ini.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100">
                    <th className="text-center px-5 py-3 text-xs font-bold text-slate-600 uppercase tracking-wide">Nama File</th>
                    <th className="text-center px-5 py-3 text-xs font-bold text-slate-600 uppercase tracking-wide">Catatan</th>
                    <th className="text-center px-5 py-3 text-xs font-bold text-slate-600 uppercase tracking-wide">Diupload Oleh</th>
                    <th className="text-center px-5 py-3 text-xs font-bold text-slate-600 uppercase tracking-wide">Waktu Upload</th>
                    <th className="text-center px-5 py-3 text-xs font-bold text-slate-600 uppercase tracking-wide">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {uploadHistory.map((record) => (
                    <tr key={record.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-5 py-3">
                        {record.drive_folder_url ? (
                          <a
                            href={record.drive_folder_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2 text-purple-700 hover:text-purple-900 font-medium group"
                          >
                            <FileText size={15} className="shrink-0" />
                            <span className="truncate max-w-[200px]">{record.file_name}</span>
                            <ExternalLink size={12} className="opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                          </a>
                        ) : (
                          <span className="flex items-center gap-2 text-slate-600 font-medium">
                            <FileText size={15} />
                            {record.file_name}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-slate-500 text-xs max-w-[200px] truncate">
                        {record.notes || <span className="text-slate-300 italic">-</span>}
                      </td>
                      <td className="px-5 py-3 text-slate-600 text-xs">{record.uploaded_by}</td>
                      <td className="px-5 py-3 text-slate-500 text-xs">
                        <div className="flex items-center gap-1.5">
                          <Clock size={12} />
                          {new Date(record.uploaded_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          {record.drive_folder_url && (
                            <a
                              href={record.drive_folder_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Buka Folder Drive"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-purple-600 hover:bg-purple-50 transition-colors"
                            >
                              <FolderOpen size={15} />
                            </a>
                          )}
                          {isAdmin ? (
                            <button
                              onClick={() => handleDeleteUpload(record.id)}
                              disabled={isDeletingId === record.id}
                              title="Hapus Riwayat"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
                            >
                              {isDeletingId === record.id ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                            </button>
                          ) : (
                            <span title="Hanya Admin yang dapat menghapus" className="p-1.5 text-slate-200 cursor-not-allowed">
                              <Trash2 size={15} />
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
