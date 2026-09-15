"use client";

import { useEffect, useState } from "react";
import ServicesMultiSelect from "@/app/components/ServicesMultiSelect";
import { X, ArrowRight } from "lucide-react";

type ServiceOption = { id: string; name: string };
type UserOption = { id: string; name: string; isActive: boolean };

export type EditableJob = {
  id: string;
  serviceIds: string[];
  address: string;
  assignedToId: string;
  oneTimeQuoteAmount: string;
  quarterlyQuoteAmount: string;
  biAnnualQuoteAmount: string;
  annualQuoteAmount: string;
  scheduledAt: string;
  notes: string;
};

type JobEditFormProps = { job: EditableJob; onClose: () => void; onSaved: () => void };

export default function JobEditForm({ job, onClose, onSaved }: JobEditFormProps) {
  const [services, setServices] = useState<ServiceOption[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [form, setForm] = useState({ serviceIds: job.serviceIds, address: job.address, assignedToId: job.assignedToId, oneTimeQuoteAmount: job.oneTimeQuoteAmount, quarterlyQuoteAmount: job.quarterlyQuoteAmount, biAnnualQuoteAmount: job.biAnnualQuoteAmount, annualQuoteAmount: job.annualQuoteAmount, scheduledAt: job.scheduledAt, notes: job.notes });
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/crm/services")
      .then((response) => response.json() as Promise<{ services?: ServiceOption[]; error?: string }>)
      .then((data) => { if (data.services) setServices(data.services); else setMessage(data.error ?? "Could not load services"); })
      .catch(() => setMessage("Could not load services"));
    fetch("/api/crm/users")
      .then((response) => response.json() as Promise<{ users?: UserOption[]; error?: string }>)
      .then((data) => { if (data.users) setUsers(data.users.filter((user) => user.isActive || user.id === job.assignedToId)); })
      .catch(() => undefined);
  }, [job.assignedToId]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setMessage(null);
    if (form.serviceIds.length === 0) {
      setMessage("Select at least one service");
      return;
    }
    if (![form.oneTimeQuoteAmount, form.quarterlyQuoteAmount, form.biAnnualQuoteAmount, form.annualQuoteAmount].some((value) => value.trim() !== "")) {
      setMessage("Enter a price for at least one interval");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(`/api/crm/jobs/${job.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not save job");
      onSaved();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save job");
    } finally {
      setBusy(false);
    }
  }

  return <div className="modal-backdrop" onClick={onClose}><form className="modal create-form" onClick={(event) => event.stopPropagation()} onSubmit={submit}><button type="button" className="modal-close" onClick={onClose} aria-label="Close"><X size={17} /></button><p className="eyebrow">Job scheduling</p><h2>Edit job</h2><p className="modal-service">Update the details of this scheduled job.</p><ServicesMultiSelect selectedIds={form.serviceIds} onChange={(serviceIds) => setForm((current) => ({ ...current, serviceIds }))} services={services} onServiceCreated={(service) => setServices((current) => [...current, service].sort((a, b) => a.name.localeCompare(b.name)))} /><label className="input-label">Job address *<input required value={form.address} onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))} placeholder="Street address where the work will happen" /></label><p className="input-label">Quote given to customer</p><p className="modal-service">Enter a price for whichever intervals you quoted. Leave the rest blank.</p><div className="form-two-column"><label className="input-label">One time<input type="number" min="0" step="0.01" value={form.oneTimeQuoteAmount} onChange={(event) => setForm((current) => ({ ...current, oneTimeQuoteAmount: event.target.value }))} placeholder="0.00" /></label><label className="input-label">Quarterly<input type="number" min="0" step="0.01" value={form.quarterlyQuoteAmount} onChange={(event) => setForm((current) => ({ ...current, quarterlyQuoteAmount: event.target.value }))} placeholder="0.00" /></label><label className="input-label">Biannual<input type="number" min="0" step="0.01" value={form.biAnnualQuoteAmount} onChange={(event) => setForm((current) => ({ ...current, biAnnualQuoteAmount: event.target.value }))} placeholder="0.00" /></label><label className="input-label">Annual<input type="number" min="0" step="0.01" value={form.annualQuoteAmount} onChange={(event) => setForm((current) => ({ ...current, annualQuoteAmount: event.target.value }))} placeholder="0.00" /></label></div><div className="form-two-column"><label className="input-label">Appointment date and time<input type="datetime-local" value={form.scheduledAt} onChange={(event) => setForm((current) => ({ ...current, scheduledAt: event.target.value }))} /></label><label className="input-label">Assigned technician<select value={form.assignedToId} onChange={(event) => setForm((current) => ({ ...current, assignedToId: event.target.value }))}><option value="">Unassigned</option>{users.map((user) => <option value={user.id} key={user.id}>{user.name}</option>)}</select></label></div><label className="input-label">Notes<textarea value={form.notes} onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))} placeholder="Access details, quote notes, or technician instructions" rows={3} /></label>{message && <p className="form-error">{message}</p>}<button className="primary-button full-width" disabled={busy}>{busy ? "Saving..." : "Save changes"}<span><ArrowRight size={15} /></span></button></form></div>;
}
