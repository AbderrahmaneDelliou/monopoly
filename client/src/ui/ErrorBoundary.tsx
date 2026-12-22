import { Component, type ReactNode } from 'react';
import { saveLog } from '../lib/client.ts';
import { useT } from '../lib/language.ts';
import { reportError } from '../lib/report.ts';
import { Button } from './Button.tsx';

/** Catches a page that broke while drawing, so that players see a way out instead of nothing. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: unknown) {
    reportError('screen', error);
  }

  override render() {
    return this.state.failed ? <Apology /> : this.props.children;
  }
}

function Apology() {
  const t = useT();
  return (
    <main role="alert" className="grid min-h-dvh place-content-center justify-items-center gap-4 p-6 text-center">
      <h1 className="font-display text-3xl font-extrabold">{t('crashed')}</h1>
      <p className="max-w-md text-lg text-mist">{t('crashedHelp')}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={saveLog}>{t('saveLog')}</Button>
        <Button tone="primary" onClick={() => location.reload()}>{t('refresh')}</Button>
      </div>
    </main>
  );
}
