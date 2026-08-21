"use client";

import { useState } from "react";

type ServicePlanOfferProps = { customerId: string; jobId: string; customerName: string; service: string; onClose: () => void };

const plans = [
  { key: "one_time", title: "One-time clean", price: "$180", detail: "A single return visit when you need it.", color: "coral", featured: false },
  { key: "annual", title: "Annual maintenance", price: "$420", detail: "One professional clean every year.", color: "mint", featured: true },
  { key: "biannual", title: "Biannual maintenance", price: "$720", detail: "Two scheduled cleans every year.", color: "blue", featured: false },
] as const;

export default function ServicePlanOffer({ customerId, jobId, customerName, service, onClose }: ServicePlanOfferProps) {
  const [selectedPlan, setSelectedPlan] = useState("annual");
  const [signatureName, setSignatureName] = useState(customerName);
  const [accepted, setAccepted] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function startPayment() {
    setBusy(true);
    setStatus(null);
    try {
      const response = await fetch("/api/service-plans/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ customerId, jobId, planKey: selectedPlan, signatureName, accepted }) });
      const payload = await response.json() as { clientSecret?: string; error?: string };
      if (!response.ok || !payload.clientSecret) throw new Error(payload.error ?? "Unable to start payment");
      setStatus("Payment ready. Hand the reader to the customer to tap their card.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Unable to start payment");
    } finally {
      setBusy(false);
    }
  }

  return <div className="modal-backdrop"><section className="modal service-plan-modal"><button className="modal-close" onClick={onClose} aria-label="Close">×</button><p className="eyebrow">Service plan offer · {customerName}</p><h2>Keep {service.toLowerCase()} looking its best.</h2><p className="modal-service">Choose the plan that works best for your home. Your next visit will be scheduled after payment.</p><div className="plan-grid">{plans.map((plan) => <button className={`plan-card ${plan.color} ${selectedPlan === plan.key ? "selected" : ""}`} key={plan.key} onClick={() => setSelectedPlan(plan.key)}><span className="plan-check">{selectedPlan === plan.key ? "✓" : ""}</span>{plan.featured && <span className="plan-badge">Most popular</span>}<strong>{plan.title}</strong><b>{plan.price}</b><small>{plan.detail}</small></button>)}</div><div className="signature-box"><label className="input-label">Customer signature<input value={signatureName} onChange={(event) => setSignatureName(event.target.value)} /></label><label className="agreement-check"><input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} /> I agree to the selected service plan and authorize this payment.</label></div>{status && <p className="payment-ready">{status}</p>}<button className="primary-button full-width" disabled={!accepted || !signatureName.trim() || busy} onClick={startPayment}>{busy ? "Preparing payment..." : "Sign and prepare card tap"}<span>→</span></button><p className="secure-note">Secure payment by Stripe · card details never touch BidToRev</p></section></div>;
}
