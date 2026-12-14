import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Head from 'next/head';
import { Bricolage_Grotesque, Caveat } from 'next/font/google';
import styles from '@/components/tree-qr/tree.module.css';

const TreeScene = dynamic(() => import('@/components/tree-qr/TreeScene'), { ssr: false });
const sans = Bricolage_Grotesque({ subsets: ['latin'] });
const script = Caveat({ subsets: ['latin'], weight: '600' });
const TITLE = 'Merry QR — A Christmas tree with a hidden QR code';
const DESCRIPTION = 'Tuck a link into a Christmas tree. Tap to see it from above, scan the QR code or share the whole tree.';
const DEFAULT_LINK = 'https://www.typingmind.com/';
const MODE_KEY = 'tree-qr-mode';
const THEMES = {
  classic: { light: '#287149', dark: '#77e3af' },
  frost: { light: '#346baa', dark: '#88caff' },
  candy: { light: '#b83d70', dark: '#ffa3cb' },
};
const ORNAMENTS = { balls: 'Balls', stars: 'Stars', canes: 'Canes', mix: 'Mix' };
const paths = {
  link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  download: 'M12 3v12m0 0 4.5-4.5M12 15l-4.5-4.5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3',
  balls: 'M12 2v2m-3 3V4h6v3M12 7a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15ZM8 14a4 4 0 0 1 3-3.6',
  stars: 'M12 2l3 6.5 7.1.9-5.2 5 1.3 7-6.2-3.5-6.2 3.5 1.3-7-5.2-5 7.1-.9z',
  canes: 'M11 21a2 2 0 0 1-3.6-1.8l5-10a2 2 0 1 0-3.6-1.8L8 9a2 2 0 0 1-3.6-1.8l.8-1.6a6 6 0 1 1 10.8 5.4ZM9 16h4.5M11 12h4.5M12.5 7.5l3.5-2',
  mix: 'M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3.4-1.3 4.7-3.2M14.3 9.2C15.6 7.3 17 6 19 6h2m-3-3 3 3-3 3',
  chevron: 'M6 9l6 6 6-6',
  moon: 'M21 13a9 9 0 1 1-10-10 7 7 0 0 0 10 10ZM18 2v6m-3-3h6',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5',
  snow: 'M12 1v22m-3-20 3 3 3-3M9 21l3-3 3 3M2.5 6.5l19 11m-19 0 19-11M3 10l4-1.1L6 5m12 14-1-4 4-1M3 14l4 1-1 4M18 5l-1 4 4 1',
  x: 'M4 4l16 16M20 4L4 20',
  linkedin:
    'M4.6 3a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2ZM3.1 8.4h3V21h-3V8.4Zm5.4 0h2.9v1.7h.04c.4-.75 1.4-1.55 2.9-1.55 3.1 0 3.66 2 3.66 4.63V21h-3v-5.5c0-1.31-.02-3-1.85-3s-2.13 1.42-2.13 2.9V21h-3V8.4Z',
  threads:
    'M12 21c-5 0-7.6-3.2-7.6-9S7.1 3 12.1 3c3.4 0 5.7 1.5 6.8 4.2M9.4 15.6c0 1.6 1.3 2.7 3.1 2.7 2.3 0 3.8-1.5 3.8-4.2 0-2.4-1.7-3.8-4.3-3.8-2 0-3.3 1-3.3 2.5',
  check: 'M4 13l5 5L20 6',
};

function Icon({ name }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill={name === 'linkedin' ? 'currentColor' : 'none'} stroke={name === 'linkedin' ? 'none' : 'currentColor'}
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}

function Snow() {
  return (
    <div className={styles.snow} aria-hidden="true">
      {Array.from({ length: 98 }, (_, i) => {
        const size = 2 + i % 6;
        const seconds = 26 - size * 1.9;
        return (
          <i key={i} style={{
            '--left': `${(i * 61.807) % 100}%`,
            '--time': `${seconds}s`,
            '--delay': `-${((i * i * 0.19713) % 1) * seconds}s`,
            '--sway': `${Math.round(28 * Math.cos(i))}px`,
            width: size, height: size, opacity: 0.34 + (i % 5) * 0.09,
          }}>
            {i % 9 === 0 && <Icon name="snow" />}
          </i>
        );
      })}
    </div>
  );
}

function normalize(raw) {
  const value = raw.trim();
  if (/^[^\s/:]+\.[^\s/:]+(:\d+)?([/?#]|$)/.test(value)) return 'https://' + value;
  return value;
}

export default function TreeQR() {
  const [draft, setDraft] = useState(DEFAULT_LINK);
  const [value, setValue] = useState(DEFAULT_LINK);
  const [theme, setTheme] = useState('classic');
  const [mode, setMode] = useState(null);
  const [systemMode, setSystemMode] = useState('light');
  const appearance = mode ?? systemMode;
  const nextMode = appearance === 'dark' ? 'light' : 'dark';
  const [overhead, setOverhead] = useState(false);
  const [ornaments, setOrnaments] = useState('balls');
  const [collapsed, setCollapsed] = useState(false);
  const [origin, setOrigin] = useState('');
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const stage = useRef(null);
  const drag = useRef(null);
  const normalized = normalize(draft);
  const error = !normalized ? 'Enter a link or message.' :
    new TextEncoder().encode(normalized).length > 256 ? 'Try a shorter link or message (up to 256 bytes).' : '';

  useEffect(() => {
    setOrigin(window.location.origin + window.location.pathname);
    const params = new URLSearchParams(window.location.hash.slice(1));
    const shared = params.get('u');
    if (shared) setDraft(shared);
    const palette = params.get('theme');
    if (Object.hasOwn(THEMES, palette)) setTheme(palette);
    const style = params.get('ornaments');
    if (Object.hasOwn(ORNAMENTS, style)) setOrnaments(style);
    // Opening a shared tree shouldn't overwrite the viewer's own preference.
    let preference = params.get('mode');
    if (preference !== 'dark' && preference !== 'light') {
      try { preference = localStorage.getItem(MODE_KEY); } catch {}
    }
    if (preference === 'dark' || preference === 'light') setMode(preference);
  }, []);

  useEffect(() => {
    if (mode) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const sync = () => setSystemMode(media.matches ? 'dark' : 'light');
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, [mode]);

  function toggleMode() {
    setMode(nextMode);
    setCopied(false);
    try { localStorage.setItem(MODE_KEY, nextMode); } catch {}
  }

  useEffect(() => {
    if (error) return;
    const timer = setTimeout(() => setValue(normalized), 360);
    return () => clearTimeout(timer);
  }, [normalized, error]);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);

  const onReady = useCallback((api) => {
    stage.current = api;
    setReady(true);
  }, []);
  const onError = useCallback(() => setFailed(true), []);

  function switchView(next) {
    if (!ready || error) return;
    setValue(normalized);
    setOverhead(next);
  }

  function startDrag(event) {
    if (!event.isPrimary || event.button !== 0) return;
    const { pointerId, clientX: x, clientY: y, currentTarget } = event;
    currentTarget.setPointerCapture(pointerId);
    drag.current = { pointerId, x, y, moved: false };
  }

  function moveDrag(event) {
    const start = drag.current;
    if (start?.pointerId !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!start.moved && Math.hypot(dx, dy) < 6) return;
    start.moved = true;
    start.x = event.clientX;
    start.y = event.clientY;
    const span = Math.min(event.currentTarget.clientWidth, event.currentTarget.clientHeight);
    if (!overhead) stage.current.orbit(5 * dx / span, 2 * dy / span);
  }

  function handleViewKey(event) {
    if (overhead || !ready) return;
    const directions = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12] };
    if (event.key === 'Home') stage.current.resetView();
    else if (directions[event.key]) stage.current.orbit(...directions[event.key]);
    else return;
    event.preventDefault();
  }

  function download() {
    const link = document.createElement('a');
    link.download = 'merry-qr.png';
    link.href = stage.current.capture();
    link.click();
  }

  const params = new URLSearchParams({ u: normalized, theme, ornaments, mode: appearance });
  const shareUrl = origin && !error ? `${origin}#${params}` : '';
  const url = encodeURIComponent(shareUrl);
  const message = 'A Christmas tree with a hidden QR code 🎄';
  const socials = {
    X: `https://x.com/intent/tweet?text=${encodeURIComponent(message)}&url=${url}`,
    LinkedIn: `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
    Threads: `https://www.threads.net/intent/post?text=${encodeURIComponent(message + ' ' + shareUrl)}`,
  };

  async function share() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
    } catch {
      window.prompt('Copy your tree link', shareUrl);
    }
  }

  const hint = overhead ? 'Tap to see the Christmas tree' : 'Drag to look around · Tap for QR code';
  return (
    <main className={`${styles.page} ${sans.className}`} data-mode={appearance}
      style={{ '--accent': THEMES[theme][appearance] }}>
      <Head>
        <title>{TITLE}</title>
        <meta name="description" content={DESCRIPTION} />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="author" content="Ann Nguyen" />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={TITLE} />
        <meta property="og:description" content={DESCRIPTION} />
        <meta property="twitter:card" content="summary" />
        <meta property="twitter:title" content={TITLE} />
        <meta property="twitter:description" content={DESCRIPTION} />
      </Head>
      <h1 className="sr-only">Merry QR</h1>
      <Snow />
      <a
        href="https://www.typingmind.com/?utm_source=tree-qr"
        target="_blank"
        rel="noopener noreferrer"
        className="absolute left-4 top-4 z-30 sm:left-6 sm:top-6"
      >
        <span className="block text-xs opacity-55 sm:text-sm">
          Advanced chat UI for AI models
        </span>
        <span className="mt-1 flex items-center gap-2 sm:gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="https://www.typingmind.com/logo.png"
            alt=""
            width={40}
            height={40}
            className="h-8 w-8 rounded-lg sm:h-10 sm:w-10"
          />
          <span className={`${styles.brand} text-2xl font-bold tracking-tight sm:text-4xl`}>
            Typing<span>Mind</span>
          </span>
        </span>
      </a>

      <div className={styles.stage}>
        <button type="button" className={styles.scene} data-orbit={!overhead}
          onPointerDown={startDrag} onPointerMove={moveDrag}
          onLostPointerCapture={() => { if (drag.current) drag.current.pointerId = null; }}
          onKeyDown={handleViewKey}
          onClick={(event) => {
            if (event.detail === 0 || !drag.current?.moved) switchView(!overhead);
          }}
          aria-description={overhead ? undefined : 'Drag or use the arrow keys to orbit. Press Home to reset.'}
          disabled={!ready || !!error} aria-label={overhead ? 'Return to tree' : 'See the tree from above'}>
          {!failed && <TreeScene value={value} theme={theme} ornaments={ornaments}
            overhead={overhead} onReady={onReady} onError={onError} />}
        </button>
        {!ready && <p className={script.className} role="status">
          {failed ? 'This tree needs a browser with WebGL.' : 'Decorating your tree…'}
        </p>}
      </div>
      <button className={`${styles.hint} ${script.className}`} type="button"
        onClick={() => switchView(!overhead)} disabled={!ready || !!error}>{hint}</button>

      <div className={styles.menu}>
        <button type="button" className={styles.mode} onClick={toggleMode}
          title={`Switch to ${nextMode} mode`} aria-label={`Switch to ${nextMode} mode`}>
          <Icon name={nextMode === 'light' ? 'sun' : 'moon'} />
        </button>
        <div className={styles.bar}>
          <a className={styles.credit} href="https://x.com/ann_nnng" target="_blank" rel="noreferrer">
            created by <strong>Ann Nguyen</strong>
          </a>
          <button type="button" aria-label={collapsed ? 'Show menu' : 'Hide menu'}
            aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}
            style={{ transform: collapsed ? 'rotate(180deg)' : undefined }}>
            <Icon name="chevron" />
          </button>
        </div>
        <div className={`${styles.panel} ${collapsed ? styles.collapsed : ''}`}>
          <input aria-label="Link or message to encode" value={draft} autoComplete="off"
            aria-invalid={!!error} aria-describedby={error ? 'tree-error' : undefined}
            placeholder="Paste a link or type a message" autoCapitalize="off" spellCheck="false"
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !error && !event.nativeEvent.isComposing) {
                event.currentTarget.blur();
                switchView(true);
              }
            }}
            onChange={(event) => { setDraft(event.target.value); setCopied(false); }} />
          {error && <div role="alert" id="tree-error" className={styles.error}>{error}</div>}

          <div className={`${styles.row} ${styles.ornaments}`} role="group" aria-label="Tree decorations">
            {Object.entries(ORNAMENTS).map(([item, label]) => (
              <button type="button" key={item} aria-pressed={ornaments === item}
                onClick={() => { setOrnaments(item); setCopied(false); }}>
                <Icon name={item} />{label}
              </button>
            ))}
          </div>

          <div className={styles.row} role="group" aria-label="Tree theme">
            {Object.entries(THEMES).map(([item, colors]) => (
              <button type="button" key={item} aria-pressed={theme === item} className="capitalize"
                onClick={() => { setTheme(item); setCopied(false); }}>
                <i style={{ background: colors[appearance] }} aria-hidden="true" />{item}
              </button>
            ))}
          </div>
          <div className={`${styles.row} ${styles.actions}`}>
            <button type="button" onClick={share} disabled={!shareUrl} title="Copy tree link">
              <Icon name={copied ? 'check' : 'link'} />{copied ? 'Copied!' : 'Copy link'}
            </button>
            <button type="button" disabled={!ready || !!error || normalized !== value} onClick={download}>
              <Icon name="download" />Download QR
            </button>
          </div>
          <div className={styles.socials}>
            {Object.entries(socials).map(([name, href]) => (
              <a key={name} href={shareUrl ? href : undefined} target="_blank" rel="noopener noreferrer"
                aria-label={`Share on ${name}`} aria-disabled={!shareUrl} title={`Share on ${name}`}>
                <Icon name={name.toLowerCase()} />
              </a>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
