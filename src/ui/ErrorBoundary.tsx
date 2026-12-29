import { Component, type ReactNode } from 'react';

/** A bug in one screen must not leave the technician with a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="min-h-dvh max-w-[520px] mx-auto px-4 pt-10 space-y-4">
        <h1 className="text-2xl font-extrabold">משהו השתבש במסך</h1>
        <p>התוכן שנשמר בטלפון לא נפגע. לחץ כדי לפתוח את האפליקציה מחדש.</p>
        <button type="button" onClick={() => window.location.reload()} className="w-full min-h-12 rounded-2xl bg-accent font-bold">פתח מחדש</button>
      </div>
    );
  }
}
