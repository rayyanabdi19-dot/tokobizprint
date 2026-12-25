export interface ResizedImageResult {
  dataUrl: string;
  width: number;
  height: number;
  originalBytes: number;
  compressedBytes: number;
  mimeType: string;
}

const SUPPORTED_INPUT_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Gagal membaca file gambar. Pastikan format file valid (JPG, PNG, atau WebP).'));
    };
    img.src = objectUrl;
  });
}

function estimateDataUrlBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(',');
  const base64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  return Math.round((base64.length * 3) / 4);
}

/**
 * Automatically resizes and compresses an uploaded image in the browser using Canvas.
 * - mode 'square-contain': preserves the full logo with clean transparent/white margin inside a square canvas
 * - mode 'cover': smart center-crop to exact target aspect ratio (ideal for storefront banners)
 */
export async function resizeAndCompressImage(
  file: File,
  options: {
    maxWidth: number;
    maxHeight: number;
    maxBytes: number;
    mode: 'cover' | 'contain';
    initialQuality?: number;
  }
): Promise<ResizedImageResult> {
  if (!SUPPORTED_INPUT_TYPES.has(file.type.toLowerCase())) {
    throw new Error('Format gambar belum didukung. Pilih file JPG, PNG, atau WebP.');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Ukuran file asal maksimal 12MB.');
  }

  const img = await loadImageElement(file);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) {
    throw new Error('Dimensi gambar tidak valid.');
  }

  const canvas = document.createElement('canvas');
  let targetW = options.maxWidth;
  let targetH = options.maxHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser tidak mendukung pemrosesan gambar otomatis.');
  }

  if (options.mode === 'contain') {
    const scale = Math.min(options.maxWidth / srcW, options.maxHeight / srcH, 1);
    targetW = Math.max(1, Math.round(srcW * scale));
    targetH = Math.max(1, Math.round(srcH * scale));
    canvas.width = targetW;
    canvas.height = targetH;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);
  } else {
    // Smart cover crop to match banner aspect ratio without stretching
    const targetRatio = options.maxWidth / options.maxHeight;
    const srcRatio = srcW / srcH;

    const scale = Math.min(1, Math.max(options.maxWidth / srcW, options.maxHeight / srcH));
    targetW = Math.min(options.maxWidth, Math.max(1, Math.round(srcW * scale)));
    targetH = Math.min(options.maxHeight, Math.max(1, Math.round(srcH * scale)));
    // Lock clean landscape ratio when source is large enough
    if (srcW >= 640 && srcH >= 360) {
      targetW = Math.min(options.maxWidth, srcW);
      targetH = Math.round(targetW / targetRatio);
      if (targetH > options.maxHeight) {
        targetH = options.maxHeight;
        targetW = Math.round(targetH * targetRatio);
      }
    }

    canvas.width = targetW;
    canvas.height = targetH;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    let sx = 0;
    let sy = 0;
    let sw = srcW;
    let sh = srcH;
    if (srcRatio > targetRatio) {
      sw = Math.round(srcH * targetRatio);
      sx = Math.round((srcW - sw) / 2);
    } else if (srcRatio < targetRatio) {
      sh = Math.round(srcW / targetRatio);
      sy = Math.round((srcH - sh) / 2);
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
  }

  // Prefer WebP for best sharpness/size ratio (preserves transparency for logos too)
  let mimeType = 'image/webp';
  const probe = canvas.toDataURL('image/webp', 0.8);
  if (!probe.startsWith('data:image/webp')) {
    mimeType = options.mode === 'contain' ? 'image/png' : 'image/jpeg';
  }

  let quality = options.initialQuality ?? 0.84;
  let dataUrl = canvas.toDataURL(mimeType, quality);
  let bytes = estimateDataUrlBytes(dataUrl);

  // Step down quality smoothly until within target byte budget
  while (bytes > options.maxBytes && quality > 0.42 && mimeType !== 'image/png') {
    quality = Math.max(0.42, quality - 0.08);
    dataUrl = canvas.toDataURL(mimeType, quality);
    bytes = estimateDataUrlBytes(dataUrl);
  }

  // Final dimension fallback if image is still above budget (e.g. PNG fallback on huge photo)
  if (bytes > options.maxBytes && mimeType === 'image/png') {
    mimeType = 'image/jpeg';
    quality = 0.78;
    dataUrl = canvas.toDataURL(mimeType, quality);
    bytes = estimateDataUrlBytes(dataUrl);
  }

  if (bytes > options.maxBytes) {
    // Shrink canvas by 25% and compress again
    const smaller = document.createElement('canvas');
    smaller.width = Math.max(120, Math.round(canvas.width * 0.75));
    smaller.height = Math.max(90, Math.round(canvas.height * 0.75));
    const sCtx = smaller.getContext('2d');
    if (sCtx) {
      sCtx.imageSmoothingEnabled = true;
      sCtx.imageSmoothingQuality = 'high';
      sCtx.drawImage(canvas, 0, 0, smaller.width, smaller.height);
      dataUrl = smaller.toDataURL(mimeType === 'image/png' ? 'image/jpeg' : mimeType, 0.72);
      bytes = estimateDataUrlBytes(dataUrl);
      targetW = smaller.width;
      targetH = smaller.height;
    }
  }

  return {
    dataUrl,
    width: targetW,
    height: targetH,
    originalBytes: file.size,
    compressedBytes: bytes,
    mimeType,
  };
}

export function isSafeDisplayImageUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  if (/^data:image\/(webp|jpeg|jpg|png);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatImageBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

