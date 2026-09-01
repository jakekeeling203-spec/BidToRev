"use client";

import { useState } from "react";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import SignaturePad from "@/app/components/SignaturePad";
import { useStripePromise } from "@/app/hooks/useStripePromise";

export type PlanQuote = { interval: "oneTime" | "quarterly" | "biAnnual" | "annual"; label: string; cents: number };

type ServicePlanOfferProps = { customerId: string; jobId: string; customerName: string; service: string; quotes: PlanQuote[]; onClose: () => void };

const COLORS = ["coral", "mint", "blue"] as const;

function formatCents(cents: number) {
  return `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function PaymentStep({ amountCents, payerName, onPaid }: { amountCents: number; payerName: string; onPaid: () => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [succeeded, setSucceeded] = useState(false);

  async function pay(event: React.FormEvent) {
    event.preventDefault();
    if (!stripe || !elements) return;
    setBusy(true);
    setMessage(null);
    const result = await stripe.confirmPayment({
      elements,
      redirect: "if_required",
      confirmParams: { payment_method_data: { billing_details: { name: payerName } } },
    });
    if (result.error) {
      setMessage(result.error.message ?? "Payment failed. Please try again.");
      setBusy(false);
      return;
    }
    setSucceeded(true);
    setBusy(false);
  }

  if (succeeded) {
    return <>
      <p className="payment-ready">Payment received. Thank you!</p>
      <button type="button" className="primary-button full-width" onClick={onPaid}>Done<span>→</span></button>
    </>;
  }

  return <form onSubmit={pay}>
    <PaymentElement />
    {message && <p className="form-error">{message}</p>}
    <button className="primary-button full-width" disabled={!stripe || busy}>{busy ? "Processing payment..." : `Pay ${formatCents(amountCents)}`}<span>→</span></button>
  </form>;
}

export default function ServicePlanOffer({ customerId, jobId, customerName, service, quotes, onClose }: ServicePlanOfferProps) {
  const { stripePromise } = useStripePromise();
  const [selectedInterval, setSelectedInterval] = useState(quotes[0]?.interval);
  const [signatureName, setSignatureName] = useState(customerName);
  const [signatureImage, setSignatureImage] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const selectedQuote = quotes.find((quote) => quote.interval === selectedInterval);
  const isServicePlan = selectedQuote?.interval !== "oneTime";

  async function startCheckout() {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/service-plans/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ customerId, jobId, interval: selectedInterval, signatureName, signatureImage, accepted }) });
      const payload = await response.json() as { clientSecret?: string; error?: string };
      if (!response.ok || !payload.clientSecret) throw new Error(payload.error ?? "Unable to start payment");
      setClientSecret(payload.clientSecret);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to start payment");
    } finally {
      setBusy(false);
    }
  }

  if (clientSecret && selectedQuote) {
    return <div className="modal-backdrop"><section className="modal service-plan-modal"><button className="modal-close" onClick={onClose} aria-label="Close">×</button><p className="eyebrow">Payment · {customerName}</p><h2>Complete payment</h2><p className="modal-service">Card, Apple Pay, or Google Pay — tap to pay below.</p>{!stripePromise ? <p className="form-error">Connect Stripe in Payments settings to enable payments.</p> : <Elements stripe={stripePromise} options={{ clientSecret, appearance: { theme: "stripe", variables: { colorPrimary: "#174b3c", fontFamily: "DM Sans, sans-serif", borderRadius: "7px" } } }}><PaymentStep amountCents={selectedQuote.cents} payerName={signatureName} onPaid={onClose} /></Elements>}</section></div>;
  }

  return <div className="modal-backdrop"><section className="modal service-plan-modal"><button className="modal-close" onClick={onClose} aria-label="Close">×</button><p className="eyebrow">Payment · {customerName}</p><h2>Collect payment for {service.toLowerCase()}.</h2><p className="modal-service">This reflects the quote given to the customer for this job.</p>{quotes.length === 0 ? <p className="form-error">This job has no quote on file.</p> : <div className="plan-grid">{quotes.map((quote, index) => <button className={`plan-card ${COLORS[index % COLORS.length]} ${selectedInterval === quote.interval ? "selected" : ""}`} key={quote.interval} onClick={() => setSelectedInterval(quote.interval)}><span className="plan-check">{selectedInterval === quote.interval ? "✓" : ""}</span>{quote.interval !== "oneTime" && <span className="plan-badge">Service Plan</span>}<strong>{quote.label}</strong><b>{formatCents(quote.cents)}</b></button>)}</div>}<div className="signature-box"><label className="input-label">Printed name<input value={signatureName} onChange={(event) => setSignatureName(event.target.value)} /></label><p className="input-label">Draw signature</p><SignaturePad onChange={setSignatureImage} /><label className="agreement-check"><input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} /> {isServicePlan ? "I agree to this recurring service plan and authorize this payment." : "I agree to this one-time charge and authorize this payment."}</label></div>{message && <p className="form-error">{message}</p>}<button className="primary-button full-width" disabled={!accepted || !signatureName.trim() || !signatureImage || !selectedInterval || busy} onClick={startCheckout}>{busy ? "Preparing payment..." : "Sign and continue to payment"}<span>→</span></button><p className="secure-note">Secure payment by Stripe · card details never touch BidToRev</p></section></div>;
}
