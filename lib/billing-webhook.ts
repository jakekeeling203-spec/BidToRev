import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";

const CADENCE_MONTHS: Record<string, number> = {
  QUARTERLY: 3,
  BI_ANNUAL: 6,
  ANNUAL: 12,
};

export async function scheduleRecurringJob(agreementId: string, fromJobId?: string) {
  const agreement = await prisma.signedAgreement.findUnique({
    where: { id: agreementId },
    select: { id: true, tenantId: true, customerId: true, jobId: true, interval: true, status: true },
  });
  if (!agreement || !agreement.jobId) return;
  if (agreement.status === "VOIDED") return;

  const cadenceMonths = CADENCE_MONTHS[agreement.interval];
  if (!cadenceMonths) return;

  // The chain continues forever (each completed visit schedules the next) until the plan is
  // terminated, so the guard here is "is a visit already waiting to happen", not "has one ever existed".
  const upcoming = await prisma.job.findFirst({ where: { tenantId: agreement.tenantId, recurringSourceId: agreement.id, status: { in: ["SCHEDULED", "IN_PROGRESS"] } }, select: { id: true } });
  if (upcoming) return;

  const sourceJob = await prisma.job.findUnique({
    where: { tenantId_id: { tenantId: agreement.tenantId, id: fromJobId ?? agreement.jobId } },
    select: {
      title: true, address: true, assignedToId: true,
      oneTimeQuoteCents: true, quarterlyQuoteCents: true, biAnnualQuoteCents: true, annualQuoteCents: true,
      scheduledAt: true,
      services: { select: { id: true } },
    },
  });
  if (!sourceJob) return;

  const anchor = sourceJob.scheduledAt ?? new Date();
  const nextScheduledAt = new Date(anchor);
  nextScheduledAt.setMonth(nextScheduledAt.getMonth() + cadenceMonths);

  await prisma.job.create({
    data: {
      tenantId: agreement.tenantId,
      customerId: agreement.customerId,
      assignedToId: sourceJob.assignedToId,
      title: sourceJob.title,
      address: sourceJob.address,
      services: { connect: sourceJob.services.map((service) => ({ id: service.id })) },
      oneTimeQuoteCents: sourceJob.oneTimeQuoteCents,
      quarterlyQuoteCents: sourceJob.quarterlyQuoteCents,
      biAnnualQuoteCents: sourceJob.biAnnualQuoteCents,
      annualQuoteCents: sourceJob.annualQuoteCents,
      scheduledAt: nextScheduledAt,
      status: "SCHEDULED",
      notes: "Auto-scheduled recurring visit",
      recurringSourceId: agreement.id,
    },
  });
}

// Called whenever a job is marked COMPLETED. If that job is part of a recurring service plan
// (either the original signed job, or a later visit in the chain), schedules the next visit.
export async function scheduleNextRecurringVisit(tenantId: string, jobId: string) {
  const job = await prisma.job.findUnique({ where: { tenantId_id: { tenantId, id: jobId } }, select: { id: true, recurringSourceId: true } });
  if (!job) return;

  const agreementId = job.recurringSourceId
    ?? (await prisma.signedAgreement.findFirst({ where: { tenantId, jobId: job.id, status: "SIGNED" }, select: { id: true } }))?.id;
  if (!agreementId) return;

  await scheduleRecurringJob(agreementId, job.id);
}

export async function handleStripeBillingEvent(event: Stripe.Event) {
  if (event.type === "setup_intent.succeeded") {
    const setupIntent = event.data.object as Stripe.SetupIntent;
    const paymentMethodId = typeof setupIntent.payment_method === "string" ? setupIntent.payment_method : setupIntent.payment_method?.id;
    const stripeCustomerId = typeof setupIntent.customer === "string" ? setupIntent.customer : setupIntent.customer?.id;

    if (stripeCustomerId && paymentMethodId) {
      await prisma.customer.update({
        where: { stripeCustomerId },
        data: { defaultPaymentMethodId: paymentMethodId, cardOnFileStatus: "READY" },
      });
    }
  }

  if (event.type === "setup_intent.setup_failed") {
    const setupIntent = event.data.object as Stripe.SetupIntent;
    const stripeCustomerId = typeof setupIntent.customer === "string" ? setupIntent.customer : setupIntent.customer?.id;

    if (stripeCustomerId) {
      await prisma.customer.update({
        where: { stripeCustomerId },
        data: { cardOnFileStatus: "FAILED" },
      });
    }
  }

  if (event.type === "payment_intent.succeeded" || event.type === "payment_intent.payment_failed") {
    const paymentIntent = event.data.object as Stripe.PaymentIntent;
    const succeeded = event.type === "payment_intent.succeeded";

    const updated = await prisma.signedAgreement.updateMany({
      where: { stripePaymentIntentId: paymentIntent.id },
      data: { paymentStatus: succeeded ? "SUCCEEDED" : "FAILED" },
    });

    if (succeeded && updated.count > 0) {
      const agreement = await prisma.signedAgreement.findUnique({ where: { stripePaymentIntentId: paymentIntent.id }, select: { id: true } });
      if (agreement) await scheduleRecurringJob(agreement.id);
    }
  }
}
