import { useEffect, useRef, useState } from 'react';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

type AdminFeedbackProps = { initialMessage?: string; initialType?: 'success' | 'error' | 'info' | 'warning' };
type ConfirmPayload = { message: string; title?: string; confirmLabel?: string; cancelLabel?: string; resolve: (value: boolean) => void };

/** Connect global admin events to React Toastify and the reusable confirmation modal. */
export default function AdminFeedback({ initialMessage, initialType = 'info' }: AdminFeedbackProps) {
  const [confirmation, setConfirmation] = useState<ConfirmPayload | null>(null);
  const resolver = useRef<((value: boolean) => void) | null>(null);

  useEffect(() => {
    if (initialMessage) toast[initialType](initialMessage);
  }, []);

  useEffect(() => {
    const handleToast = (event: Event) => {
      const detail = (event as CustomEvent<{ message: string; type?: 'success' | 'error' | 'info' | 'warning' }>).detail;
      if (detail?.message) toast[detail.type ?? 'info'](detail.message);
    };
    const handleConfirm = (event: Event) => {
      const detail = (event as CustomEvent<ConfirmPayload>).detail;
      if (!detail?.resolve) return;
      resolver.current?.(false);
      resolver.current = detail.resolve;
      setConfirmation(detail);
    };
    const toastQueue = (window as Window & { __adminToastQueue?: Array<{ message: string; type?: 'success' | 'error' | 'info' | 'warning' }> }).__adminToastQueue ?? [];
    toastQueue.forEach((item) => toast[item.type ?? 'info'](item.message));
    (window as Window & { __adminToastQueue?: Array<{ message: string; type?: 'success' | 'error' | 'info' | 'warning' }> }).__adminToastQueue = [];
    window.addEventListener('admin:toast', handleToast);
    window.addEventListener('admin:confirm', handleConfirm);
    return () => {
      window.removeEventListener('admin:toast', handleToast);
      window.removeEventListener('admin:confirm', handleConfirm);
      resolver.current?.(false);
    };
  }, []);

  // Resolve the pending confirmation and close the dialog.
  const finish = (confirmed: boolean) => {
    resolver.current?.(confirmed);
    resolver.current = null;
    setConfirmation(null);
  };

  useEffect(() => {
    if (!confirmation) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') finish(false); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmation]);

  return <>
    <ToastContainer position="top-right" autoClose={3500} newestOnTop closeOnClick pauseOnFocusLoss draggable theme="light" />
    {confirmation && <div className="admin-confirm-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) finish(false); }}>
      <section className="admin-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="admin-confirm-title" aria-describedby="admin-confirm-message">
        <div className="admin-confirm-icon" aria-hidden="true">!</div>
        <h2 id="admin-confirm-title">{confirmation.title ?? 'Please confirm'}</h2>
        <p id="admin-confirm-message">{confirmation.message}</p>
        <div className="admin-confirm-actions">
          <button type="button" className="admin-confirm-cancel" onClick={() => finish(false)}>{confirmation.cancelLabel ?? 'Cancel'}</button>
          <button type="button" className="admin-confirm-accept" onClick={() => finish(true)}>{confirmation.confirmLabel ?? 'Confirm'}</button>
        </div>
      </section>
    </div>}
    <style>{`.admin-confirm-backdrop{position:fixed;inset:0;z-index:10000;display:grid;place-items:center;padding:20px;background:rgba(20,20,30,.48);backdrop-filter:blur(3px)}.admin-confirm-dialog{width:min(100%,440px);padding:28px;border-radius:18px;background:#fff;color:#29243a;box-shadow:0 24px 80px rgba(20,20,30,.24);font-family:inherit}.admin-confirm-icon{width:42px;height:42px;display:grid;place-items:center;border-radius:50%;background:#fff3df;color:#a66b13;font-size:24px;font-weight:800}.admin-confirm-dialog h2{margin:16px 0 8px;font-size:20px;font-weight:750}.admin-confirm-dialog p{margin:0;color:#6b6875;line-height:1.6}.admin-confirm-actions{display:flex;justify-content:flex-end;gap:10px;margin-top:26px}.admin-confirm-actions button{border:0;border-radius:9px;padding:11px 17px;font:inherit;font-weight:650;cursor:pointer}.admin-confirm-cancel{background:#f1f0f4;color:#494454}.admin-confirm-accept{background:#6b21a8;color:#fff}.admin-confirm-actions button:focus-visible{outline:3px solid #c4a1e8;outline-offset:2px}`}</style>
  </>;
}
