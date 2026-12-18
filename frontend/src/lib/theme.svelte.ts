export type ColorScheme = 'light' | 'dark';

const STORAGE_KEY = 'smartnotes-color-scheme';

function getSystemScheme(): ColorScheme {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function readStoredOverride(): ColorScheme | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === 'light' || saved === 'dark' ? saved : null;
  } catch {
    return null;
  }
}

function syncDom(override: ColorScheme | null, resolved: ColorScheme): void {
  if (typeof document === 'undefined') return;
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', override ?? 'light dark');
  }
  const root = document.documentElement;
  root.classList.toggle('dark', resolved === 'dark');
  root.classList.toggle('light', resolved === 'light');
  root.style.colorScheme = resolved;
}

class ThemeStore {
  private override = $state<ColorScheme | null>(readStoredOverride());
  private system = $state<ColorScheme>(getSystemScheme());

  current = $derived<ColorScheme>(this.override ?? this.system);
  isOverridden = $derived<boolean>(this.override !== null);

  constructor() {
    syncDom(this.override, this.current);

    if (typeof window !== 'undefined') {
      const mql = window.matchMedia('(prefers-color-scheme: dark)');
      mql.addEventListener('change', (event) => {
        this.system = event.matches ? 'dark' : 'light';
        syncDom(this.override, this.current);
      });

      window.addEventListener('storage', (event) => {
        if (event.key === STORAGE_KEY) {
          this.override = readStoredOverride();
          syncDom(this.override, this.current);
        }
      });
    }
  }

  /**
   * Two-state toggle per Modern Web Guidance:
   * flips the currently rendered scheme; removes stored override if it matches system.
   */
  toggle(): void {
    const target: ColorScheme = this.current === 'dark' ? 'light' : 'dark';
    const nextOverride = target === this.system ? null : target;
    this.override = nextOverride;

    try {
      if (nextOverride === null) {
        window.localStorage.removeItem(STORAGE_KEY);
      } else {
        window.localStorage.setItem(STORAGE_KEY, nextOverride);
      }
    } catch {
      // Ignore storage errors while still applying scheme for current session.
    }

    syncDom(this.override, this.current);
  }
}

export const themeStore = new ThemeStore();
