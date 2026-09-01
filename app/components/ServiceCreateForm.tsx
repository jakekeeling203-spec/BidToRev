"use client";

import { useState } from "react";

type ServiceCreateFormProps = { onClose: () => void; onCreated: () => void };

export default function ServiceCreateForm({ onClose, onCreated }: ServiceCreateFormProps) {
  const [form, setForm] = useState({ name: "", description: "" });
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const update = (field: keyof typeof form, value: string) => setForm((current) => ({ ...current, [field]: value }));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/crm/services", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not create service");
      onCreated();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create service");
    } finally {
      setBusy(false);
    }
  }

  return <div className="modal-backdrop" onClick={onClose}><form className="modal create-form" onClick={(event) => event.stopPropagation()} onSubmit={submit}><button type="button" className="modal-close" onClick={onClose} aria-label="Close">×</button><p className="eyebrow">Services you offer</p><h2>Add a service</h2><p className="modal-service">Build out the list of services you can quote and schedule for customers.</p><label className="input-label">Service name *<input required value={form.name} onChange={(event) => update("name", event.target.value)} placeholder="Window cleaning, pressure washing..." /></label><label className="input-label">Description<textarea value={form.description} onChange={(event) => update("description", event.target.value)} placeholder="What's included, typical duration, equipment needed..." rows={3} /></label>{message && <p className="form-error">{message}</p>}<button className="primary-button full-width" disabled={busy}>{busy ? "Saving service..." : "Save service"}<span>→</span></button></form></div>;
}
