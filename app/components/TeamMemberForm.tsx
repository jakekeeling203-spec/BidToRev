"use client";

import { useState } from "react";
import { X, ArrowRight } from "lucide-react";
import ConfirmDialog, { type ConfirmRequest } from "@/app/components/ConfirmDialog";

type EditableMember = { id: string; name: string; email: string; phone: string | null; role: "STAFF" | "TECHNICIAN" | "ADMINISTRATOR"; isActive: boolean };

type TeamMemberFormProps = { onClose: () => void; onCreated: () => void; member?: EditableMember; isAdmin?: boolean };

export default function TeamMemberForm({ onClose, onCreated, member, isAdmin = true }: TeamMemberFormProps) {
  const [form, setForm] = useState({ name: member?.name ?? "", email: member?.email ?? "", phone: member?.phone ?? "" });
  const [role, setRole] = useState<"STAFF" | "TECHNICIAN" | "ADMINISTRATOR">(member?.role ?? "TECHNICIAN");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deactivating, setDeactivating] = useState(false);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);
  const update = (field: keyof typeof form, value: string) => setForm((current) => ({ ...current, [field]: value }));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const body = { ...form, role };
      const response = member
        ? await fetch(`/api/crm/users/${member.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
        : await fetch("/api/crm/users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? `Could not ${member ? "save" : "add"} team member`);
      onCreated();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : `Could not ${member ? "save" : "add"} team member`);
    } finally {
      setBusy(false);
    }
  }

  function confirmDeactivate() {
    if (!member) return;
    setConfirmRequest({ message: `Deactivate ${member.name}? They'll stay on past jobs but won't be assignable to new ones.`, danger: true, confirmLabel: "Deactivate", onConfirm: deactivate });
  }

  async function deactivate() {
    if (!member) return;
    setDeactivating(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/crm/users/${member.id}`, { method: "DELETE" });
      const payload = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not deactivate team member");
      onCreated();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not deactivate team member");
      setDeactivating(false);
    }
  }

  return <div className="modal-backdrop" onClick={onClose}><form className="modal create-form" onClick={(event) => event.stopPropagation()} onSubmit={submit}><button type="button" className="modal-close" onClick={onClose} aria-label="Close"><X size={17} /></button><p className="eyebrow">Your team</p><h2>{member ? "Edit team member" : "Add a team member"}</h2><p className="modal-service">Staff and technicians you can assign to jobs.</p><label className="input-label">Name *<input required value={form.name} onChange={(event) => update("name", event.target.value)} placeholder="Full name" /></label><div className="form-two-column"><label className="input-label">Email *<input required type="email" value={form.email} onChange={(event) => update("email", event.target.value)} placeholder="name@example.com" /></label><label className="input-label">Phone<input value={form.phone} onChange={(event) => update("phone", event.target.value)} placeholder="(512) 555-0100" /></label></div><label className="input-label">Role<select value={role} onChange={(event) => setRole(event.target.value as typeof role)}><option value="TECHNICIAN">Technician</option><option value="STAFF">Staff</option><option value="ADMINISTRATOR">Administrator</option></select></label><p className="modal-service" style={{ margin: "-9px 0 15px", fontSize: 11 }}>This label is for job assignment only. To control who can delete records, terminate plans, or manage billing, use Company settings → Members to set their account role.</p>{member && !member.isActive && <p className="modal-service">This team member is currently deactivated. Saving will keep them deactivated.</p>}{message && <p className="form-error">{message}</p>}<button className="primary-button full-width" disabled={busy || deactivating}>{busy ? "Saving..." : member ? "Save changes" : "Add team member"}<span><ArrowRight size={15} /></span></button>{member && member.isActive && isAdmin && <button type="button" className="secondary-button full-width delete-button" disabled={busy || deactivating} onClick={confirmDeactivate}>{deactivating ? "Deactivating..." : "Deactivate"}</button>}</form>{confirmRequest && <ConfirmDialog request={confirmRequest} onDismiss={() => setConfirmRequest(null)} />}</div>;
}
