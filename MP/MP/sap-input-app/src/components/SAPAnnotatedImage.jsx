import { useState, useEffect, useRef } from 'react';
import { Maximize2, Eye, EyeOff, Image as ImageIcon, AlertCircle, RotateCcw } from 'lucide-react';
import { getImageAnnotation } from '../data/sapImageAnnotations';
import SapAnnotationLayer from './SapAnnotationLayer';

/**
 * SAPAnnotatedImage
 * -------------------------------------------------------------
 * Menampilkan tangkapan layar SAP GUI dengan anotasi kotak penanda merah,
 * panah merah, dan kotak keterangan merah persis standar tutorial teknis SAP.
 *
 * Geometri anotasi dihitung dalam piksel gambar asli (naturalWidth/Height)
 * sehingga tidak pernah meleset walau ukuran tampilan berubah.
 */
export default function SAPAnnotatedImage({
  image,
  alt = 'Tangkapan Layar SAP',
  caption = '',
  onZoom = null,
  defaultShowAnnotations = true,
  className = ''
}) {
  const [showAnnotations, setShowAnnotations] = useState(defaultShowAnnotations);
  const [natural, setNatural] = useState(null);
  const [imgError, setImgError] = useState(false);
  const [retryTick, setRetryTick] = useState(0);
  const imgRef = useRef(null);

  const annotations = getImageAnnotation(image);
  const hasAnnotations = Array.isArray(annotations) && annotations.length > 0;
  const activeNatural = natural && natural.src === image ? natural : null;

  useEffect(() => {
    setImgError(false);
    const el = imgRef.current;
    if (!el) return;
    const read = () => {
      if (el.complete && el.naturalWidth && el.naturalHeight) {
        setNatural({ w: el.naturalWidth, h: el.naturalHeight, src: image });
        setImgError(false);
      }
    };
    const onError = () => {
      setImgError(true);
    };
    read();
    el.addEventListener('load', read);
    el.addEventListener('error', onError);
    return () => {
      el.removeEventListener('load', read);
      el.removeEventListener('error', onError);
    };
  }, [image, retryTick]);

  const imageSrc = retryTick > 0 ? `${image}?retry=${retryTick}` : image;
  const imgW = activeNatural?.w || 800;
  const imgH = activeNatural?.h || 520;

  const canvasContent = imgError ? (
    <div
      role="alert"
      className="w-full py-10 px-4 flex flex-col items-center justify-center gap-2 text-center bg-rose-50/60 border border-dashed border-rose-300 rounded-xl"
    >
      <AlertCircle size={20} aria-hidden="true" className="text-rose-700" />
      <p className="text-xs font-bold text-rose-900">Tangkapan layar SAP gagal dimuat</p>
      <p className="text-xs text-rose-800">Berkas gambar tidak ditemukan atau koneksi terputus ({image}).</p>
      <button
        type="button"
        onClick={() => { setImgError(false); setRetryTick((t) => t + 1); }}
        className="mt-1 inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-lg border border-rose-700 bg-white px-3 py-1.5 text-xs font-bold text-rose-900 hover:bg-rose-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-rose-700"
      >
        <RotateCcw size={13} aria-hidden="true" /> Muat ulang gambar
      </button>
    </div>
  ) : (
    <div className="relative inline-block max-w-full leading-none">
      <img
        ref={imgRef}
        src={imageSrc}
        alt={alt}
        width={imgW}
        height={imgH}
        className="w-auto h-auto max-w-full max-h-[520px] object-contain block select-none rounded-lg mx-auto"
        loading="lazy"
      />

      {showAnnotations && hasAnnotations && activeNatural && (
        <SapAnnotationLayer
          annotations={annotations}
          naturalWidth={activeNatural.w}
          naturalHeight={activeNatural.h}
          imageSrc={image}
        />
      )}

      {onZoom && (
        <div className="absolute inset-0 bg-slate-900/10 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none rounded-lg">
          <span className="bg-white/95 text-slate-900 text-xs font-bold px-3 py-1.5 rounded-lg border border-slate-200 flex items-center gap-1.5 shadow-xs">
            <Maximize2 size={13} aria-hidden="true" className="text-emerald-800" /> Klik untuk Perbesar Layar
          </span>
        </div>
      )}
    </div>
  );

  return (
    <div className={`w-full rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-xs ${className}`}>
      {onZoom && !imgError ? (
        <button
          type="button"
          onClick={() => onZoom(image)}
          aria-label={`Perbesar gambar ${caption || alt}`}
          className="w-full bg-slate-100/60 overflow-hidden flex items-center justify-center cursor-pointer group p-2 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-emerald-700"
        >
          {canvasContent}
        </button>
      ) : (
        <div className="w-full bg-slate-100/60 overflow-hidden flex items-center justify-center p-2">
          {canvasContent}
        </div>
      )}

      <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2 font-medium">
        <span className="flex items-center gap-2 min-w-0">
          <ImageIcon size={14} aria-hidden="true" className="text-slate-600 shrink-0" />
          <span className="truncate font-semibold text-slate-800">{caption || alt}</span>
        </span>

        <div className="flex items-center gap-2 shrink-0">
          {hasAnnotations && !imgError && (
            <button
              type="button"
              onClick={() => setShowAnnotations(!showAnnotations)}
              className="min-h-[44px] sm:min-h-[32px] text-slate-700 hover:text-slate-900 font-semibold flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-slate-200/70 transition-colors text-xs cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-700"
              title={showAnnotations ? 'Sembunyikan Panah & Keterangan' : 'Tampilkan Panah & Keterangan'}
            >
              {showAnnotations ? <EyeOff size={13} aria-hidden="true" className="text-rose-700" /> : <Eye size={13} aria-hidden="true" className="text-slate-600" />}
              <span>{showAnnotations ? 'Sembunyikan Panah' : 'Tampilkan Panah'}</span>
            </button>
          )}

          {onZoom && !imgError && (
            <button
              type="button"
              className="min-h-[44px] sm:min-h-[32px] text-emerald-800 hover:text-emerald-950 font-bold flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-emerald-50 cursor-pointer hover:underline text-xs focus-visible:outline-2 focus-visible:outline-emerald-700"
              onClick={() => onZoom(image)}
            >
              <Maximize2 size={13} aria-hidden="true" /> Buka Layar Penuh
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
