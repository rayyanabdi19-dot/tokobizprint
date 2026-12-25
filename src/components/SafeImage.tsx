import { useEffect, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { isSafeDisplayImageUrl } from '../lib/imageUtils';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  priority?: boolean;
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackLabel,
  priority = false,
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || !isSafeDisplayImageUrl(src) || failed) {
    return (
      <div
        className={`bg-gradient-to-br from-secondary via-surface-muted to-outline/50 flex flex-col items-center justify-center text-on-surface-muted p-6 text-center gap-2 ${className}`}
        role="img"
        aria-label={alt}
      >
        <ImageIcon className="w-7 h-7 opacity-60" aria-hidden="true" />
        {fallbackLabel && (
          <span className="text-xs font-medium text-on-surface-muted line-clamp-2 max-w-[180px]">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src.trim()}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
