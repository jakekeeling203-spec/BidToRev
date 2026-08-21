"use client";

import { useState } from "react";

type CustomerCreateFormProps = { onClose: () => void; onCreated: () => void };

export default function CustomerCreateForm({ onClose, onCreated }: CustomerCreateFormProps) {
  const [form, setForm] = useState({ name: "", phone: "", email: "", addressLine1: "", city: "", state: "", postalCode: "" });
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const update = (field: keyof typeof form, value: string) => setForm((current) => ({ ...current, [field]: value }));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/crm/customers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not create customer");
      onCreated();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create customer");
    } finally {
      setBusy(false);
    }
  }

  return <div className="modal-backdrop" onClick={onClose}><form className="modal create-form" onClick={(event) => event.stopPropagation()} onSubmit={submit}><button type="button" className="modal-close" onClick={onClose} aria-label="Close">×</button><p className="eyebrow">Customer records</p><h2>Add a customer</h2><p className="modal-service">Their information will be available to the whole company workspace.</p><label className="input-label">Name *<input required value={form.name} onChange={(event) => update("name", event.target.value)} placeholder="Customer or company name" /></label><div className="form-two-column"><label className="input-label">Phone<input value={form.phone} onChange={(event) => update("phone", event.target.value)} placeholder="(512) 555-0100" /></label><label className="input-label">Email<input type="email" value={form.email} onChange={(event) => update("email", event.target.value)} placeholder="name@example.com" /></label></div><label className="input-label">Address<input value={form.addressLine1} onChange={(event) => update("addressLine1", event.target.value)} placeholder="Street address" /></label><div className="form-three-column"><label className="input-label">City<input value={form.city} onChange={(event) => update("city", event.target.value)} placeholder="Austin" /></label><label className="input-label">State<input value={form.state} onChange={(event) => update("state", event.target.value)} placeholder="TX" /></label><label className="input-label">ZIP<input value={form.postalCode} onChange={(event) => update("postalCode", event.target.value)} placeholder="78701" /></label></div>{message && <p className="form-error">{message}</p>}<button className="primary-button full-width" disabled={busy}>{busy ? "Saving customer..." : "Save customer"}<span>→</span></button></form></div>;
}
