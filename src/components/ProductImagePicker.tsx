import { ChangeEvent, useRef, useState } from 'react';
import { AlertCircle, ImagePlus, Trash2 } from 'lucide-react';
import { formatImageBytes, resizeAndCompressImage } from '../lib/imageUtils';
import { SafeImage } from './SafeImage';

interface PresetItem {
  label: string;
  url: string;
}

interface ProductImagePickerProps {
  label?: string;
  value: string;
  onChange: (nextUrl: string) => void;
  presets?: PresetItem[];
  fallbackLabel?: string;
}

export function ProductImagePicker({
  label = 'Foto Produk',
  value,
  onChange,
  presets = [],
  fallbackLabel = 'Produk',
}: ProductImagePickerProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [processing, setProcessing] = useState(false);
  const [info, setInfo] = useState('');
  const [error, setError] = useState('');

  const isDataUrl = value.trim().startsWith('data:');

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setInfo('');
    setProcessing(true);
    try {
      const result = await resizeAndCompressImage(file, {
        maxWidth: 800,
        maxHeight: 800,
        maxBytes: 120_000,
        mode: 'contain',
        initialQuality: 0.84,
      });
      if (result.dataUrl.length > 175_000) {
        setError('Ukuran foto masih terlalu besar setelah kompresi. Pilih foto yang lebih ringan.');
        return;
      }
      onChange(result.dataUrl);
      setInfo(
        `Dari galeri: ${formatImageBytes(result.originalBytes)} → ${formatImageBytes(
          result.compressedBytes
        )} (${result.width}×${result.height} px)`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat gambar dari galeri.');
    } finally {
      setProcessing(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="md:col-span-2 flex flex-col sm:flex-row gap-4 items-start pt-1">
      <div className="w-28 h-28 rounded-xl overflow-hidden bg-secondary border border-outline shrink-0 flex items-center justify-center p-1">
        <SafeImage
          src={value}
          alt={`Pratinjau ${label}`}
          fallbackLabel={fallbackLabel}
          className="w-full h-full object-contain rounded-lg"
        />
      </div>

      <div className="flex-1 w-full flex flex-col gap-2.5 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-on-surface">{label}</span>
          {isDataUrl && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                setInfo('');
                setError('');
              }}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-error hover:underline cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Hapus foto galeri</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={(e) => void handleFileChange(e)}
            className="sr-only"
          />
          <button
            type="button"
            disabled={processing}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 px-4 min-h-[38px] rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold hover:bg-brand-orange-hover disabled:opacity-60 whitespace-nowrap cursor-pointer active:scale-[0.98] transition-all"
          >
            <ImagePlus className="w-4 h-4" aria-hidden="true" />
            <span>{processing ? 'Memproses gambar...' : 'Pilih dari Galeri'}</span>
          </button>
          <span className="text-[11px] text-on-surface-muted">
            JPG, PNG, WebP (otomatis disesuaikan tanpa terpotong)
          </span>
        </div>

        {info && (
          <p className="text-[11px] font-medium text-success" role="status">
            {info}
          </p>
        )}

        {error && (
          <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-error" role="alert">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}

        {presets.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {presets.map((preset) => (
              <button
                key={preset.url}
                type="button"
                onClick={() => {
                  onChange(preset.url);
                  setInfo('');
                  setError('');
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                  value === preset.url
                    ? 'border-brand-orange bg-primary-container text-on-primary-container'
                    : 'border-outline bg-surface text-on-surface-muted hover:text-on-surface'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        )}

        <input
          type="text"
          value={isDataUrl ? '' : value}
          onChange={(e) => {
            onChange(e.target.value);
            setInfo('');
            setError('');
          }}
          placeholder={
            isDataUrl
              ? 'Foto dari galeri aktif (ketik URL https://... jika ingin mengganti)'
              : 'Atau tempel URL gambar (https://...)'
          }
          className="w-full px-3.5 py-2 rounded-lg border border-outline-strong bg-surface text-on-surface font-mono text-xs focus:border-ink focus:outline-none"
        />
      </div>
    </div>
  );
}
