"use client";

import { useEffect, useState } from "react";
import { loadStripe, type Stripe } from "@stripe/stripe-js";

type StripeSettingsResponse = {
  mode: "connect" | "manual" | "none";
  publishableKey?: string | null;
  connectedAccountId?: string | null;
};

export function useStripePromise() {
  const [stripePromise, setStripePromise] = useState<Promise<Stripe | null> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/settings/stripe")
      .then((response) => response.json() as Promise<StripeSettingsResponse>)
      .then((data) => {
        if (data.mode === "connect" && data.publishableKey && data.connectedAccountId) {
          setStripePromise(loadStripe(data.publishableKey, { stripeAccount: data.connectedAccountId }));
        } else if (data.mode === "manual" && data.publishableKey) {
          setStripePromise(loadStripe(data.publishableKey));
        } else {
          setStripePromise(null);
        }
      })
      .catch(() => setStripePromise(null))
      .finally(() => setLoading(false));
  }, []);

  return { stripePromise, loading };
}
