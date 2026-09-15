"use client";

import { useState } from "react";
import { X, ArrowRight } from "lucide-react";

type EditableCustomer = { id: string; name: string; phone: string; email: string; addressLine1: string; city: string; state: string; postalCode: string; status: "CURRENT" | "FORMER"; tags: string[]; leadSource: string };

type CustomerCreateFormProps = { onClose: () => void; onCreated: () => void; customer?: EditableCustomer };

export default function CustomerCreateForm({ onClose, onCreated, customer }: CustomerCreateFormProps) {
  const [form, setForm] = useState({
    name: customer?.name ?? "",
    phone: customer?.phone ?? "",
    email: customer?.email ?? "",
    addressLine1: customer?.addressLine1 ?? "",
    city: customer?.city ?? "",
    state: customer?.state ?? "",
    postalCode: customer?.postalCode ?? "",
    leadSource: customer?.leadSource ?? "",
    tagsText: customer?.tags.join(", ") ?? "",
  });
  const [status, setStatus] = useState<"CURRENT" | "FORMER">(customer?.status ?? "CURRENT");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const update = (field: keyof typeof form, value: string) => setForm((current) => ({ ...current, [field]: value }));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const { tagsText, ...rest } = form;
      const tags = tagsText.split(",").map((tag) => tag.trim()).filter(Boolean);
      const body = customer ? { ...rest, tags, status } : { ...rest, tags };
      const response = customer
        ? await fetch(`/api/crm/customers/${customer.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
        : await fetch("/api/crm/customers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? `Could not ${customer ? "save" : "create"} customer`);
      onCreated();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : `Could not ${customer ? "save" : "create"} customer`);
    } finally {
      setBusy(false);
    }
  }

  return <div className="modal-backdrop" onClick={onClose}><form className="modal create-form" onClick={(event) => event.stopPropagation()} onSubmit={submit}><button type="button" className="modal-close" onClick={onClose} aria-label="Close"><X size={17} /></button><p className="eyebrow">Customer records</p><h2>{customer ? "Edit customer" : "Add a customer"}</h2><p className="modal-service">Their information will be available to the whole company workspace.</p><label className="input-label">Name *<input required value={form.name} onChange={(event) => update("name", event.target.value)} placeholder="Customer or company name" /></label><div className="form-two-column"><label className="input-label">Phone<input value={form.phone} onChange={(event) => update("phone", event.target.value)} placeholder="(512) 555-0100" /></label><label className="input-label">Email<input type="email" value={form.email} onChange={(event) => update("email", event.target.value)} placeholder="name@example.com" /></label></div><label className="input-label">Address<input value={form.addressLine1} onChange={(event) => update("addressLine1", event.target.value)} placeholder="Street address" /></label><div className="form-three-column"><label className="input-label">City<input value={form.city} onChange={(event) => update("city", event.target.value)} placeholder="Austin" /></label><label className="input-label">State<input value={form.state} onChange={(event) => update("state", event.target.value)} placeholder="TX" /></label><label className="input-label">ZIP<input value={form.postalCode} onChange={(event) => update("postalCode", event.target.value)} placeholder="78701" /></label></div><div className="form-two-column"><label className="input-label">Lead source<input value={form.leadSource} onChange={(event) => update("leadSource", event.target.value)} placeholder="Referral, Google, Facebook..." /></label><label className="input-label">Tags<input value={form.tagsText} onChange={(event) => update("tagsText", event.target.value)} placeholder="VIP, Commercial..." /></label></div>{customer && <label className="input-label">Status<select value={status} onChange={(event) => setStatus(event.target.value as "CURRENT" | "FORMER")}><option value="CURRENT">Current</option><option value="FORMER">Former</option></select></label>}{message && <p className="form-error">{message}</p>}<button className="primary-button full-width" disabled={busy}>{busy ? "Saving..." : customer ? "Save changes" : "Save customer"}<span><ArrowRight size={15} /></span></button></form></div>;
}
