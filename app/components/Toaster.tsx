"use client";

import { CheckCircle2, XCircle, X } from "lucide-react";
import type { Toast } from "@/app/hooks/useToast";

export default function Toaster({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  if (toasts.length === 0) return null;
  return <div className="toast-stack">{toasts.map((toast) => <div className={`toast toast-${toast.tone}`} key={toast.id}>
    {toast.tone === "success" ? <CheckCircle2 size={17} /> : <XCircle size={17} />}
    <span>{toast.message}</span>
    <button type="button" className="toast-dismiss" aria-label="Dismiss" onClick={() => onDismiss(toast.id)}><X size={14} /></button>
  </div>)}</div>;
}
