"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useAuth, useClerk, useOrganization, useUser } from "@clerk/nextjs";
import CardOnFileForm from "@/app/components/CardOnFileForm";
import ServicePlanOffer, { type PlanQuote } from "@/app/components/ServicePlanOffer";
import CustomerCreateForm from "@/app/components/CustomerCreateForm";
import JobCreateForm from "@/app/components/JobCreateForm";
import ServiceCreateForm from "@/app/components/ServiceCreateForm";

type ApiCustomer = { id: string; name: string; phone: string | null; email: string | null; status: "CURRENT" | "FORMER"; addressLine1: string | null; city: string | null; state: string | null; postalCode: string | null; cardOnFileStatus: string };
type ApiJob = { id: string; customerId: string; title: string; address: string; oneTimeQuoteCents: number | null; quarterlyQuoteCents: number | null; biAnnualQuoteCents: number | null; annualQuoteCents: number | null; scheduledAt: string | null; status: "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED"; assignedTo: { name: string } | null; customer: { name: string } };
type ApiAgreement = { id: string; customerId: string; jobId: string | null; servicePlan: string; amountCents: number; status: "DRAFT" | "PENDING" | "SIGNED" | "VOIDED"; paymentStatus: "NOT_STARTED" | "REQUIRES_ACTION" | "SUCCEEDED" | "FAILED"; updatedAt: string; customer: { name: string } };
type ApiService = { id: string; name: string; description: string | null };
type OverviewPayload = { customers: ApiCustomer[]; jobs: ApiJob[]; agreements: ApiAgreement[]; services: ApiService[]; isEmpty: boolean };

type QuoteLine = PlanQuote;
type Job = { id: string; customerId: string; date: string | null; time: string; customer: string; service: string; address: string; quotes: QuoteLine[]; tech: string; status: ApiJob["status"]; statusLabel: string; color: string };
type CustomerRecord = { id: string; initials: string; name: string; phone: string; email: string; address: string; status: "Current" | "Former"; jobs: { service: string; date: string; status: string; amount: string }[]; color: string };

const PALETTE = ["coral", "mint", "yellow", "blue", "purple"] as const;

function colorFor(id: string) {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) hash = (hash * 31 + id.charCodeAt(index)) >>> 0;
  return PALETTE[hash % PALETTE.length];
}

function formatRole(role: string | null | undefined) {
  if (!role) return "Team member";
  const cleaned = role.replace(/^org:/, "");
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function initialsFrom(name: string | null | undefined) {
  if (!name?.trim()) return "?";
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1]?.[0] ?? "" : "")).toUpperCase();
}

function statusLabelFor(status: ApiJob["status"]) {
  switch (status) {
    case "SCHEDULED": return "Confirmed";
    case "IN_PROGRESS": return "In progress";
    case "COMPLETED": return "Completed";
    case "CANCELLED": return "Cancelled";
  }
}

function formatAddress(customer: Pick<ApiCustomer, "addressLine1" | "city" | "state" | "postalCode">) {
  const line = [customer.addressLine1, [customer.city, customer.state].filter(Boolean).join(", "), customer.postalCode].filter(Boolean).join(", ");
  return line || "No address on file";
}

function formatCents(cents: number) {
  return `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function quotesFor(job: ApiJob): QuoteLine[] {
  const lines: [QuoteLine["interval"], string, number | null][] = [["oneTime", "One time", job.oneTimeQuoteCents], ["quarterly", "Quarterly", job.quarterlyQuoteCents], ["biAnnual", "Biannual", job.biAnnualQuoteCents], ["annual", "Annual", job.annualQuoteCents]];
  return lines.filter((line): line is [QuoteLine["interval"], string, number] => line[2] !== null).map(([interval, label, cents]) => ({ interval, label, cents }));
}

function formatQuotes(quotes: QuoteLine[]) {
  if (quotes.length === 0) return "No quote on file";
  return quotes.map((quote) => `${quote.label} ${formatCents(quote.cents)}`).join(" · ");
}

function toViewJob(job: ApiJob): Job {
  const scheduled = job.scheduledAt ? new Date(job.scheduledAt) : null;
  return {
    id: job.id,
    customerId: job.customerId,
    date: scheduled ? scheduled.toISOString().slice(0, 10) : null,
    time: scheduled ? scheduled.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : "Unscheduled",
    customer: job.customer.name,
    service: job.title,
    address: job.address,
    quotes: quotesFor(job),
    tech: job.assignedTo ? initialsFrom(job.assignedTo.name) : "—",
    status: job.status,
    statusLabel: statusLabelFor(job.status),
    color: colorFor(job.customerId),
  };
}

function toViewCustomer(customer: ApiCustomer, jobs: Job[]): CustomerRecord {
  const customerJobs = jobs
    .filter((job) => job.customerId === customer.id)
    .map((job) => ({ service: job.service, date: job.date ? new Date(`${job.date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "Unscheduled", status: job.statusLabel, amount: formatQuotes(job.quotes) }));
  return {
    id: customer.id,
    initials: initialsFrom(customer.name),
    name: customer.name,
    phone: customer.phone ?? "—",
    email: customer.email ?? "—",
    address: formatAddress(customer),
    status: customer.status === "CURRENT" ? "Current" : "Former",
    jobs: customerJobs,
    color: colorFor(customer.id),
  };
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function CalendarView({ jobs, onSelectJob, onNewJob }: { jobs: Job[]; onSelectJob: (job: Job) => void; onNewJob: () => void }) {
  const [monthOffset, setMonthOffset] = useState(0);
  const [filter, setFilter] = useState<"All" | "Upcoming" | "Past">("All");
  const today = todayKey();
  const month = new Date(new Date().getFullYear(), new Date().getMonth() + monthOffset, 1);
  const monthKey = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`;
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const leadingDays = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
  const scheduledJobs = jobs.filter((job): job is Job & { date: string } => job.date !== null);
  const visibleJobs = scheduledJobs.filter((job) => {
    const inMonth = job.date.startsWith(monthKey);
    const isPast = job.date < today;
    return inMonth && (filter === "All" || (filter === "Past" && isPast) || (filter === "Upcoming" && !isPast));
  });
  const monthJobs = scheduledJobs.filter((job) => job.date.startsWith(monthKey));
  const calendarDays = Array.from({ length: leadingDays + daysInMonth }, (_, index) => index < leadingDays ? null : index - leadingDays + 1);

  return <>
    <div className="page-heading"><div><p className="eyebrow">Schedule overview</p><h1>Job calendar</h1><p className="subheading">See completed work, today&apos;s route, and what&apos;s coming next.</p></div><button className="primary-button" onClick={onNewJob}><span>＋</span> New job</button></div>
    <div className="calendar-toolbar"><div className="month-controls"><button className="circle-button" onClick={() => setMonthOffset((value) => value - 1)} aria-label="Previous month">‹</button><strong>{month.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</strong><button className="circle-button" onClick={() => setMonthOffset((value) => value + 1)} aria-label="Next month">›</button><button className="today-button" onClick={() => setMonthOffset(0)}>Today</button></div><div className="customer-filters">{["All", "Upcoming", "Past"].map((item) => <button className={filter === item ? "filter-button active" : "filter-button"} key={item} onClick={() => setFilter(item as "All" | "Upcoming" | "Past")}>{item}<span>{item === "All" ? monthJobs.length : monthJobs.filter((job) => item === "Past" ? job.date < today : job.date >= today).length}</span></button>)}</div></div>
    <section className="panel calendar-panel"><div className="calendar-weekdays">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <span key={day}>{day}</span>)}</div><div className="calendar-grid">{calendarDays.map((day, index) => { const dayJobs = day ? visibleJobs.filter((job) => Number(job.date.slice(-2)) === day) : []; const dayKey = day ? `${monthKey}-${String(day).padStart(2, "0")}` : null; const isToday = dayKey === today; return <div className={isToday ? "calendar-day today" : "calendar-day"} key={`${monthKey}-${index}`}>{day && <><span className="day-number">{day}</span><div className="day-jobs">{dayJobs.map((job) => <button className={`calendar-event ${job.color}`} key={job.id} onClick={() => onSelectJob(job)}><span>{job.time}</span><strong>{job.customer}</strong><small>{job.service}</small></button>)}</div></>}</div>; })}</div></section>
    <div className="calendar-list"><h2>All jobs in this month</h2>{monthJobs.length === 0 ? <p className="empty-calendar">No jobs scheduled for this month.</p> : monthJobs.slice().sort((a, b) => a.date.localeCompare(b.date)).map((job) => <button className="calendar-list-row" key={`list-${job.id}`} onClick={() => onSelectJob(job)}><span className={`job-marker ${job.color}`} /><span><strong>{new Date(`${job.date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })} · {job.customer}</strong><small>{job.time} · {job.service}</small></span><span className={`status ${job.statusLabel.toLowerCase().replace(" ", "-")}`}>{job.statusLabel}</span><span className="row-arrow">›</span></button>)}</div>
  </>;
}

function ServicesView({ services, onAddService }: { services: ApiService[]; onAddService: () => void }) {
  return <>
    <div className="page-heading"><div><p className="eyebrow">Service catalog</p><h1>Services you offer</h1><p className="subheading">The services you quote and schedule for customers.</p></div><button className="primary-button" onClick={onAddService}><span>＋</span> Add service</button></div>
    <section className="panel services-panel">{services.length === 0 ? <p className="empty-calendar" style={{ padding: "22px" }}>No services yet. Add the first one you offer.</p> : services.map((service) => <div className="service-row" key={service.id}><span><strong>{service.name}</strong>{service.description && <small>{service.description}</small>}</span></div>)}</section>
  </>;
}

function JobsView({ jobs, onSelectJob, onNewJob }: { jobs: Job[]; onSelectJob: (job: Job) => void; onNewJob: () => void }) {
  const today = todayKey();
  const upcomingJobs = jobs
    .filter((job) => job.status !== "COMPLETED" && job.status !== "CANCELLED" && (job.date === null || job.date >= today))
    .slice()
    .sort((a, b) => (a.date ?? "9999-99-99").localeCompare(b.date ?? "9999-99-99"));

  return <>
    <div className="page-heading"><div><p className="eyebrow">Upcoming work</p><h1>Jobs</h1><p className="subheading">Everything scheduled or waiting to be scheduled.</p></div><button className="primary-button" onClick={onNewJob}><span>＋</span> New job</button></div>
    <div className="calendar-list">{upcomingJobs.length === 0 ? <p className="empty-calendar">No upcoming jobs.</p> : upcomingJobs.map((job) => <button className="calendar-list-row" key={job.id} onClick={() => onSelectJob(job)}><span className={`job-marker ${job.color}`} /><span><strong>{job.date ? new Date(`${job.date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "Unscheduled"} · {job.customer}</strong><small>{job.time} · {job.service}</small></span><span className={`status ${job.statusLabel.toLowerCase().replace(" ", "-")}`}>{job.statusLabel}</span><span className="row-arrow">›</span></button>)}</div>
  </>;
}

type StripeSettings = { mode: "connect" | "manual" | "none"; connected: boolean; connectAvailable: boolean; connectAuthorizeUrl: string; connectedAccountId: string | null; publishableKey: string | null; secretKeyMasked: string | null; webhookSecretMasked: string | null; webhookUrl: string };

function PaymentsView({ agreements, onOpenStripeSetup, connectMessage }: { agreements: ApiAgreement[]; onOpenStripeSetup: () => void; connectMessage: { text: string; error: boolean } | null }) {
  const completedPayments = agreements.filter((agreement) => agreement.paymentStatus === "SUCCEEDED");

  return <>
    <div className="page-heading"><div><p className="eyebrow">Payments</p><h1>Payment history</h1><p className="subheading">Every payment collected through BidToRev.</p></div><button className="secondary-button" onClick={onOpenStripeSetup}><span>⚙</span> Stripe setup</button></div>
    {connectMessage && <p className={connectMessage.error ? "form-error" : "payment-ready"}>{connectMessage.text}</p>}
    <section className="panel payments-panel">{completedPayments.length === 0 ? <p className="empty-calendar" style={{ padding: "22px" }}>No payments collected yet.</p> : completedPayments.map((agreement) => <div className="payment-row" key={agreement.id}><span className="payment-row-main"><strong>{agreement.customer.name}</strong><small>{agreement.servicePlan}</small></span><b>{formatCents(agreement.amountCents)}</b><span className="payment-row-date">{new Date(agreement.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span></div>)}</section>
  </>;
}

function StripeSetupModal({ onClose }: { onClose: () => void }) {
  const [settings, setSettings] = useState<StripeSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ secretKey: "", publishableKey: "", webhookSecret: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [copied, setCopied] = useState(false);
  const [showManual, setShowManual] = useState(false);

  function load() {
    setLoading(true);
    fetch("/api/settings/stripe")
      .then((response) => response.json() as Promise<StripeSettings>)
      .then((data) => { setSettings(data); setForm((current) => ({ ...current, publishableKey: data.mode === "manual" ? (data.publishableKey ?? "") : "" })); setShowManual(data.mode === "manual"); })
      .catch(() => setMessage({ text: "Could not load Stripe settings", error: true }))
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin) return;
      if (event.data?.source !== "stripe-connect") return;
      setMessage({ text: event.data.status === "connected" ? "Stripe connected." : "Could not connect Stripe. Please try again.", error: event.data.status !== "connected" });
      load();
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  function connectWithStripe() {
    if (!settings) return;
    const popup = window.open(settings.connectAuthorizeUrl, "stripe-connect", "width=520,height=720");
    if (!popup) window.location.href = settings.connectAuthorizeUrl;
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/settings/stripe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const payload = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not save Stripe settings");
      setForm((current) => ({ ...current, secretKey: "", webhookSecret: "" }));
      setMessage({ text: "Stripe settings saved.", error: false });
      load();
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Could not save Stripe settings", error: true });
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    if (!window.confirm("Disconnect Stripe for this company? Card setup and payments will stop working until reconnected.")) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/settings/stripe", { method: "DELETE" });
      if (!response.ok) throw new Error("Could not disconnect Stripe");
      setForm({ secretKey: "", publishableKey: "", webhookSecret: "" });
      load();
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Could not disconnect Stripe", error: true });
    } finally {
      setBusy(false);
    }
  }

  function copyWebhookUrl() {
    if (!settings) return;
    navigator.clipboard.writeText(settings.webhookUrl).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }).catch(() => undefined);
  }

  return <div className="modal-backdrop" onClick={onClose}><section className="modal stripe-setup-modal" onClick={(event) => event.stopPropagation()}><button type="button" className="modal-close" onClick={onClose} aria-label="Close">×</button><p className="eyebrow">Payments</p><h2>Connect Stripe</h2><p className="modal-service">Let this company save cards and collect payment.</p>
    {loading ? <p className="modal-service">Loading Stripe settings...</p> : <>
      <span className={settings?.connected ? "stripe-status connected" : "stripe-status"}>{settings?.mode === "connect" ? "Connected via Stripe Connect" : settings?.mode === "manual" ? "Connected manually" : "Not connected"}</span>

      {settings?.mode === "connect" ? <>
        <p className="modal-service">This company's payments go straight to its own Stripe account ({settings.connectedAccountId ? `account ••••${settings.connectedAccountId.slice(-4)}` : "connected"}).</p>
        {message && <p className={message.error ? "form-error" : "payment-ready"}>{message.text}</p>}
        <button type="button" className="secondary-button delete-button" disabled={busy} onClick={disconnect}>Disconnect</button>
      </> : <>
        {settings?.connectAvailable ? <button type="button" className="primary-button full-width" onClick={connectWithStripe}>Connect with Stripe<span>→</span></button> : <p className="form-error">Stripe Connect isn't set up for this app yet. Use manual setup below instead.</p>}
        <p className="modal-service">A small Stripe window opens to sign in or create an account — this page stays put, and the window closes itself when you're done.</p>

        <button type="button" className="text-button" onClick={() => setShowManual((open) => !open)}>{showManual ? "Hide manual setup" : "Or connect manually"} <span>{showManual ? "▴" : "▾"}</span></button>

        {showManual && <form onSubmit={save}>
          <div className="setup-step"><span className="setup-step-number">1</span><div className="setup-step-body">
            <h3>Create a Stripe account</h3>
            <p>Already have one? Skip to step 2. Otherwise, <a href="https://dashboard.stripe.com/register" target="_blank" rel="noreferrer">sign up for free</a> — there's no cost until you take a real payment.</p>
          </div></div>

          <div className="setup-step"><span className="setup-step-number">2</span><div className="setup-step-body">
            <h3>Copy your API keys</h3>
            <p>Open <a href="https://dashboard.stripe.com/test/apikeys" target="_blank" rel="noreferrer">Developers → API keys</a> in your Stripe Dashboard. Copy the <b>Secret key</b> and <b>Publishable key</b> and paste them below.</p>
            <label className="input-label">Secret key<input value={form.secretKey} onChange={(event) => setForm((current) => ({ ...current, secretKey: event.target.value }))} placeholder={settings?.secretKeyMasked ? `${settings.secretKeyMasked} — enter a new key to replace` : "sk_test_..."} /></label>
            <label className="input-label">Publishable key<input value={form.publishableKey} onChange={(event) => setForm((current) => ({ ...current, publishableKey: event.target.value }))} placeholder="pk_test_..." /></label>
          </div></div>

          <div className="setup-step"><span className="setup-step-number">3</span><div className="setup-step-body">
            <h3>Add a webhook endpoint</h3>
            <p>In <a href="https://dashboard.stripe.com/test/webhooks" target="_blank" rel="noreferrer">Developers → Webhooks</a>, click "Add endpoint" and paste this URL:</p>
            <div className="webhook-url-row"><input value={settings?.webhookUrl ?? ""} readOnly /><button type="button" className="secondary-button" onClick={copyWebhookUrl}>{copied ? "Copied" : "Copy"}</button></div>
            <p>Subscribe it to these events:</p>
            <div className="event-list"><span className="event-pill">setup_intent.succeeded</span><span className="event-pill">setup_intent.setup_failed</span><span className="event-pill">payment_intent.succeeded</span><span className="event-pill">payment_intent.payment_failed</span></div>
          </div></div>

          <div className="setup-step"><span className="setup-step-number">4</span><div className="setup-step-body">
            <h3>Copy the signing secret</h3>
            <p>After you create the endpoint, Stripe reveals a signing secret starting with <code>whsec_</code>. Paste it below.</p>
            <label className="input-label">Webhook secret<input value={form.webhookSecret} onChange={(event) => setForm((current) => ({ ...current, webhookSecret: event.target.value }))} placeholder={settings?.webhookSecretMasked ? `${settings.webhookSecretMasked} — enter a new value to replace` : "whsec_..."} /></label>
          </div></div>

          {message && <p className={message.error ? "form-error" : "payment-ready"}>{message.text}</p>}
          <div className="stripe-settings-actions">
            <button className="primary-button full-width" disabled={busy}>{busy ? "Saving..." : "Save Stripe settings"}</button>
            {settings?.mode === "manual" && <button type="button" className="secondary-button delete-button" disabled={busy} onClick={disconnect}>Disconnect</button>}
          </div>
        </form>}
      </>}
    </>}
  </section></div>;
}

function EmptyWorkspace({ activeNav, onNewJob, onNewCustomer }: { activeNav: string; onNewJob: () => void; onNewCustomer: () => void }) {
  const area = activeNav === "Overview" ? "your workspace" : activeNav.toLowerCase();
  return <div className="empty-workspace"><div className="empty-orbit"><span>✦</span></div><p className="eyebrow">{activeNav === "Overview" ? "Fresh workspace" : `${activeNav} is ready`}</p><h1>{activeNav === "Overview" ? "Start with a clean slate." : `No ${area} yet.`}</h1><p className="empty-copy">This company workspace is empty. Add your first customer and job to start building a complete operating history.</p><div className="empty-actions"><button className="primary-button" onClick={onNewCustomer}><span>＋</span> Add first customer</button><button className="secondary-button" onClick={onNewJob}>Create a job <span>→</span></button></div><div className="empty-checklist"><div><span>01</span><strong>Customer records</strong><small>Names, contacts, addresses, and job history</small></div><div><span>02</span><strong>Job calendar</strong><small>Upcoming routes and completed work</small></div><div><span>03</span><strong>Service plans</strong><small>Present, sign, and collect payment</small></div></div></div>;
}

function CustomerDirectory({ customers, onNewCustomer, onCustomerDeleted }: { customers: CustomerRecord[]; onNewCustomer: () => void; onCustomerDeleted: () => void }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"All" | "Current" | "Former">("All");
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const filteredCustomers = customers.filter((customer) => {
    const searchable = `${customer.name} ${customer.phone} ${customer.email} ${customer.address}`.toLowerCase();
    return (filter === "All" || customer.status === filter) && searchable.includes(query.toLowerCase());
  });

  async function deleteCustomer(customer: CustomerRecord) {
    if (!window.confirm(`Delete ${customer.name}? This also removes their jobs and service plan history. This can't be undone.`)) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const response = await fetch(`/api/crm/customers/${customer.id}`, { method: "DELETE" });
      const payload = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not delete customer");
      onCustomerDeleted();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "Could not delete customer");
      setDeleting(false);
    }
  }

  return <>
    <div className="page-heading"><div><p className="eyebrow">Customer records</p><h1>Customer directory</h1><p className="subheading">Every conversation, address, and completed job in one place.</p></div><button className="primary-button" onClick={onNewCustomer}><span>＋</span> Add customer</button></div>
    <div className="customer-toolbar"><label className="customer-search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, phone, email, or address" /></label><div className="customer-filters">{["All", "Current", "Former"].map((item) => <button className={filter === item ? "filter-button active" : "filter-button"} key={item} onClick={() => setFilter(item as "All" | "Current" | "Former")}>{item}<span>{item === "All" ? customers.length : customers.filter((customer) => customer.status === item).length}</span></button>)}</div></div>
    <div className="customer-directory-grid"><section className="panel directory-list"><div className="directory-summary"><strong>{filteredCustomers.length} customers</strong><span>Sorted by recent activity</span></div>{filteredCustomers.length === 0 ? <p className="empty-calendar">No customers match yet.</p> : filteredCustomers.map((customer) => <button className="directory-row" key={customer.id} onClick={() => setSelectedCustomer(customer)}><span className={`avatar ${customer.color}`}>{customer.initials}</span><span className="directory-main"><strong>{customer.name}</strong><small>{customer.phone} · {customer.email}</small><small>⌖ {customer.address}</small></span><span className="directory-job-count"><strong>{customer.jobs.length}</strong><small>{customer.jobs.length === 1 ? "job" : "jobs"}</small></span><span className={`customer-status ${customer.status.toLowerCase()}`}>{customer.status}</span><span className="row-arrow">›</span></button>)}</section><aside className="customer-tip"><span className="insight-spark">✦</span><strong>Customer history travels with the relationship.</strong><p>Use a customer profile before booking a new job to see previous work, quotes, and follow-up opportunities.</p></aside></div>
    {selectedCustomer && <div className="modal-backdrop" onClick={() => setSelectedCustomer(null)}><section className="modal customer-profile" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => setSelectedCustomer(null)} aria-label="Close">×</button><div className="profile-heading"><span className={`avatar ${selectedCustomer.color}`}>{selectedCustomer.initials}</span><div><p className="eyebrow">{selectedCustomer.status} customer</p><h2>{selectedCustomer.name}</h2></div></div><div className="profile-contact"><span>☎ {selectedCustomer.phone}</span><span>✉ {selectedCustomer.email}</span><span>⌖ {selectedCustomer.address}</span></div><h3>Previous jobs</h3><div className="history-list">{selectedCustomer.jobs.length === 0 ? <p className="empty-calendar">No jobs yet.</p> : selectedCustomer.jobs.map((job, index) => <div className="history-row" key={`${job.service}-${index}`}><span className="history-dot" /><span><strong>{job.service}</strong><small>{job.date} · {job.status}</small></span><b>{job.amount}</b></div>)}</div><h3>Card on file</h3><p className="card-security-note">Securely save a card for future service-plan payments. Card details go directly to Stripe.</p><CardOnFileForm customerId={selectedCustomer.id} customerName={selectedCustomer.name} onComplete={() => undefined} />{deleteError && <p className="form-error">{deleteError}</p>}<button type="button" className="secondary-button full-width delete-button" disabled={deleting} onClick={() => deleteCustomer(selectedCustomer)}>{deleting ? "Deleting..." : "Delete customer"}</button></section></div>}
  </>;
}

export default function Home() {
  const [activeNav, setActiveNav] = useState("Overview");
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [planJob, setPlanJob] = useState<Job | null>(null);
  const [showNewJob, setShowNewJob] = useState(false);
  const [showCreateCustomer, setShowCreateCustomer] = useState(false);
  const [showCreateService, setShowCreateService] = useState(false);
  const [showStripeSetup, setShowStripeSetup] = useState(false);
  const [workspaceState, setWorkspaceState] = useState<"loading" | "empty" | "ready" | "error">("loading");
  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [deletingJob, setDeletingJob] = useState(false);
  const [deleteJobError, setDeleteJobError] = useState<string | null>(null);
  const [completingJob, setCompletingJob] = useState(false);
  const [completeJobError, setCompleteJobError] = useState<string | null>(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const [topbarMenuOpen, setTopbarMenuOpen] = useState(false);
  const topbarMenuRef = useRef<HTMLDivElement>(null);
  const [stripeConnectMessage, setStripeConnectMessage] = useState<{ text: string; error: boolean } | null>(null);
  const { orgRole } = useAuth();
  const { organization } = useOrganization();
  const { user } = useUser();
  const { signOut } = useClerk();

  useEffect(() => {
    if (!userMenuOpen) return;
    function handleClickOutside(event: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) setUserMenuOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [userMenuOpen]);

  useEffect(() => {
    if (!topbarMenuOpen) return;
    function handleClickOutside(event: MouseEvent) {
      if (topbarMenuRef.current && !topbarMenuRef.current.contains(event.target as Node)) setTopbarMenuOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [topbarMenuOpen]);

  const workspaceName = organization?.name ?? "Your company";
  const adminName = user?.fullName ?? user?.primaryEmailAddress?.emailAddress ?? "Your account";
  const adminInitials = initialsFrom(user?.fullName ?? user?.primaryEmailAddress?.emailAddress);
  const roleLabel = formatRole(orgRole);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const stripeResult = params.get("stripe");
    if (params.get("tab") === "payments") setActiveNav("Payments");
    if (stripeResult === "connected") setStripeConnectMessage({ text: "Stripe connected.", error: false });
    if (stripeResult === "error") setStripeConnectMessage({ text: "Could not connect Stripe. Please try again.", error: true });
    if (params.has("tab") || params.has("stripe")) window.history.replaceState({}, "", window.location.pathname);
  }, []);

  useEffect(() => {
    fetch("/api/crm/overview")
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load workspace");
        return response.json() as Promise<OverviewPayload>;
      })
      .then((data) => { setOverview(data); setWorkspaceState(data.isEmpty ? "empty" : "ready"); })
      .catch(() => setWorkspaceState("error"));
  }, []);

  const viewJobs = useMemo(() => (overview?.jobs ?? []).map(toViewJob), [overview]);
  const viewCustomers = useMemo(() => (overview?.customers ?? []).map((customer) => toViewCustomer(customer, viewJobs)), [overview, viewJobs]);
  const agreements = overview?.agreements ?? [];
  const services = overview?.services ?? [];

  const today = todayKey();
  const currentYear = new Date().getFullYear();
  const todaysJobs = viewJobs.filter((job) => job.date === today);
  const jobsThisYear = viewJobs.filter((job) => job.date === null || Number(job.date.slice(0, 4)) === currentYear);
  const servicePlans = agreements.filter((agreement) => agreement.status === "SIGNED");
  const revenueCents = agreements.filter((agreement) => agreement.paymentStatus === "SUCCEEDED").reduce((sum, agreement) => sum + agreement.amountCents, 0);
  const completedJobIds = new Set(agreements.filter((agreement) => agreement.jobId).map((agreement) => agreement.jobId));
  const completedJobsWithoutPlan = viewJobs.filter((job) => job.status === "COMPLETED" && !completedJobIds.has(job.id));
  const recentActivity = agreements.slice(0, 4).map((agreement) => ({
    id: agreement.id,
    label: agreement.paymentStatus === "SUCCEEDED" ? `Payment received from ${agreement.customer.name}` : `Service plan signed by ${agreement.customer.name}`,
    detail: `${agreement.servicePlan} · ${formatCents(agreement.amountCents)}`,
    date: new Date(agreement.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    icon: agreement.paymentStatus === "SUCCEEDED" ? "mint" as const : "coral" as const,
    symbol: agreement.paymentStatus === "SUCCEEDED" ? "✓" : "↗",
  }));

  const refresh = () => window.location.reload();

  async function deleteJob(job: Job) {
    if (!window.confirm(`Delete the ${job.service} job for ${job.customer}? This can't be undone.`)) return;
    setDeletingJob(true);
    setDeleteJobError(null);
    try {
      const response = await fetch(`/api/crm/jobs/${job.id}`, { method: "DELETE" });
      const payload = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not delete job");
      refresh();
    } catch (error) {
      setDeleteJobError(error instanceof Error ? error.message : "Could not delete job");
      setDeletingJob(false);
    }
  }

  async function completeJob(job: Job) {
    setCompletingJob(true);
    setCompleteJobError(null);
    try {
      const response = await fetch(`/api/crm/jobs/${job.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "COMPLETED" }) });
      const payload = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not mark job completed");
      setSelectedJob(null);
      setPlanJob({ ...job, status: "COMPLETED", statusLabel: "Completed" });
      fetch("/api/crm/overview").then((response) => response.ok ? response.json() as Promise<OverviewPayload> : null).then((data) => { if (data) setOverview(data); }).catch(() => undefined);
    } catch (error) {
      setCompleteJobError(error instanceof Error ? error.message : "Could not mark job completed");
    } finally {
      setCompletingJob(false);
    }
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand-mark"><Image src="/bidtorev-logo.jpg" alt="BidToRev Home Service CRM" width={220} height={116} priority /></div>
        <div className="workspace-switcher"><span className="workspace-dot">{workspaceName.charAt(0).toUpperCase()}</span><span><strong>{workspaceName}</strong><small>Operations workspace</small></span><span className="chevron">⌄</span></div>
        <nav className="primary-nav" aria-label="Main navigation">
          {["Overview", "Services", "Calendar", "Customers", "Jobs", "Payments"].map((label) => <button className={activeNav === label ? "nav-item active" : "nav-item"} key={label} onClick={() => setActiveNav(label)}><span className="nav-icon">{label === "Payments" ? "$" : label === "Overview" ? "⌂" : label === "Services" ? "◆" : label === "Calendar" ? "◫" : label === "Customers" ? "◌" : label === "Jobs" ? "▤" : "⌁"}</span>{label}</button>)}
        </nav>
        <div className="sidebar-bottom" ref={userMenuRef}><button className="nav-item"><span className="nav-icon">⚙</span>Settings</button><div className="user-chip"><span className="avatar dark">{adminInitials}</span><span><strong>{adminName}</strong><small>{roleLabel}</small></span><button type="button" className="more" aria-label="Account menu" onClick={() => setUserMenuOpen((open) => !open)}>•••</button></div>{userMenuOpen && <div className="user-menu"><a className="user-menu-item" href="/select-organization">Switch company</a><button type="button" className="user-menu-item" onClick={() => signOut({ redirectUrl: "/sign-in" })}>Sign out</button></div>}</div>
      </aside>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        {["Overview", "Services", "Calendar", "Customers", "Jobs", "Payments"].map((label) => <button className={activeNav === label ? "mobile-nav-item active" : "mobile-nav-item"} key={label} onClick={() => setActiveNav(label)}><span className="mobile-nav-icon">{label === "Payments" ? "$" : label === "Overview" ? "⌂" : label === "Services" ? "◆" : label === "Calendar" ? "◫" : label === "Customers" ? "◌" : label === "Jobs" ? "▤" : "⌁"}</span><span>{label}</span></button>)}
      </nav>

      <section className="content">
        <header className="topbar"><div className="mobile-brand"><Image src="/bidtorev-logo.jpg" alt="BidToRev Home Service CRM" width={150} height={78} priority /></div><div className="topbar-actions"><button className="icon-button" aria-label="Search">⌕</button><button className="notification" aria-label="Notifications">♢<i /></button><div className="topbar-user" ref={topbarMenuRef}><button type="button" className="avatar dark mobile-avatar" aria-label="Account menu" onClick={() => setTopbarMenuOpen((open) => !open)}>{adminInitials}</button>{topbarMenuOpen && <div className="user-menu topbar-user-menu"><a className="user-menu-item" href="/select-organization">Switch company</a><button type="button" className="user-menu-item" onClick={() => signOut({ redirectUrl: "/sign-in" })}>Sign out</button></div>}</div></div></header>
        <div className="page-content">
          {workspaceState === "loading" ? <div className="workspace-loading">Loading your company workspace...</div> : workspaceState === "error" ? <div className="workspace-loading">We could not load this company workspace yet. Check your database connection and sign in again.</div> : activeNav === "Services" ? <ServicesView services={services} onAddService={() => setShowCreateService(true)} /> : activeNav === "Payments" ? <PaymentsView agreements={agreements} onOpenStripeSetup={() => setShowStripeSetup(true)} connectMessage={stripeConnectMessage} /> : workspaceState === "empty" ? <EmptyWorkspace activeNav={activeNav} onNewJob={() => setShowNewJob(true)} onNewCustomer={() => setShowCreateCustomer(true)} /> : activeNav === "Customers" ? <CustomerDirectory customers={viewCustomers} onNewCustomer={() => setShowCreateCustomer(true)} onCustomerDeleted={refresh} /> : activeNav === "Calendar" ? <CalendarView jobs={viewJobs} onSelectJob={(job) => setSelectedJob(job)} onNewJob={() => setShowNewJob(true)} /> : activeNav === "Jobs" ? <JobsView jobs={viewJobs} onSelectJob={(job) => setSelectedJob(job)} onNewJob={() => setShowNewJob(true)} /> : <>
          <div className="page-heading"><div><p className="eyebrow">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</p><h1>Good morning, {user?.firstName ?? "there"} <span>✦</span></h1><p className="subheading">Here&apos;s what&apos;s happening across your business today.</p></div><button className="primary-button" onClick={() => setShowNewJob(true)}><span>＋</span> New job</button></div>
          <div className="stats-grid"><article className="stat-card"><div className="stat-label">Revenue collected <span className="stat-icon green">↗</span></div><strong>{formatCents(revenueCents)}</strong><p><span>From signed and paid service plans</span></p></article><article className="stat-card"><div className="stat-label">Jobs on the books <span className="stat-icon orange">▣</span></div><strong>{jobsThisYear.length}</strong><p><span>{currentYear} · {todaysJobs.length} scheduled today</span></p></article><article className="stat-card"><div className="stat-label">Customers <span className="stat-icon purple">⌁</span></div><strong>{viewCustomers.length}</strong><p><span>{viewCustomers.filter((customer) => customer.status === "Current").length} current</span></p></article><article className="stat-card"><div className="stat-label">Service plans <span className="stat-icon blue">↻</span></div><strong>{servicePlans.length}</strong><p><span>Signed agreements</span></p></article></div>
          <div className="dashboard-grid">
            <section className="panel"><div className="panel-heading"><div><h2>Today&apos;s schedule</h2><p>{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })} <span className="live-dot" /> Live</p></div><button className="text-button" onClick={() => setActiveNav("Calendar")}>View calendar <span>→</span></button></div><div>{todaysJobs.length === 0 ? <p className="empty-calendar" style={{ padding: "22px" }}>No jobs scheduled today.</p> : todaysJobs.map((job) => <button className="job-row" key={job.id} onClick={() => setSelectedJob(job)}><span className="job-time">{job.time}</span><span className={`job-marker ${job.color}`} /><span className="job-info"><strong>{job.customer}</strong><span>{job.service}</span><small>{job.address}</small></span><span className={`status ${job.statusLabel.toLowerCase().replace(" ", "-")}`}>{job.statusLabel}</span><span className="job-tech avatar">{job.tech}</span><span className="row-arrow">›</span></button>)}</div><button className="schedule-footer" onClick={() => setActiveNav("Calendar")}>View all {viewJobs.length} jobs <span>→</span></button></section>
            <section className="panel"><div className="panel-heading"><div><h2>Recent customers</h2><p>Stay close to your customers</p></div><button className="circle-button" aria-label="Add customer" onClick={() => setShowCreateCustomer(true)}>＋</button></div><div>{viewCustomers.length === 0 ? <p className="empty-calendar" style={{ padding: "22px" }}>No customers yet.</p> : viewCustomers.slice(0, 4).map((customer) => <button className="customer-row" key={customer.id} onClick={() => setActiveNav("Customers")}><span className={`avatar ${customer.color}`}>{customer.initials}</span><span><strong>{customer.name}</strong><small>{customer.status} · {customer.jobs[0]?.service ?? "No jobs yet"}</small></span><span className="row-arrow">›</span></button>)}</div><button className="schedule-footer" onClick={() => setActiveNav("Customers")}>View customer directory <span>→</span></button></section>
          </div>
          <section className="bottom-grid"><div className="insight-banner"><span className="insight-spark">✦</span><div><strong>{completedJobsWithoutPlan.length > 0 ? "A follow-up can fill next week." : "You're all caught up."}</strong><p>{completedJobsWithoutPlan.length > 0 ? `You have ${completedJobsWithoutPlan.length} completed ${completedJobsWithoutPlan.length === 1 ? "job" : "jobs"} without a service plan offer.` : "Every completed job has been offered a service plan."}</p></div></div><div className="activity-panel"><div className="panel-heading"><div><h2>Activity</h2><p>Recent updates from your team</p></div></div>{recentActivity.length === 0 ? <p className="empty-calendar" style={{ padding: "22px" }}>No recent activity yet.</p> : recentActivity.map((item) => <div className="activity-item" key={item.id}><span className={`activity-symbol ${item.icon}`}>{item.symbol}</span><span><strong>{item.label}</strong><small>{item.detail}</small></span><time>{item.date}</time></div>)}</div></section>
          </>}
        </div>
      </section>

      {selectedJob && <div className="modal-backdrop" onClick={() => { setSelectedJob(null); setDeleteJobError(null); setCompleteJobError(null); }}><section className="modal" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => { setSelectedJob(null); setDeleteJobError(null); setCompleteJobError(null); }} aria-label="Close">×</button><p className="eyebrow">{selectedJob.time} · {selectedJob.statusLabel}</p><h2>{selectedJob.customer}</h2><p className="modal-service">{selectedJob.service}</p><div className="modal-details"><span>⌖ {selectedJob.address}</span><span>◈ Quote {formatQuotes(selectedJob.quotes)}</span>{selectedJob.tech !== "—" && <span>◉ Technician {selectedJob.tech}</span>}</div>{(selectedJob.status === "SCHEDULED" || selectedJob.status === "IN_PROGRESS") && <button className="primary-button full-width" disabled={completingJob} onClick={() => completeJob(selectedJob)}>{completingJob ? "Marking complete..." : "Job completed"}<span>→</span></button>}{selectedJob.status === "COMPLETED" && <button className="primary-button full-width" onClick={() => { setPlanJob(selectedJob); setSelectedJob(null); }}>Collect payment <span>→</span></button>}{completeJobError && <p className="form-error">{completeJobError}</p>}{deleteJobError && <p className="form-error">{deleteJobError}</p>}<button type="button" className="secondary-button full-width delete-button" disabled={deletingJob} onClick={() => deleteJob(selectedJob)}>{deletingJob ? "Deleting..." : "Delete job"}</button></section></div>}
      {planJob && <ServicePlanOffer customerId={planJob.customerId} jobId={planJob.id} customerName={planJob.customer} service={planJob.service} quotes={planJob.quotes} onClose={() => { setPlanJob(null); refresh(); }} />}
      {showCreateCustomer && <CustomerCreateForm onClose={() => setShowCreateCustomer(false)} onCreated={refresh} />}
      {showNewJob && <JobCreateForm onClose={() => setShowNewJob(false)} onCreated={refresh} />}
      {showCreateService && <ServiceCreateForm onClose={() => setShowCreateService(false)} onCreated={refresh} />}
      {showStripeSetup && <StripeSetupModal onClose={() => setShowStripeSetup(false)} />}
    </main>
  );
}
