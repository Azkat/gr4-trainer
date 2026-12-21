import type { ReactNode } from 'react';
import { navigate } from '../router';

export function Icon({ name, size = 20 }: { name: 'check' | 'cross' | 'back' | 'hand' | 'later' | 'search' | 'cloud' | 'cloud-off' | 'chevron'; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  switch (name) {
    case 'check':
      return <svg {...common}><circle cx="12" cy="12" r="9.5" /><path d="M7.5 12.5l3 3 6-6.5" /></svg>;
    case 'cross':
      return <svg {...common}><path d="M6 6l12 12M18 6L6 18" /></svg>;
    case 'back':
      return <svg {...common}><path d="M15 5l-7 7 7 7" /></svg>;
    case 'chevron':
      return <svg {...common}><path d="M9 5l7 7-7 7" /></svg>;
    case 'hand':
      return <svg {...common}><path d="M8 13V6.5a1.5 1.5 0 013 0V12m0-6.5V5a1.5 1.5 0 013 0v7m0-5.5a1.5 1.5 0 013 0V14a6 6 0 01-6 6h-1a6 6 0 01-5-2.7L4.5 14a1.5 1.5 0 012.5-1.6L8 14" /></svg>;
    case 'later':
      return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
    case 'search':
      return <svg {...common}><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4 4" /></svg>;
    case 'cloud':
      return <svg {...common}><path d="M7 18h10a4 4 0 000-8 6 6 0 00-11.5 1.5A3.3 3.3 0 007 18z" /></svg>;
    case 'cloud-off':
      return <svg {...common}><path d="M7 18h10a4 4 0 001.6-.3M20.6 14A4 4 0 0017 10a6 6 0 00-8.3-4.6M5.6 8.6A6 6 0 005.5 11.5 3.3 3.3 0 007 18M3 3l18 18" /></svg>;
  }
}

export function TopBar({ title, back = '/', right }: { title: string; back?: string | null; right?: ReactNode }) {
  return (
    <header className="topbar">
      {back !== null ? (
        <button className="icon-btn" onClick={() => navigate(back)} aria-label="戻る">
          <Icon name="back" size={24} />
        </button>
      ) : (
        <span className="icon-btn-spacer" />
      )}
      <h1>{title}</h1>
      <div className="topbar-right">{right}</div>
    </header>
  );
}

export function Verdict({ correct }: { correct: boolean }) {
  return (
    <div className={`verdict ${correct ? 'is-correct' : 'is-wrong'}`} role="status">
      <Icon name={correct ? 'check' : 'cross'} size={30} />
      <span>{correct ? '正解' : '不正解'}</span>
    </div>
  );
}

export function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="meter" role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
      <div className="meter-bar" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}
