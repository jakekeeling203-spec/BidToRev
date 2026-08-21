"use client";

import { useState } from "react";
import { CardElement, Elements, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";

const stripePromise = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
  ? loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY)
  : null;

type CardOnFileFormProps = { customerId: string; customerName: string; onComplete: () => void };

function CardForm({ customerId, customerName, onComplete }: CardOnFileFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function saveCard() {
    if (!stripe || !elements) {
      setMessage("Stripe is not configured yet.");
      return;
    }

    setBusy(true);
    setMessage(null);

    try {
      const response = await fetch("/api/billing/setup-intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId }),
      });
      const payload = await response.json() as { clientSecret?: string; error?: string };

      if (!response.ok || !payload.clientSecret) {
        throw new Error(payload.error ?? "Unable to start card setup");
      }

      const result = await stripe.confirmCardSetup(payload.clientSecret, {
        payment_method: {
          card: elements.getElement(CardElement)!,
          billing_details: { name: customerName },
        },
      });

      if (result.error) {
        throw new Error(result.error.message ?? "Card setup failed");
      }

      setMessage("Card saved securely for future service-plan payments.");
      onComplete();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Card setup failed");
    } finally {
      setBusy(false);
    }
  }

  return <div className="card-on-file-form"><div className="stripe-card-field"><CardElement options={{ style: { base: { color: "#17231f", fontFamily: "DM Sans, sans-serif", fontSize: "14px", "::placeholder": { color: "#7b857e" } }, invalid: { color: "#bd6857" } } }} /></div><button className="primary-button full-width" disabled={busy || !stripe} onClick={saveCard}>{busy ? "Saving securely..." : "Save card for service plans"} <span>→</span></button>{message && <p className="card-message">{message}</p>}</div>;
}

export default function CardOnFileForm(props: CardOnFileFormProps) {
  if (!stripePromise) {
    return <p className="card-message">Add the Stripe publishable key to enable card setup.</p>;
  }

  return <Elements stripe={stripePromise}><CardForm {...props} /></Elements>;
}
