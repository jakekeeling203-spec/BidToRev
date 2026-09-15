"use client";

import { useState } from "react";
import { X, ArrowRight, Check, CreditCard } from "lucide-react";

type QuoteLine = { interval: "oneTime" | "quarterly" | "biAnnual" | "annual"; label: string; cents: number };
type CreatedAgreement = { id: string; servicePlan: string; amountCents: number; interval: "ONE_TIME" | "QUARTERLY" | "BI_ANNUAL" | "ANNUAL" };

type InvoiceCreateFormProps = { jobId: string; service: string; quotes: QuoteLine[]; onClose: () => void; onCreated: (agreement: CreatedAgreement) => void };

const COLORS = ["coral", "mint", "blue"] as const;

function formatCents(cents: number) {
  return `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function defaultDueDate() {
  const date = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  return date.toISOString().slice(0, 10);
}

export default function InvoiceCreateForm({ jobId, service, quotes, onClose, onCreated }: InvoiceCreateFormProps) {
  const [selectedInterval, setSelectedInterval] = useState(quotes[0]?.interval);
  const [dueDate, setDueDate] = useState(defaultDueDate());
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function createInvoice() {
    if (!selectedInterval) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/crm/jobs/${jobId}/invoices`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ interval: selectedInterval, dueDate }) });
      const payload = await response.json() as { agreement?: CreatedAgreement; error?: string };
      if (!response.ok || !payload.agreement) throw new Error(payload.error ?? "Could not create invoice");
      onCreated(payload.agreement);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create invoice");
    } finally {
      setBusy(false);
    }
  }

  return <div className="modal-backdrop" onClick={onClose}><section className="modal service-plan-modal" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={onClose} aria-label="Close"><X size={17} /></button><p className="eyebrow">Invoicing</p><h2>Create an invoice for {service.toLowerCase()}</h2><p className="modal-service">This reflects the quote given to the customer for this job. Next you'll capture the agreement and signature (if this is a recurring plan). Payment is collected separately in Stripe.</p>{quotes.length === 0 ? <p className="form-error">This job has no quote on file.</p> : <div className="plan-grid">{quotes.map((quote, index) => <button className={`plan-card ${COLORS[index % COLORS.length]} ${selectedInterval === quote.interval ? "selected" : ""}`} key={quote.interval} onClick={() => setSelectedInterval(quote.interval)}><span className="plan-check">{selectedInterval === quote.interval ? <Check size={13} /> : ""}</span>{quote.interval !== "oneTime" && <span className="plan-badge">Service Plan</span>}<strong>{quote.label}</strong><b>{formatCents(quote.cents)}</b></button>)}</div>}{selectedInterval && selectedInterval !== "oneTime" && <p className="card-required-note"><CreditCard size={14} /> Service plans require a card on file, saved separately in Stripe when payment is collected.</p>}<label className="input-label">Due date<input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} /></label>{message && <p className="form-error">{message}</p>}<button className="primary-button full-width" disabled={!selectedInterval || busy} onClick={createInvoice}>{busy ? "Creating invoice..." : "Continue"}<span><ArrowRight size={15} /></span></button></section></div>;
}
