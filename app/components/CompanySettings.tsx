"use client";

import { useState } from "react";
import { X, ArrowRight, Building2, Users, CreditCard } from "lucide-react";

export type CompanyProfile = { phone: string | null; email: string | null; addressLine1: string | null; city: string | null; state: string | null; postalCode: string | null; website: string | null; defaultPaymentTermsDays: number };

type CompanySettingsProps = {
  onClose: () => void;
  onSaved: () => void;
  initialProfile: CompanyProfile | null;
  isAdmin: boolean;
  onOpenBranding: () => void;
  onOpenBilling: () => void;
};

export default function CompanySettings({ onClose, onSaved, initialProfile, isAdmin, onOpenBranding, onOpenBilling }: CompanySettingsProps) {
  const [form, setForm] = useState({
    phone: initialProfile?.phone ?? "",
    email: initialProfile?.email ?? "",
    addressLine1: initialProfile?.addressLine1 ?? "",
    city: initialProfile?.city ?? "",
    state: initialProfile?.state ?? "",
    postalCode: initialProfile?.postalCode ?? "",
    website: initialProfile?.website ?? "",
    defaultPaymentTermsDays: String(initialProfile?.defaultPaymentTermsDays ?? 14),
  });
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const update = (field: keyof typeof form, value: string) => setForm((current) => ({ ...current, [field]: value }));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const days = Number(form.defaultPaymentTermsDays);
      if (!Number.isInteger(days) || days < 0 || days > 365) throw new Error("Payment terms must be a whole number of days between 0 and 365");

      const response = await fetch("/api/settings/company", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, defaultPaymentTermsDays: days }),
      });
      const payload = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not save company settings");
      onSaved();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save company settings");
    } finally {
      setBusy(false);
    }
  }

  return <div className="modal-backdrop" onClick={onClose}>
    <form className="modal create-form settings-modal" onClick={(event) => event.stopPropagation()} onSubmit={submit}>
      <button type="button" className="modal-close" onClick={onClose} aria-label="Close"><X size={17} /></button>
      <p className="eyebrow">Company</p>
      <h2>Settings</h2>
      <p className="modal-service">Business details, invoicing defaults, branding, permissions, and payments — all in one place.</p>

      <h3><Building2 size={14} className="icon-inline" /> Company profile</h3>
      <p className="modal-service" style={{ margin: "-4px 0 14px" }}>Shown on printed service agreements and used for customer-facing communication.</p>
      <div className="form-two-column">
        <label className="input-label">Business phone<input disabled={!isAdmin} value={form.phone} onChange={(event) => update("phone", event.target.value)} placeholder="(512) 555-0100" /></label>
        <label className="input-label">Business email<input disabled={!isAdmin} type="email" value={form.email} onChange={(event) => update("email", event.target.value)} placeholder="office@example.com" /></label>
      </div>
      <label className="input-label">Website<input disabled={!isAdmin} value={form.website} onChange={(event) => update("website", event.target.value)} placeholder="https://example.com" /></label>
      <label className="input-label">Business address<input disabled={!isAdmin} value={form.addressLine1} onChange={(event) => update("addressLine1", event.target.value)} placeholder="Street address" /></label>
      <div className="form-three-column">
        <label className="input-label">City<input disabled={!isAdmin} value={form.city} onChange={(event) => update("city", event.target.value)} placeholder="Austin" /></label>
        <label className="input-label">State<input disabled={!isAdmin} value={form.state} onChange={(event) => update("state", event.target.value)} placeholder="TX" /></label>
        <label className="input-label">ZIP<input disabled={!isAdmin} value={form.postalCode} onChange={(event) => update("postalCode", event.target.value)} placeholder="78701" /></label>
      </div>

      <h3>Invoicing defaults</h3>
      <label className="input-label">Default payment terms<input disabled={!isAdmin} type="number" min="0" max="365" step="1" value={form.defaultPaymentTermsDays} onChange={(event) => update("defaultPaymentTermsDays", event.target.value)} /><span className="input-label-hint">Days until a new invoice is due, unless set manually</span></label>

      {message && <p className="form-error">{message}</p>}
      {isAdmin ? <button className="primary-button full-width" disabled={busy}>{busy ? "Saving..." : "Save changes"}<span><ArrowRight size={15} /></span></button> : <p className="modal-service">Only a company admin can edit these settings.</p>}

      <h3>More settings</h3>
      <button type="button" className="settings-link-row" onClick={onOpenBranding}><Building2 size={15} /><span><strong>Company name &amp; logo</strong><small>Rename your workspace or upload a logo</small></span><ArrowRight size={14} /></button>
      <button type="button" className="settings-link-row" onClick={onOpenBranding}><Users size={15} /><span><strong>Team &amp; permissions</strong><small>Invite members and set who has admin access</small></span><ArrowRight size={14} /></button>
      {isAdmin && <button type="button" className="settings-link-row" onClick={onOpenBilling}><CreditCard size={15} /><span><strong>Payments</strong><small>Connect Stripe to collect card-on-file and invoice payments</small></span><ArrowRight size={14} /></button>}
    </form>
  </div>;
}
