"use client";

import { useState } from "react";
import { X, ArrowRight } from "lucide-react";
import ConfirmDialog, { type ConfirmRequest } from "@/app/components/ConfirmDialog";

type EditableService = { id: string; name: string; description: string | null };

type ServiceCreateFormProps = { onClose: () => void; onCreated: () => void; service?: EditableService; isAdmin?: boolean };

export default function ServiceCreateForm({ onClose, onCreated, service, isAdmin = true }: ServiceCreateFormProps) {
  const [form, setForm] = useState({ name: service?.name ?? "", description: service?.description ?? "" });
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);
  const update = (field: keyof typeof form, value: string) => setForm((current) => ({ ...current, [field]: value }));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const response = service
        ? await fetch(`/api/crm/services/${service.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) })
        : await fetch("/api/crm/services", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? `Could not ${service ? "save" : "create"} service`);
      onCreated();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : `Could not ${service ? "save" : "create"} service`);
    } finally {
      setBusy(false);
    }
  }

  function confirmDeleteService() {
    if (!service) return;
    setConfirmRequest({ message: `Delete ${service.name}? This removes it from any jobs it's attached to. This can't be undone.`, danger: true, confirmLabel: "Delete", onConfirm: deleteService });
  }

  async function deleteService() {
    if (!service) return;
    setDeleting(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/crm/services/${service.id}`, { method: "DELETE" });
      const payload = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not delete service");
      onCreated();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not delete service");
      setDeleting(false);
    }
  }

  return <div className="modal-backdrop" onClick={onClose}><form className="modal create-form" onClick={(event) => event.stopPropagation()} onSubmit={submit}><button type="button" className="modal-close" onClick={onClose} aria-label="Close"><X size={17} /></button><p className="eyebrow">Services you offer</p><h2>{service ? "Edit service" : "Add a service"}</h2><p className="modal-service">Build out the list of services you can quote and schedule for customers.</p><label className="input-label">Service name *<input required value={form.name} onChange={(event) => update("name", event.target.value)} placeholder="Window cleaning, pressure washing..." /></label><label className="input-label">Description<textarea value={form.description} onChange={(event) => update("description", event.target.value)} placeholder="What's included, typical duration, equipment needed..." rows={3} /></label>{message && <p className="form-error">{message}</p>}<button className="primary-button full-width" disabled={busy || deleting}>{busy ? "Saving..." : service ? "Save changes" : "Save service"}<span><ArrowRight size={15} /></span></button>{service && isAdmin && <button type="button" className="secondary-button full-width delete-button" disabled={busy || deleting} onClick={confirmDeleteService}>{deleting ? "Deleting..." : "Delete service"}</button>}</form>{confirmRequest && <ConfirmDialog request={confirmRequest} onDismiss={() => setConfirmRequest(null)} />}</div>;
}
