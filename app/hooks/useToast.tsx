"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

export type Toast = { id: number; message: string; tone: "success" | "error" };

type ToastContextValue = { toasts: Toast[]; showToast: (message: string, tone?: Toast["tone"]) => void; dismiss: (id: number) => void };

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback((message: string, tone: Toast["tone"] = "success") => {
    const id = nextId.current++;
    setToasts((current) => [...current, { id, message, tone }]);
    setTimeout(() => dismiss(id), 4000);
  }, [dismiss]);

  return <ToastContext.Provider value={{ toasts, showToast, dismiss }}>{children}</ToastContext.Provider>;
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    // Outside the provider (shouldn't happen in practice) — no-op fallback so callers never crash.
    return { toasts: [], showToast: () => undefined, dismiss: () => undefined };
  }
  return context;
}
