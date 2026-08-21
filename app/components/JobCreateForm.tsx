"use client";

import { useEffect, useState } from "react";

type CustomerOption = { id: string; name: string };

type JobCreateFormProps = { onClose: () => void; onCreated: () => void };

export default function JobCreateForm({ onClose, onCreated }: JobCreateFormProps) {
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [form, setForm] = useState({ customerId: "", title: "", scheduledAt: "", notes: "" });
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/crm/customers")
      .then((response) => response.json() as Promise<{ customers?: CustomerOption[]; error?: string }>)
      .then((data) => { if (data.customers) setCustomers(data.customers); else setMessage(data.error ?? "Could not load customers"); })
      .catch(() => setMessage("Could not load customers"));
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/crm/jobs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not create job");
      onCreated();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create job");
    } finally {
      setBusy(false);
    }
  }

  return <div className="modal-backdrop" onClick={onClose}><form className="modal create-form" onClick={(event) => event.stopPropagation()} onSubmit={submit}><button type="button" className="modal-close" onClick={onClose} aria-label="Close">×</button><p className="eyebrow">Job scheduling</p><h2>Create a job</h2><p className="modal-service">Schedule work for a customer in this company workspace.</p><label className="input-label">Customer *<select required value={form.customerId} onChange={(event) => setForm((current) => ({ ...current, customerId: event.target.value }))}><option value="">{customers.length ? "Choose a customer" : "Add a customer first"}</option>{customers.map((customer) => <option value={customer.id} key={customer.id}>{customer.name}</option>)}</select></label><label className="input-label">Service *<input required value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} placeholder="Window cleaning, pressure washing..." /></label><label className="input-label">Appointment date and time<input type="datetime-local" value={form.scheduledAt} onChange={(event) => setForm((current) => ({ ...current, scheduledAt: event.target.value }))} /></label><label className="input-label">Notes<textarea value={form.notes} onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))} placeholder="Access details, quote notes, or technician instructions" rows={3} /></label>{message && <p className="form-error">{message}</p>}<button className="primary-button full-width" disabled={busy || customers.length === 0}>{busy ? "Saving job..." : "Save job"}<span>→</span></button></form></div>;
}
