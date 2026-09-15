"use client";

export type ConfirmRequest = { message: string; title?: string; confirmLabel?: string; danger?: boolean; onConfirm: () => void };

export default function ConfirmDialog({ request, onDismiss }: { request: ConfirmRequest; onDismiss: () => void }) {
  return <div className="modal-backdrop" onClick={onDismiss}><section className="modal confirm-dialog" onClick={(event) => event.stopPropagation()}>
    <p className="eyebrow">{request.title ?? "Please confirm"}</p>
    <p className="confirm-message">{request.message}</p>
    <div className="confirm-actions">
      <button type="button" className="secondary-button" onClick={onDismiss}>Cancel</button>
      <button type="button" className={request.danger ? "primary-button danger-button" : "primary-button"} onClick={() => { request.onConfirm(); onDismiss(); }}>{request.confirmLabel ?? "Confirm"}</button>
    </div>
  </section></div>;
}
