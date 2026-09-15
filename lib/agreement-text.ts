const INTERVAL_LABELS: Record<string, string> = {
  QUARTERLY: "every 3 months",
  BI_ANNUAL: "every 6 months",
  ANNUAL: "every 12 months",
};

export function recurringAgreementText(params: { tenantName: string; customerName: string; servicePlan: string; amountCents: number; interval: string; minimumVisits: number }) {
  const cadence = INTERVAL_LABELS[params.interval] ?? "on a recurring basis";
  const amount = `$${(params.amountCents / 100).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
  const visits = Math.max(1, Math.round(params.minimumVisits));
  const cancelClause = visits <= 1
    ? "This plan may be cancelled at any time by either party."
    : `A minimum of ${visits} visits is required before this plan may be cancelled; after that, it may be cancelled at any time by either party.`;
  return `This authorizes ${params.tenantName} to bill ${params.customerName} ${amount} ${cadence} for ${params.servicePlan}, automatically, until this plan is cancelled. ${cancelClause}`;
}
