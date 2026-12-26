import { useEffect, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          action?: string;
          theme?: 'light' | 'dark' | 'auto';
          size?: 'normal' | 'compact' | 'flexible';
          callback?: (token: string) => void;
          'expired-callback'?: () => void;
          'error-callback'?: () => void;
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

export interface TurnstileConfig {
  loaded: boolean;
  enabled: boolean;
  siteKey: string;
}

const TURNSTILE_SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

let configPromise: Promise<{ enabled: boolean; siteKey: string }> | null = null;
let cachedConfig: { enabled: boolean; siteKey: string } | null = null;
let scriptPromise: Promise<boolean> | null = null;

function fetchTurnstileConfig(): Promise<{ enabled: boolean; siteKey: string }> {
  if (cachedConfig) return Promise.resolve(cachedConfig);
  if (!configPromise) {
    configPromise = fetch('/api/turnstile-config', { method: 'GET' })
      .then(async (res) => {
        if (!res.ok) return { enabled: false, siteKey: '' };
        const data = (await res.json()) as { enabled?: unknown; siteKey?: unknown };
        const result = {
          enabled: data.enabled === true && typeof data.siteKey === 'string' && data.siteKey.length > 0,
          siteKey: typeof data.siteKey === 'string' ? data.siteKey : '',
        };
        cachedConfig = result;
        return result;
      })
      .catch(() => {
        configPromise = null;
        return { enabled: false, siteKey: '' };
      });
  }
  return configPromise;
}

function loadTurnstileScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.turnstile) return Promise.resolve(true);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${TURNSTILE_SCRIPT_SRC}"]`
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.turnstile)), { once: true });
      existing.addEventListener('error', () => {
        scriptPromise = null;
        resolve(false);
      }, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(Boolean(window.turnstile));
    script.onerror = () => {
      scriptPromise = null;
      resolve(false);
    };
    document.head.appendChild(script);
  });

  return scriptPromise;
}

export function useTurnstileConfig(): TurnstileConfig {
  const [state, setState] = useState<TurnstileConfig>(() =>
    cachedConfig
      ? { loaded: true, ...cachedConfig }
      : { loaded: false, enabled: false, siteKey: '' }
  );

  useEffect(() => {
    let active = true;
    void fetchTurnstileConfig().then((cfg) => {
      if (active) {
        setState({ loaded: true, ...cfg });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return state;
}

export async function verifyTurnstileTokenClient(
  token: string,
  action: 'checkout' | 'payment_proof' | 'product_review'
): Promise<{ verified: boolean; error?: string }> {
  try {
    const res = await fetch('/api/verify-turnstile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 'cf-turnstile-response': token, action }),
    });
    const data = (await res.json()) as { verified?: boolean; error?: string };
    if (!res.ok || data.verified !== true) {
      return {
        verified: false,
        error: data.error || 'Verifikasi keamanan gagal. Silakan ulangi verifikasi.',
      };
    }
    return { verified: true };
  } catch {
    return {
      verified: false,
      error: 'Gagal menghubungi server verifikasi keamanan. Periksa koneksi Anda.',
    };
  }
}

interface TurnstileWidgetProps {
  siteKey: string;
  action: 'checkout' | 'payment_proof' | 'product_review';
  onTokenChange: (token: string) => void;
  resetSignal?: number;
  className?: string;
}

export function TurnstileWidget({
  siteKey,
  action,
  onTokenChange,
  resetSignal = 0,
  className = '',
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenChangeRef = useRef(onTokenChange);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    onTokenChangeRef.current = onTokenChange;
  }, [onTokenChange]);

  useEffect(() => {
    if (!siteKey) return;
    let disposed = false;

    const mountWidget = async () => {
      const ok = await loadTurnstileScript();
      if (disposed || !ok || !containerRef.current || !window.turnstile) {
        if (!disposed && !ok) setLoadError(true);
        return;
      }

      setLoadError(false);
      if (widgetIdRef.current) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // ignore
        }
        widgetIdRef.current = null;
      }

      const isDark = document.documentElement.classList.contains('dark');
      try {
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          action,
          theme: isDark ? 'dark' : 'light',
          size: 'flexible',
          callback: (token) => onTokenChangeRef.current(token),
          'expired-callback': () => onTokenChangeRef.current(''),
          'error-callback': () => onTokenChangeRef.current(''),
        });
      } catch {
        setLoadError(true);
      }
    };

    void mountWidget();

    return () => {
      disposed = true;
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // ignore
        }
        widgetIdRef.current = null;
      }
    };
  }, [siteKey, action]);

  useEffect(() => {
    if (resetSignal === 0) return;
    onTokenChangeRef.current('');
    if (widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {
        // ignore
      }
    }
  }, [resetSignal]);

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-on-surface-muted">
        <ShieldCheck className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
        <span>Verifikasi keamanan anti-bot</span>
      </div>
      {loadError ? (
        <p className="text-xs text-error">
          Widget verifikasi Cloudflare gagal dimuat. Nonaktifkan pemblokir skrip atau muat ulang halaman.
        </p>
      ) : (
        <div ref={containerRef} className="min-h-[65px] w-full" />
      )}
    </div>
  );
}
