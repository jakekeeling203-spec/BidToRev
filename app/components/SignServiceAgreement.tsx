"use client";

import { useEffect, useState } from "react";
import SignaturePad from "@/app/components/SignaturePad";
import { recurringAgreementText } from "@/lib/agreement-text";
import { X, Check, Pencil, FileSignature, CreditCard } from "lucide-react";

type SignServiceAgreementProps = { agreementId: string; customerName: string; tenantName: string; servicePlan: string; amountCents: number; interval: "ONE_TIME" | "QUARTERLY" | "BI_ANNUAL" | "ANNUAL"; onClose: () => void; onSigned: () => void };

function formatCents(cents: number) {
  return `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

export default function SignServiceAgreement({ agreementId, customerName, tenantName, servicePlan, amountCents, interval, onClose, onSigned }: SignServiceAgreementProps) {
  const isRecurring = interval !== "ONE_TIME";
  const [signatureName, setSignatureName] = useState(customerName);
  const [signatureImage, setSignatureImage] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [minimumVisits, setMinimumVisits] = useState(1);
  const [agreementText, setAgreementText] = useState(() => recurringAgreementText({ tenantName, customerName, servicePlan, amountCents, interval, minimumVisits: 1 }));
  const [editingAgreement, setEditingAgreement] = useState(false);

  useEffect(() => {
    setAgreementText(recurringAgreementText({ tenantName, customerName, servicePlan, amountCents, interval, minimumVisits }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minimumVisits]);

  const canSave = accepted && signatureName.trim() && signatureImage && agreementText.trim();

  async function saveSignature() {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/service-plans/${agreementId}/sign`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ signatureName, signatureImage, accepted, agreementText }) });
      const payload = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not save signature");
      onSigned();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save signature");
    } finally {
      setBusy(false);
    }
  }

  if (!isRecurring) {
    return <div className="modal-backdrop" onClick={onClose}><section className="modal service-plan-modal" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={onClose} aria-label="Close"><X size={17} /></button><p className="eyebrow">Invoice · {customerName}</p><h2>{servicePlan}</h2><p className="modal-service">Amount due: <strong>{formatCents(amountCents)}</strong></p><p className="modal-service">This is a one-time charge — no signature is required. Collect payment directly in Stripe.</p><button type="button" className="primary-button full-width" onClick={onClose}>Close</button></section></div>;
  }

  return <div className="modal-backdrop"><section className="modal service-plan-modal"><button className="modal-close" onClick={onClose} aria-label="Close"><X size={17} /></button><p className="eyebrow">Invoice · {customerName}</p><h2>{servicePlan}</h2><p className="modal-service">Amount due: <strong>{formatCents(amountCents)}</strong></p><div className="signature-box">
    <p className="card-required-note"><CreditCard size={14} /> Payment is being collected separately in Stripe. This just captures the customer's agreement and signature.</p>
    <label className="input-label">Minimum # of visits before cancel anytime<input type="number" min={1} step={1} value={minimumVisits} onChange={(event) => setMinimumVisits(Math.max(1, Number(event.target.value) || 1))} style={{ maxWidth: 120 }} /></label>
    <div className="agreement-card">
      <div className="agreement-card-header"><span className="agreement-card-title"><FileSignature size={15} /> Service Agreement</span>{editingAgreement ? <button type="button" className="text-button" onClick={() => setEditingAgreement(false)}><Check size={13} /> Done</button> : <button type="button" className="text-button" onClick={() => setEditingAgreement(true)}><Pencil size={13} /> Edit</button>}</div>
      {editingAgreement ? <textarea className="agreement-text-input" value={agreementText} onChange={(event) => setAgreementText(event.target.value)} rows={6} autoFocus /> : <p className="agreement-card-body">{agreementText}</p>}
    </div>
    <label className="input-label">Printed name<input value={signatureName} onChange={(event) => setSignatureName(event.target.value)} /></label><p className="input-label">Draw signature</p><SignaturePad onChange={setSignatureImage} /><label className="agreement-check"><input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} /> I agree to this service agreement.</label>
  </div>{message && <p className="form-error">{message}</p>}<button className="primary-button full-width" disabled={!canSave || busy} onClick={saveSignature}>{busy ? "Saving..." : "Sign and save"}<span><Check size={15} /></span></button></section></div>;
}
