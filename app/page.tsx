"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useAuth, useClerk, useOrganization, useUser } from "@clerk/nextjs";
import CardOnFileForm from "@/app/components/CardOnFileForm";
import InvoiceCreateForm from "@/app/components/InvoiceCreateForm";
import SignServiceAgreement from "@/app/components/SignServiceAgreement";
import CustomerCreateForm from "@/app/components/CustomerCreateForm";
import JobCreateForm from "@/app/components/JobCreateForm";
import ServiceCreateForm from "@/app/components/ServiceCreateForm";
import JobEditForm, { type EditableJob } from "@/app/components/JobEditForm";
import TeamMemberForm from "@/app/components/TeamMemberForm";
import JobPhotos from "@/app/components/JobPhotos";
import EstimateCreateForm from "@/app/components/EstimateCreateForm";
import SignaturePad from "@/app/components/SignaturePad";
import ConfirmDialog, { type ConfirmRequest } from "@/app/components/ConfirmDialog";
import CompanySettings from "@/app/components/CompanySettings";
import Toaster from "@/app/components/Toaster";
import { useToast, ToastProvider } from "@/app/hooks/useToast";
import {
  Home as HomeIcon, Wrench, Calendar as CalendarIcon, Users, FileSignature, UserCog, ClipboardList, Receipt, BarChart3,
  Search, Bell, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, X, Plus, ArrowRight, Settings, Check, RefreshCw,
  Sparkles, Phone, Mail, MapPin, Target, TrendingUp, ArrowUpRight, Briefcase, HardHat, DollarSign, Circle, CheckCircle2,
  Printer, ScrollText,
} from "lucide-react";

type ApiPhoto = { id: string; url: string; caption: string | null; createdAt: string };
type ApiCustomer = { id: string; name: string; phone: string | null; email: string | null; status: "CURRENT" | "FORMER"; addressLine1: string | null; city: string | null; state: string | null; postalCode: string | null; cardOnFileStatus: "NOT_SET" | "PENDING" | "READY" | "FAILED"; tags: string[]; leadSource: string | null };
type ApiJob = { id: string; customerId: string; title: string; address: string; notes: string; services: { id: string; name: string }[]; oneTimeQuoteCents: number | null; quarterlyQuoteCents: number | null; biAnnualQuoteCents: number | null; annualQuoteCents: number | null; scheduledAt: string | null; status: "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED"; assignedToId: string | null; recurringSourceId: string | null; reminderSentAt: string | null; assignedTo: { name: string } | null; customer: { name: string; email: string | null }; photos: ApiPhoto[] };
type ApiAgreement = { id: string; customerId: string; jobId: string | null; servicePlan: string; interval: "ONE_TIME" | "QUARTERLY" | "BI_ANNUAL" | "ANNUAL"; amountCents: number; status: "DRAFT" | "PENDING" | "SIGNED" | "VOIDED"; paymentStatus: "NOT_STARTED" | "REQUIRES_ACTION" | "SUCCEEDED" | "FAILED"; sentAt: string | null; dueDate: string | null; signatureName: string | null; signatureImage: string | null; signedAt: string | null; notes: string | null; updatedAt: string; customer: { name: string } };
type ApiService = { id: string; name: string; description: string | null };
type ApiUser = { id: string; name: string; email: string; phone: string | null; role: "STAFF" | "TECHNICIAN" | "ADMINISTRATOR"; isActive: boolean };
type ApiEstimate = { id: string; customerId: string; title: string; address: string; notes: string; status: "DRAFT" | "SENT" | "APPROVED" | "DECLINED"; jobId: string | null; oneTimeQuoteCents: number | null; quarterlyQuoteCents: number | null; biAnnualQuoteCents: number | null; annualQuoteCents: number | null; customer: { name: string }; services: { id: string; name: string }[]; createdAt: string };
type ApiTenantProfile = { tenantId: string; name: string; phone: string | null; email: string | null; addressLine1: string | null; city: string | null; state: string | null; postalCode: string | null; website: string | null; defaultPaymentTermsDays: number };
type OverviewPayload = { tenant: ApiTenantProfile; customers: ApiCustomer[]; jobs: ApiJob[]; agreements: ApiAgreement[]; services: ApiService[]; users: ApiUser[]; estimates: ApiEstimate[]; isEmpty: boolean };

type QuoteLine = { interval: "oneTime" | "quarterly" | "biAnnual" | "annual"; label: string; cents: number };
type QuoteAmounts = { oneTimeQuoteAmount: string; quarterlyQuoteAmount: string; biAnnualQuoteAmount: string; annualQuoteAmount: string };
type Job = { id: string; customerId: string; date: string | null; time: string; customer: string; customerEmail: string | null; service: string; serviceIds: string[]; address: string; notes: string; quotes: QuoteLine[]; quoteAmounts: QuoteAmounts; scheduledAtInput: string; assignedToId: string; recurringSourceId: string | null; reminderSentAt: string | null; photos: ApiPhoto[]; tech: string; status: ApiJob["status"]; statusLabel: string; color: string };
type CustomerAgreement = { id: string; servicePlan: string; interval: ApiAgreement["interval"]; amountCents: number; signatureName: string | null; signatureImage: string | null; signedAt: string | null; agreementText: string | null; paymentStatus: ApiAgreement["paymentStatus"]; status: ApiAgreement["status"] };

function cardOnFileLabel(status: CustomerRecord["cardOnFileStatus"]) {
  switch (status) {
    case "READY": return "Card on file";
    case "PENDING": return "Saving...";
    case "FAILED": return "Card failed";
    case "NOT_SET": return "No card on file";
  }
}

function agreementIntervalLabel(interval: ApiAgreement["interval"]) {
  switch (interval) {
    case "ONE_TIME": return "One time";
    case "QUARTERLY": return "Quarterly";
    case "BI_ANNUAL": return "Biannual";
    case "ANNUAL": return "Annual";
  }
}
type CustomerRecord = { id: string; initials: string; name: string; phone: string; phoneRaw: string; email: string; emailRaw: string; addressLine1: string; city: string; state: string; postalCode: string; address: string; status: "Current" | "Former"; tags: string[]; leadSource: string; cardOnFileStatus: "NOT_SET" | "PENDING" | "READY" | "FAILED"; jobs: { service: string; date: string; status: string; amount: string }[]; agreements: CustomerAgreement[]; color: string };

const PALETTE = ["coral", "mint", "yellow", "blue", "purple"] as const;

function colorFor(id: string) {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) hash = (hash * 31 + id.charCodeAt(index)) >>> 0;
  return PALETTE[hash % PALETTE.length];
}

const NAV_ITEMS = ["Overview", "Services", "Calendar", "Customers", "Estimates", "Team", "Jobs", "Invoices", "Agreements", "Reports"] as const;

const NAV_ICONS: Record<string, typeof HomeIcon> = {
  Overview: HomeIcon,
  Services: Wrench,
  Calendar: CalendarIcon,
  Customers: Users,
  Estimates: FileSignature,
  Team: UserCog,
  Jobs: ClipboardList,
  Invoices: Receipt,
  Agreements: ScrollText,
  Reports: BarChart3,
};

function NavIcon({ label, size }: { label: string; size: number }) {
  const Icon = NAV_ICONS[label] ?? Circle;
  return <Icon size={size} />;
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

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] as string);
}

function printAgreement(agreement: CustomerAgreement, customerName: string, company?: ApiTenantProfile | null) {
  const printWindow = window.open("", "_blank", "width=800,height=900");
  if (!printWindow) return;
  const signedDate = agreement.signedAt
    ? new Date(agreement.signedAt).toLocaleString("en-US", { month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })
    : null;
  const companyLines = company ? [
    company.name,
    [company.addressLine1, [company.city, company.state].filter(Boolean).join(", "), company.postalCode].filter(Boolean).join(", "),
    [company.phone, company.email, company.website].filter(Boolean).join(" · "),
  ].filter(Boolean) : [];
  printWindow.document.write(`<!DOCTYPE html><html><head><title>Service Agreement - ${escapeHtml(customerName)}</title><style>
    body { font-family: -apple-system, "Segoe UI", sans-serif; color: #1f2a22; max-width: 680px; margin: 40px auto; padding: 0 20px; }
    .company-block { color: #5d6861; font-size: 11px; line-height: 1.5; margin-bottom: 20px; }
    .company-block strong { color: #1f2a22; display: block; font-size: 13px; }
    h1 { font-size: 20px; margin: 0 0 2px; }
    .meta { color: #5d6861; font-size: 13px; margin-bottom: 24px; }
    .meta div { margin-bottom: 4px; }
    .agreement-body { white-space: pre-wrap; font-size: 13px; line-height: 1.65; border-top: 1px solid #ddd; border-bottom: 1px solid #ddd; padding: 20px 0; margin-bottom: 24px; }
    .signature-block img { max-width: 240px; border: 1px solid #ddd; border-radius: 4px; padding: 6px; display: block; margin-bottom: 8px; }
    .signature-name { font-size: 13px; font-weight: 600; }
    .signature-date { font-size: 11px; color: #5d6861; }
    @media print { body { margin: 0; padding: 24px; } }
  </style></head><body>
    ${companyLines.length > 0 ? `<div class="company-block">${companyLines.map((line, index) => index === 0 ? `<strong>${escapeHtml(line)}</strong>` : `<div>${escapeHtml(line)}</div>`).join("")}</div>` : ""}
    <h1>Service Agreement</h1>
    <div class="meta">
      <div><strong>Customer:</strong> ${escapeHtml(customerName)}</div>
      <div><strong>Plan:</strong> ${escapeHtml(agreement.servicePlan)} (${escapeHtml(agreementIntervalLabel(agreement.interval))})</div>
      <div><strong>Amount:</strong> ${escapeHtml(formatCents(agreement.amountCents))}</div>
    </div>
    <div class="agreement-body">${escapeHtml(agreement.agreementText ?? "")}</div>
    ${agreement.signatureName ? `<div class="signature-block">
      ${agreement.signatureImage ? `<img src="${agreement.signatureImage}" alt="Signature" />` : ""}
      <div class="signature-name">${escapeHtml(agreement.signatureName)}</div>
      ${signedDate ? `<div class="signature-date">Signed ${escapeHtml(signedDate)}</div>` : ""}
    </div>` : ""}
  </body></html>`);
  printWindow.document.close();
  printWindow.onload = () => printWindow.print();
}

type QuoteCentsFields = { oneTimeQuoteCents: number | null; quarterlyQuoteCents: number | null; biAnnualQuoteCents: number | null; annualQuoteCents: number | null };

function quotesFor(entity: QuoteCentsFields): QuoteLine[] {
  const lines: [QuoteLine["interval"], string, number | null][] = [["oneTime", "One time", entity.oneTimeQuoteCents], ["quarterly", "Quarterly", entity.quarterlyQuoteCents], ["biAnnual", "Biannual", entity.biAnnualQuoteCents], ["annual", "Annual", entity.annualQuoteCents]];
  return lines.filter((line): line is [QuoteLine["interval"], string, number] => line[2] !== null).map(([interval, label, cents]) => ({ interval, label, cents }));
}

function formatQuotes(quotes: QuoteLine[]) {
  if (quotes.length === 0) return "No quote on file";
  return quotes.map((quote) => `${quote.label} ${formatCents(quote.cents)}`).join(" · ");
}

function quoteAmountsFor(entity: QuoteCentsFields): QuoteAmounts {
  const toAmount = (cents: number | null) => (cents === null ? "" : (cents / 100).toString());
  return {
    oneTimeQuoteAmount: toAmount(entity.oneTimeQuoteCents),
    quarterlyQuoteAmount: toAmount(entity.quarterlyQuoteCents),
    biAnnualQuoteAmount: toAmount(entity.biAnnualQuoteCents),
    annualQuoteAmount: toAmount(entity.annualQuoteCents),
  };
}

function toDatetimeLocalInput(value: Date) {
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}`;
}

function toViewJob(job: ApiJob): Job {
  const scheduled = job.scheduledAt ? new Date(job.scheduledAt) : null;
  return {
    id: job.id,
    customerId: job.customerId,
    date: scheduled ? scheduled.toISOString().slice(0, 10) : null,
    time: scheduled ? scheduled.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : "Unscheduled",
    customer: job.customer.name,
    customerEmail: job.customer.email,
    service: job.title,
    serviceIds: job.services.map((service) => service.id),
    address: job.address,
    notes: job.notes,
    quotes: quotesFor(job),
    quoteAmounts: quoteAmountsFor(job),
    scheduledAtInput: scheduled ? toDatetimeLocalInput(scheduled) : "",
    assignedToId: job.assignedToId ?? "",
    recurringSourceId: job.recurringSourceId,
    reminderSentAt: job.reminderSentAt,
    photos: job.photos,
    tech: job.assignedTo ? initialsFrom(job.assignedTo.name) : "—",
    status: job.status,
    statusLabel: statusLabelFor(job.status),
    color: colorFor(job.customerId),
  };
}

function toViewCustomer(customer: ApiCustomer, jobs: Job[], agreements: ApiAgreement[]): CustomerRecord {
  const customerJobs = jobs
    .filter((job) => job.customerId === customer.id)
    .map((job) => ({ service: job.service, date: job.date ? new Date(`${job.date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "Unscheduled", status: job.statusLabel, amount: formatQuotes(job.quotes) }));
  const customerAgreements = agreements
    .filter((agreement) => agreement.customerId === customer.id && agreement.sentAt)
    .map((agreement) => ({ id: agreement.id, servicePlan: agreement.servicePlan, interval: agreement.interval, amountCents: agreement.amountCents, signatureName: agreement.signatureName, signatureImage: agreement.signatureImage, signedAt: agreement.signedAt, agreementText: agreement.notes, paymentStatus: agreement.paymentStatus, status: agreement.status }));
  return {
    id: customer.id,
    initials: initialsFrom(customer.name),
    name: customer.name,
    phone: customer.phone ?? "—",
    phoneRaw: customer.phone ?? "",
    email: customer.email ?? "—",
    emailRaw: customer.email ?? "",
    addressLine1: customer.addressLine1 ?? "",
    city: customer.city ?? "",
    state: customer.state ?? "",
    postalCode: customer.postalCode ?? "",
    address: formatAddress(customer),
    status: customer.status === "CURRENT" ? "Current" : "Former",
    tags: customer.tags,
    leadSource: customer.leadSource ?? "",
    cardOnFileStatus: customer.cardOnFileStatus,
    jobs: customerJobs,
    agreements: customerAgreements,
    color: colorFor(customer.id),
  };
}

type Estimate = { id: string; number: string; customerId: string; customer: string; title: string; address: string; notes: string; status: ApiEstimate["status"]; jobId: string | null; serviceIds: string[]; quotes: QuoteLine[]; quoteAmounts: QuoteAmounts; createdAt: string };

function toViewEstimate(estimate: ApiEstimate): Estimate {
  return {
    id: estimate.id,
    number: `EST-${estimate.id.slice(-6).toUpperCase()}`,
    customerId: estimate.customerId,
    customer: estimate.customer.name,
    title: estimate.title,
    address: estimate.address,
    notes: estimate.notes,
    status: estimate.status,
    jobId: estimate.jobId,
    serviceIds: estimate.services.map((service) => service.id),
    quotes: quotesFor(estimate),
    quoteAmounts: quoteAmountsFor(estimate),
    createdAt: estimate.createdAt,
  };
}

type InvoiceStatus = "Draft" | "Sent" | "Overdue" | "Paid" | "Payment failed";

function invoiceStatusFor(agreement: ApiAgreement): InvoiceStatus {
  if (agreement.paymentStatus === "SUCCEEDED") return "Paid";
  if (agreement.paymentStatus === "FAILED") return "Payment failed";
  if (!agreement.sentAt) return "Draft";
  if (agreement.dueDate && new Date(agreement.dueDate).getTime() < Date.now()) return "Overdue";
  return "Sent";
}

function invoiceStatusClass(status: InvoiceStatus) {
  return status.toLowerCase().replace(" ", "-");
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

const JOB_DATE_RANGES = ["All time", "Day", "Week", "Month", "Year"] as const;
type JobDateRange = (typeof JOB_DATE_RANGES)[number];

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function dateRangeBounds(range: JobDateRange): { start: string; end: string } | null {
  if (range === "All time") return null;
  const now = new Date();
  if (range === "Day") { const key = dateKey(now); return { start: key, end: key }; }
  if (range === "Week") {
    const start = new Date(now);
    start.setDate(start.getDate() - start.getDay());
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    return { start: dateKey(start), end: dateKey(end) };
  }
  if (range === "Month") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return { start: dateKey(start), end: dateKey(end) };
  }
  const start = new Date(now.getFullYear(), 0, 1);
  const end = new Date(now.getFullYear(), 11, 31);
  return { start: dateKey(start), end: dateKey(end) };
}

function jobsInRange(jobs: Job[], range: JobDateRange) {
  const bounds = dateRangeBounds(range);
  if (!bounds) return jobs;
  return jobs.filter((job) => job.date !== null && job.date >= bounds.start && job.date <= bounds.end);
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
    <div className="page-heading"><div><p className="eyebrow">Schedule overview</p><h1>Job calendar</h1><p className="subheading">See completed work, today&apos;s route, and what&apos;s coming next.</p></div><button className="primary-button" onClick={onNewJob}><span><Plus size={16} /></span> New job</button></div>
    <div className="calendar-toolbar"><div className="month-controls"><button className="circle-button" onClick={() => setMonthOffset((value) => value - 1)} aria-label="Previous month"><ChevronLeft size={16} /></button><strong>{month.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</strong><button className="circle-button" onClick={() => setMonthOffset((value) => value + 1)} aria-label="Next month"><ChevronRight size={16} /></button><button className="today-button" onClick={() => setMonthOffset(0)}>Today</button></div><div className="customer-filters">{["All", "Upcoming", "Past"].map((item) => <button className={filter === item ? "filter-button active" : "filter-button"} key={item} onClick={() => setFilter(item as "All" | "Upcoming" | "Past")}>{item}<span>{item === "All" ? monthJobs.length : monthJobs.filter((job) => item === "Past" ? job.date < today : job.date >= today).length}</span></button>)}</div></div>
    <section className="panel calendar-panel"><div className="calendar-weekdays">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <span key={day}>{day}</span>)}</div><div className="calendar-grid">{calendarDays.map((day, index) => { const dayJobs = day ? visibleJobs.filter((job) => Number(job.date.slice(-2)) === day) : []; const dayKey = day ? `${monthKey}-${String(day).padStart(2, "0")}` : null; const isToday = dayKey === today; return <div className={isToday ? "calendar-day today" : "calendar-day"} key={`${monthKey}-${index}`}>{day && <><span className="day-number">{day}</span><div className="day-jobs">{dayJobs.map((job) => <button className={`calendar-event ${job.color}${job.status === "COMPLETED" ? " completed" : ""}`} key={job.id} onClick={() => onSelectJob(job)}><span>{job.status === "COMPLETED" ? <><CheckCircle2 size={9} className="icon-inline" /> Completed</> : job.time}</span><strong>{job.customer}</strong><small>{job.service}</small></button>)}</div></>}</div>; })}</div></section>
    <div className="calendar-list"><h2>All jobs in this month</h2>{monthJobs.length === 0 ? <p className="empty-calendar">No jobs scheduled for this month.</p> : monthJobs.slice().sort((a, b) => a.date.localeCompare(b.date)).map((job) => <button className="calendar-list-row" key={`list-${job.id}`} onClick={() => onSelectJob(job)}><span className={`job-marker ${job.color}`} /><span><strong>{new Date(`${job.date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })} · {job.customer}</strong><small>{job.time} · {job.service}</small></span><span className={`status ${job.statusLabel.toLowerCase().replace(" ", "-")}`}>{job.statusLabel}</span><span className="row-arrow"><ChevronRight size={16} /></span></button>)}</div>
  </>;
}

function ServicesView({ services, onAddService, onSelectService }: { services: ApiService[]; onAddService: () => void; onSelectService: (service: ApiService) => void }) {
  return <>
    <div className="page-heading"><div><p className="eyebrow">Service catalog</p><h1>Services you offer</h1><p className="subheading">The services you quote and schedule for customers.</p></div><button className="primary-button" onClick={onAddService}><span><Plus size={16} /></span> Add service</button></div>
    <section className="panel services-panel">{services.length === 0 ? <p className="empty-calendar" style={{ padding: "22px" }}>No services yet. Add the first one you offer.</p> : services.map((service) => <button type="button" className="service-row" key={service.id} onClick={() => onSelectService(service)}><span><strong>{service.name}</strong>{service.description && <small>{service.description}</small>}</span><span className="row-arrow"><ChevronRight size={16} /></span></button>)}</section>
  </>;
}

function formatRoleLabel(role: ApiUser["role"]) {
  return role.charAt(0) + role.slice(1).toLowerCase();
}

function TeamView({ users, onAddMember, onSelectMember }: { users: ApiUser[]; onAddMember: () => void; onSelectMember: (member: ApiUser) => void }) {
  const active = users.filter((user) => user.isActive);
  const inactive = users.filter((user) => !user.isActive);
  return <>
    <div className="page-heading"><div><p className="eyebrow">Your crew</p><h1>Team</h1><p className="subheading">Staff and technicians you can assign to jobs.</p></div><button className="primary-button" onClick={onAddMember}><span><Plus size={16} /></span> Add team member</button></div>
    <section className="panel services-panel">{active.length === 0 ? <p className="empty-calendar" style={{ padding: "22px" }}>No team members yet. Add your first technician.</p> : active.map((user) => <button type="button" className="service-row" key={user.id} onClick={() => onSelectMember(user)}><span><strong>{user.name}</strong><small>{formatRoleLabel(user.role)} · {user.email}</small></span><span className="row-arrow"><ChevronRight size={16} /></span></button>)}</section>
    {inactive.length > 0 && <section className="panel services-panel" style={{ marginTop: 14, opacity: 0.6 }}>{inactive.map((user) => <button type="button" className="service-row" key={user.id} onClick={() => onSelectMember(user)}><span><strong>{user.name}</strong><small>Deactivated · {user.email}</small></span><span className="row-arrow"><ChevronRight size={16} /></span></button>)}</section>}
  </>;
}

function JobsView({ jobs, onSelectJob, onNewJob }: { jobs: Job[]; onSelectJob: (job: Job) => void; onNewJob: () => void }) {
  const [filter, setFilter] = useState<"All" | "Upcoming" | "Past">("All");
  const [dateRange, setDateRange] = useState<JobDateRange>("All time");
  const today = todayKey();
  const isUpcoming = (job: Job) => job.status !== "COMPLETED" && job.status !== "CANCELLED" && (job.date === null || job.date >= today);

  const rangedJobs = jobsInRange(jobs, dateRange);
  const upcomingJobs = rangedJobs.filter(isUpcoming).slice().sort((a, b) => (a.date ?? "9999-99-99").localeCompare(b.date ?? "9999-99-99"));
  const pastJobs = rangedJobs.filter((job) => !isUpcoming(job)).slice().sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));

  const renderRow = (job: Job) => <button className="calendar-list-row" key={job.id} onClick={() => onSelectJob(job)}><span className={`job-marker ${job.color}`} /><span><strong>{job.date ? new Date(`${job.date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "Unscheduled"} · {job.customer}</strong><small>{job.time} · {job.service}</small></span><span className={`status ${job.statusLabel.toLowerCase().replace(" ", "-")}`}>{job.statusLabel}</span><span className="row-arrow"><ChevronRight size={16} /></span></button>;

  return <>
    <div className="page-heading"><div><p className="eyebrow">All work</p><h1>Jobs</h1><p className="subheading">Everything scheduled, waiting to be scheduled, or already done.</p></div><button className="primary-button" onClick={onNewJob}><span><Plus size={16} /></span> New job</button></div>
    <div className="customer-filters" style={{ marginBottom: 10 }}>{JOB_DATE_RANGES.map((item) => <button className={dateRange === item ? "filter-button active" : "filter-button"} key={item} onClick={() => setDateRange(item)}>{item}<span>{item === "All time" ? jobs.length : jobsInRange(jobs, item).length}</span></button>)}</div>
    <div className="customer-filters" style={{ marginBottom: 18 }}>{(["All", "Upcoming", "Past"] as const).map((item) => <button className={filter === item ? "filter-button active" : "filter-button"} key={item} onClick={() => setFilter(item)}>{item}<span>{item === "All" ? rangedJobs.length : item === "Upcoming" ? upcomingJobs.length : pastJobs.length}</span></button>)}</div>
    {(filter === "All" || filter === "Upcoming") && <>
      {filter === "All" && <p className="eyebrow" style={{ margin: "0 0 9px" }}>Upcoming</p>}
      <div className="calendar-list">{upcomingJobs.length === 0 ? <p className="empty-calendar">No upcoming jobs.</p> : upcomingJobs.map(renderRow)}</div>
    </>}
    {(filter === "All" || filter === "Past") && <>
      {filter === "All" && <p className="eyebrow" style={{ margin: "22px 0 9px" }}>Past</p>}
      <div className="calendar-list">{pastJobs.length === 0 ? <p className="empty-calendar">No past jobs yet.</p> : pastJobs.map(renderRow)}</div>
    </>}
  </>;
}

function estimateStatusLabel(status: Estimate["status"]) {
  switch (status) {
    case "DRAFT": return "Draft";
    case "SENT": return "Sent";
    case "APPROVED": return "Approved";
    case "DECLINED": return "Declined";
  }
}

function EstimatesView({ estimates, onNewEstimate, onChanged, isAdmin }: { estimates: Estimate[]; onNewEstimate: () => void; onChanged: () => void; isAdmin: boolean }) {
  const [selected, setSelected] = useState<Estimate | null>(null);
  const [editing, setEditing] = useState<Estimate | null>(null);
  const [signatureName, setSignatureName] = useState("");
  const [signatureImage, setSignatureImage] = useState<string | null>(null);
  const [approving, setApproving] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);
  const { showToast } = useToast();

  function openEstimate(estimate: Estimate) {
    setSelected(estimate);
    setSignatureName(estimate.customer);
    setSignatureImage(null);
    setActionError(null);
  }

  async function approve() {
    if (!selected) return;
    if (!signatureName.trim() || !signatureImage) {
      setActionError("A printed name and drawn signature are required");
      return;
    }
    setApproving(true);
    setActionError(null);
    try {
      const response = await fetch(`/api/crm/estimates/${selected.id}/approve`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ signatureName, signatureImage }) });
      const payload = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not approve estimate");
      setSelected(null);
      showToast("Estimate approved — job scheduled");
      onChanged();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not approve estimate");
    } finally {
      setApproving(false);
    }
  }

  function confirmDecline() {
    setConfirmRequest({ message: "Mark this estimate as declined?", confirmLabel: "Mark declined", onConfirm: decline });
  }

  async function decline() {
    if (!selected) return;
    setDeclining(true);
    setActionError(null);
    try {
      const response = await fetch(`/api/crm/estimates/${selected.id}/decline`, { method: "POST" });
      const payload = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not decline estimate");
      setSelected(null);
      showToast("Estimate marked declined");
      onChanged();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not decline estimate");
    } finally {
      setDeclining(false);
    }
  }

  function confirmDeleteEstimate() {
    setConfirmRequest({ message: "Delete this estimate? This can't be undone.", danger: true, confirmLabel: "Delete", onConfirm: deleteEstimate });
  }

  async function deleteEstimate() {
    if (!selected) return;
    setDeleting(true);
    setActionError(null);
    try {
      const response = await fetch(`/api/crm/estimates/${selected.id}`, { method: "DELETE" });
      const payload = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not delete estimate");
      setSelected(null);
      showToast("Estimate deleted");
      onChanged();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not delete estimate");
    } finally {
      setDeleting(false);
    }
  }

  const canAct = selected?.status === "DRAFT" || selected?.status === "SENT";

  return <>
    <div className="page-heading"><div><p className="eyebrow">Proposals</p><h1>Estimates</h1><p className="subheading">Proposals a customer approves before any work is scheduled.</p></div><button className="primary-button" onClick={onNewEstimate}><span><Plus size={16} /></span> New estimate</button></div>
    <div className="calendar-list">{estimates.length === 0 ? <p className="empty-calendar">No estimates yet.</p> : estimates.map((estimate) => <button className="calendar-list-row" key={estimate.id} onClick={() => openEstimate(estimate)}><span><strong>{estimate.number} · {estimate.customer}</strong><small>{estimate.title}</small></span><span className={`status ${estimate.status.toLowerCase()}`}>{estimateStatusLabel(estimate.status)}</span><span className="row-arrow"><ChevronRight size={16} /></span></button>)}</div>
    {selected && <div className="modal-backdrop" onClick={() => setSelected(null)}><section className="modal" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => setSelected(null)} aria-label="Close"><X size={17} /></button><p className="eyebrow">{selected.number} · {estimateStatusLabel(selected.status)}</p><h2>{selected.customer}</h2><p className="modal-service">{selected.title}</p><div className="modal-details"><span><MapPin size={13} className="icon-inline" /> {selected.address}</span><span><DollarSign size={13} className="icon-inline" /> Quote {formatQuotes(selected.quotes)}</span></div>{selected.notes && <p className="modal-service">{selected.notes}</p>}
      {canAct && <div className="signature-box"><label className="input-label">Printed name<input value={signatureName} onChange={(event) => setSignatureName(event.target.value)} /></label><p className="input-label">Draw signature to approve</p><SignaturePad onChange={setSignatureImage} /></div>}
      {selected.status === "APPROVED" && <p className="payment-ready">Approved — converted to a job.</p>}
      {selected.status === "DECLINED" && <p className="form-error">This estimate was declined.</p>}
      {actionError && <p className="form-error">{actionError}</p>}
      {canAct && <button type="button" className="primary-button full-width" disabled={approving || declining} onClick={approve}>{approving ? "Approving..." : "Approve and schedule job"}<span><ArrowRight size={15} /></span></button>}
      {canAct && <button type="button" className="secondary-button full-width" disabled={approving || declining} onClick={confirmDecline}>{declining ? "Declining..." : "Mark as declined"}</button>}
      {canAct && <button type="button" className="secondary-button full-width edit-button" onClick={() => { setEditing(selected); setSelected(null); }}>Edit estimate</button>}
      {selected.status !== "APPROVED" && isAdmin && <button type="button" className="secondary-button full-width delete-button" disabled={deleting} onClick={confirmDeleteEstimate}>{deleting ? "Deleting..." : "Delete estimate"}</button>}
    </section></div>}
    {editing && <EstimateCreateForm estimate={{ id: editing.id, customerName: editing.customer, serviceIds: editing.serviceIds, address: editing.address, ...editing.quoteAmounts, notes: editing.notes }} onClose={() => setEditing(null)} onCreated={() => { setEditing(null); showToast("Estimate saved"); onChanged(); }} />}
    {confirmRequest && <ConfirmDialog request={confirmRequest} onDismiss={() => setConfirmRequest(null)} />}
  </>;
}

type StripeSettings = { mode: "connect" | "manual" | "none"; connected: boolean; connectAvailable: boolean; connectAuthorizeUrl: string; connectedAccountId: string | null; publishableKey: string | null; secretKeyMasked: string | null; webhookSecretMasked: string | null; webhookUrl: string };

function InvoicesView({ agreements, onOpenStripeSetup, connectMessage, onCollectPayment, onChanged, isAdmin }: { agreements: ApiAgreement[]; onOpenStripeSetup: () => void; connectMessage: { text: string; error: boolean } | null; onCollectPayment: (agreement: ApiAgreement) => void; onChanged: () => void; isAdmin: boolean }) {
  const [markingPaidId, setMarkingPaidId] = useState<string | null>(null);
  const [markPaidError, setMarkPaidError] = useState<string | null>(null);
  const { showToast } = useToast();

  async function markAsPaid(agreement: ApiAgreement) {
    setMarkingPaidId(agreement.id);
    setMarkPaidError(null);
    try {
      const response = await fetch(`/api/service-plans/${agreement.id}/mark-paid`, { method: "POST" });
      const payload = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not mark invoice as paid");
      showToast("Invoice marked as paid");
      onChanged();
    } catch (error) {
      setMarkPaidError(error instanceof Error ? error.message : "Could not mark invoice as paid");
    } finally {
      setMarkingPaidId(null);
    }
  }

  return <>
    <div className="page-heading"><div><p className="eyebrow">Invoicing</p><h1>Invoices</h1><p className="subheading">Every invoice created through BidToRev, paid or not.</p></div>{isAdmin && <button className="secondary-button" onClick={onOpenStripeSetup}><span><Settings size={14} /></span> Stripe setup</button>}</div>
    {connectMessage && <p className={connectMessage.error ? "form-error" : "payment-ready"}>{connectMessage.text}</p>}
    {markPaidError && <p className="form-error">{markPaidError}</p>}
    <section className="panel payments-panel">{agreements.length === 0 ? <p className="empty-calendar" style={{ padding: "22px" }}>No invoices yet.</p> : agreements.map((agreement) => { const invoiceStatus = invoiceStatusFor(agreement); return <div className="payment-row" key={agreement.id}><span className="payment-row-main"><strong>{agreement.customer.name}</strong><small>{agreement.servicePlan}</small></span><span className={`status ${invoiceStatusClass(invoiceStatus)}`}>{invoiceStatus}</span><b>{formatCents(agreement.amountCents)}</b><span className="payment-row-date">{agreement.dueDate ? `Due ${new Date(agreement.dueDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : new Date(agreement.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>{invoiceStatus !== "Paid" && <button type="button" className="text-button" onClick={() => onCollectPayment(agreement)}>{agreement.interval !== "ONE_TIME" && !agreement.signatureName ? "Sign agreement" : "Review"}</button>}{invoiceStatus !== "Paid" && <button type="button" className="text-button" disabled={markingPaidId === agreement.id} onClick={() => markAsPaid(agreement)}>{markingPaidId === agreement.id ? "Marking paid..." : "Mark as paid"}</button>}</div>; })}</section>
  </>;
}

const AGREEMENT_FILTERS = ["All", "Signed", "Pending", "Terminated"] as const;
type AgreementFilter = (typeof AGREEMENT_FILTERS)[number];

function matchesAgreementFilter(agreement: ApiAgreement, filter: AgreementFilter) {
  if (filter === "Signed") return agreement.status === "SIGNED";
  if (filter === "Pending") return agreement.status === "PENDING" || agreement.status === "DRAFT";
  if (filter === "Terminated") return agreement.status === "VOIDED";
  return true;
}

function AgreementsView({ agreements, onChanged, isAdmin, companyProfile }: { agreements: ApiAgreement[]; onChanged: () => void; isAdmin: boolean; companyProfile: ApiTenantProfile | null }) {
  const [filter, setFilter] = useState<AgreementFilter>("All");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [terminatingId, setTerminatingId] = useState<string | null>(null);
  const [terminateError, setTerminateError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);
  const { showToast } = useToast();

  const filtered = agreements.filter((agreement) => matchesAgreementFilter(agreement, filter));

  function confirmTerminate(agreement: ApiAgreement) {
    setConfirmRequest({ message: `Terminate the ${agreement.servicePlan} plan for ${agreement.customer.name}? No further visits will be auto-scheduled. Any visit already on the calendar stays as-is.`, danger: true, confirmLabel: "Terminate plan", onConfirm: () => terminate(agreement) });
  }

  async function terminate(agreement: ApiAgreement) {
    setTerminatingId(agreement.id);
    setTerminateError(null);
    try {
      const response = await fetch(`/api/service-plans/${agreement.id}/terminate`, { method: "POST" });
      const payload = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not terminate this service plan");
      showToast("Service plan terminated");
      onChanged();
    } catch (error) {
      setTerminateError(error instanceof Error ? error.message : "Could not terminate this service plan");
    } finally {
      setTerminatingId(null);
    }
  }

  function confirmDelete(agreement: ApiAgreement) {
    setConfirmRequest({ message: `Delete the ${agreement.servicePlan} agreement for ${agreement.customer.name}? This can't be undone.`, danger: true, confirmLabel: "Delete agreement", onConfirm: () => deleteAgreement(agreement) });
  }

  async function deleteAgreement(agreement: ApiAgreement) {
    setDeletingId(agreement.id);
    setDeleteError(null);
    try {
      const response = await fetch(`/api/service-plans/${agreement.id}`, { method: "DELETE" });
      const payload = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not delete this service agreement");
      showToast("Service agreement deleted");
      onChanged();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "Could not delete this service agreement");
    } finally {
      setDeletingId(null);
    }
  }

  return <>
    <div className="page-heading"><div><p className="eyebrow">Service plans</p><h1>Service agreements</h1><p className="subheading">Every service plan offered, signed, or terminated across every customer.</p></div></div>
    <div className="customer-filters" style={{ marginBottom: "18px" }}>{AGREEMENT_FILTERS.map((item) => <button className={filter === item ? "filter-button active" : "filter-button"} key={item} onClick={() => setFilter(item)}>{item}<span>{agreements.filter((agreement) => matchesAgreementFilter(agreement, item)).length}</span></button>)}</div>
    {terminateError && <p className="form-error">{terminateError}</p>}
    {deleteError && <p className="form-error">{deleteError}</p>}
    <section className="panel">
      {filtered.length === 0 ? <p className="empty-calendar" style={{ padding: "22px" }}>No service agreements match yet.</p> : <div className="agreement-history-list" style={{ padding: "18px 22px" }}>{filtered.map((agreement) => <div className="agreement-history-card" key={agreement.id}>
        <div className="agreement-history-row">
          <div className="agreement-history-main">
            <strong>{agreement.customer.name} · {agreement.servicePlan}</strong>
            <small>{agreementIntervalLabel(agreement.interval)} · {formatCents(agreement.amountCents)}</small>
            <small>{agreement.signatureName ? `Signed by ${agreement.signatureName}${agreement.signedAt ? ` on ${new Date(agreement.signedAt).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}` : ""}` : agreement.interval === "ONE_TIME" ? "No signature required" : "Awaiting signature"}</small>
            {agreement.paymentStatus !== "SUCCEEDED" && <small>{agreement.paymentStatus === "REQUIRES_ACTION" ? "Payment pending" : agreement.paymentStatus === "FAILED" ? "Payment failed" : "Awaiting payment"}</small>}
            {agreement.status === "VOIDED" && <span className="status cancelled">Terminated</span>}
          </div>
          {agreement.signatureImage && <img className="agreement-signature-thumb" src={agreement.signatureImage} alt={`Signature of ${agreement.signatureName ?? "customer"}`} />}
          {agreement.notes && <button type="button" className="text-button" onClick={() => setExpandedId((current) => current === agreement.id ? null : agreement.id)}>{expandedId === agreement.id ? "Hide" : "View agreement"}</button>}
          {agreement.notes && <button type="button" className="text-button" onClick={() => printAgreement({ id: agreement.id, servicePlan: agreement.servicePlan, interval: agreement.interval, amountCents: agreement.amountCents, signatureName: agreement.signatureName, signatureImage: agreement.signatureImage, signedAt: agreement.signedAt, agreementText: agreement.notes, paymentStatus: agreement.paymentStatus, status: agreement.status }, agreement.customer.name, companyProfile)}><Printer size={12} className="icon-inline" /> Print</button>}
          {isAdmin && agreement.interval !== "ONE_TIME" && agreement.status === "SIGNED" && <button type="button" className="text-button danger-text" disabled={terminatingId === agreement.id} onClick={() => confirmTerminate(agreement)}>{terminatingId === agreement.id ? "Terminating..." : "Terminate plan"}</button>}
          {isAdmin && <button type="button" className="text-button danger-text" disabled={deletingId === agreement.id} onClick={() => confirmDelete(agreement)}>{deletingId === agreement.id ? "Deleting..." : "Delete"}</button>}
        </div>
        {expandedId === agreement.id && agreement.notes && <div className="agreement-card"><div className="agreement-card-header"><span className="agreement-card-title"><FileSignature size={15} /> Service Agreement</span></div><p className="agreement-card-body">{agreement.notes}</p></div>}
      </div>)}</div>}
    </section>
    {confirmRequest && <ConfirmDialog request={confirmRequest} onDismiss={() => setConfirmRequest(null)} />}
  </>;
}

const RENEWAL_CADENCE_MONTHS: Record<string, number> = { QUARTERLY: 3, BI_ANNUAL: 6, ANNUAL: 12 };

function ReportsView({ jobs, agreements }: { jobs: Job[]; agreements: ApiAgreement[] }) {
  const completed = jobs.filter((job) => job.status === "COMPLETED").length;
  const cancelled = jobs.filter((job) => job.status === "CANCELLED").length;
  const completionRate = completed + cancelled === 0 ? null : Math.round((completed / (completed + cancelled)) * 100);

  const jobsWithQuotes = jobs.filter((job) => job.quotes.length > 0);
  const avgJobValueCents = jobsWithQuotes.length === 0 ? 0 : Math.round(jobsWithQuotes.reduce((sum, job) => sum + Math.min(...job.quotes.map((quote) => quote.cents)), 0) / jobsWithQuotes.length);

  const now = new Date();
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
    return { label: date.toLocaleDateString("en-US", { month: "short" }), cents: 0 };
  });
  agreements.filter((agreement) => agreement.paymentStatus === "SUCCEEDED").forEach((agreement) => {
    const paidAt = new Date(agreement.updatedAt);
    const diffMonths = (now.getFullYear() - paidAt.getFullYear()) * 12 + (now.getMonth() - paidAt.getMonth());
    if (diffMonths >= 0 && diffMonths < 6) months[5 - diffMonths].cents += agreement.amountCents;
  });
  const maxMonthCents = Math.max(1, ...months.map((month) => month.cents));

  const upcomingRenewals = agreements
    .filter((agreement) => agreement.paymentStatus === "SUCCEEDED" && agreement.interval !== "ONE_TIME")
    .map((agreement) => {
      const due = new Date(agreement.updatedAt);
      due.setMonth(due.getMonth() + (RENEWAL_CADENCE_MONTHS[agreement.interval] ?? 0));
      return { agreement, due };
    })
    .filter(({ due }) => due.getTime() - now.getTime() <= 30 * 24 * 60 * 60 * 1000)
    .sort((a, b) => a.due.getTime() - b.due.getTime())
    .slice(0, 6);

  return <>
    <div className="page-heading"><div><p className="eyebrow">Business health</p><h1>Reports</h1><p className="subheading">How the business is trending, at a glance.</p></div></div>
    <div className="stats-grid"><article className="stat-card"><div className="stat-label">Job completion rate <span className="stat-icon green"><Check size={14} /></span></div><strong>{completionRate === null ? "—" : `${completionRate}%`}</strong><p><span>{completed} completed · {cancelled} cancelled</span></p></article><article className="stat-card"><div className="stat-label">Average job value <span className="stat-icon blue"><RefreshCw size={14} /></span></div><strong>{formatCents(avgJobValueCents)}</strong><p><span>Across {jobsWithQuotes.length} quoted jobs</span></p></article></div>
    <section className="panel" style={{ marginTop: 14, padding: "20px 22px" }}><h3 style={{ margin: "0 0 14px" }}>Revenue, last 6 months</h3><div className="revenue-bars">{months.map((month) => <div className="revenue-bar-row" key={month.label}><span className="revenue-bar-label">{month.label}</span><span className="revenue-bar-track"><span className="revenue-bar-fill" style={{ width: `${Math.max(4, (month.cents / maxMonthCents) * 100)}%` }} /></span><span className="revenue-bar-value">{formatCents(month.cents)}</span></div>)}</div></section>
    <section className="panel" style={{ marginTop: 14 }}><div className="panel-heading"><div><h2>Upcoming renewals</h2><p>Recurring service plans due in the next 30 days</p></div></div>{upcomingRenewals.length === 0 ? <p className="empty-calendar" style={{ padding: "22px" }}>No renewals due soon.</p> : upcomingRenewals.map(({ agreement, due }) => <div className="payment-row" key={agreement.id}><span className="payment-row-main"><strong>{agreement.customer.name}</strong><small>{agreement.servicePlan}</small></span><b>{formatCents(agreement.amountCents)}</b><span className="payment-row-date">{due.toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span></div>)}</section>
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
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);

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

  function confirmDisconnect() {
    setConfirmRequest({ message: "Disconnect Stripe for this company? Card setup and payments will stop working until reconnected.", danger: true, confirmLabel: "Disconnect", onConfirm: disconnect });
  }

  async function disconnect() {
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

  return <div className="modal-backdrop" onClick={onClose}><section className="modal stripe-setup-modal" onClick={(event) => event.stopPropagation()}><button type="button" className="modal-close" onClick={onClose} aria-label="Close"><X size={17} /></button><p className="eyebrow">Payments</p><h2>Connect Stripe</h2><p className="modal-service">Let this company save cards and collect payment.</p>
    {loading ? <p className="modal-service">Loading Stripe settings...</p> : <>
      <span className={settings?.connected ? "stripe-status connected" : "stripe-status"}>{settings?.mode === "connect" ? "Connected via Stripe Connect" : settings?.mode === "manual" ? "Connected manually" : "Not connected"}</span>

      {settings?.mode === "connect" ? <>
        <p className="modal-service">This company's payments go straight to its own Stripe account ({settings.connectedAccountId ? `account ••••${settings.connectedAccountId.slice(-4)}` : "connected"}).</p>
        {message && <p className={message.error ? "form-error" : "payment-ready"}>{message.text}</p>}
        <button type="button" className="secondary-button delete-button" disabled={busy} onClick={confirmDisconnect}>Disconnect</button>
      </> : <>
        {settings?.connectAvailable ? <button type="button" className="primary-button full-width" onClick={connectWithStripe}>Connect with Stripe<span><ArrowRight size={15} /></span></button> : <p className="form-error">Stripe Connect isn't set up for this app yet. Use manual setup below instead.</p>}
        <p className="modal-service">A small Stripe window opens to sign in or create an account — this page stays put, and the window closes itself when you're done.</p>

        <button type="button" className="text-button" onClick={() => setShowManual((open) => !open)}>{showManual ? "Hide manual setup" : "Or connect manually"} <span>{showManual ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</span></button>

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
            {settings?.mode === "manual" && <button type="button" className="secondary-button delete-button" disabled={busy} onClick={confirmDisconnect}>Disconnect</button>}
          </div>
        </form>}
      </>}
    </>}
  </section>{confirmRequest && <ConfirmDialog request={confirmRequest} onDismiss={() => setConfirmRequest(null)} />}</div>;
}

function EmptyWorkspace({ activeNav, onNewJob, onNewCustomer }: { activeNav: string; onNewJob: () => void; onNewCustomer: () => void }) {
  const area = activeNav === "Overview" ? "your workspace" : activeNav.toLowerCase();
  return <div className="empty-workspace"><div className="empty-orbit"><span><Sparkles size={26} /></span></div><p className="eyebrow">{activeNav === "Overview" ? "Fresh workspace" : `${activeNav} is ready`}</p><h1>{activeNav === "Overview" ? "Start with a clean slate." : `No ${area} yet.`}</h1><p className="empty-copy">This company workspace is empty. Add your first customer and job to start building a complete operating history.</p><div className="empty-actions"><button className="primary-button" onClick={onNewCustomer}><span><Plus size={16} /></span> Add first customer</button><button className="secondary-button" onClick={onNewJob}>Create a job <span><ArrowRight size={15} /></span></button></div><div className="empty-checklist"><div><span>01</span><strong>Customer records</strong><small>Names, contacts, addresses, and job history</small></div><div><span>02</span><strong>Job calendar</strong><small>Upcoming routes and completed work</small></div><div><span>03</span><strong>Service plans</strong><small>Present, sign, and collect payment</small></div></div></div>;
}

function CustomerDirectory({ customers, onNewCustomer, onCustomerDeleted, isAdmin, companyProfile }: { customers: CustomerRecord[]; onNewCustomer: () => void; onCustomerDeleted: () => void; isAdmin: boolean; companyProfile: ApiTenantProfile | null }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"All" | "Current" | "Former">("All");
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerRecord | null>(null);
  const [editingCustomer, setEditingCustomer] = useState<CustomerRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);
  const [expandedAgreementId, setExpandedAgreementId] = useState<string | null>(null);
  const [terminatingId, setTerminatingId] = useState<string | null>(null);
  const [terminateError, setTerminateError] = useState<string | null>(null);
  const [deletingAgreementId, setDeletingAgreementId] = useState<string | null>(null);
  const [deleteAgreementError, setDeleteAgreementError] = useState<string | null>(null);
  const { showToast } = useToast();
  const filteredCustomers = customers.filter((customer) => {
    const searchable = `${customer.name} ${customer.phone} ${customer.email} ${customer.address} ${customer.tags.join(" ")} ${customer.leadSource}`.toLowerCase();
    return (filter === "All" || customer.status === filter) && searchable.includes(query.toLowerCase());
  });

  function confirmTerminatePlan(agreement: CustomerAgreement) {
    setConfirmRequest({ message: `Terminate the ${agreement.servicePlan} plan? No further visits will be auto-scheduled. Any visit already on the calendar stays as-is.`, danger: true, confirmLabel: "Terminate plan", onConfirm: () => terminatePlan(agreement) });
  }

  async function terminatePlan(agreement: CustomerAgreement) {
    setTerminatingId(agreement.id);
    setTerminateError(null);
    try {
      const response = await fetch(`/api/service-plans/${agreement.id}/terminate`, { method: "POST" });
      const payload = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not terminate this service plan");
      showToast("Service plan terminated");
      onCustomerDeleted();
    } catch (error) {
      setTerminateError(error instanceof Error ? error.message : "Could not terminate this service plan");
    } finally {
      setTerminatingId(null);
    }
  }

  function confirmDeleteAgreement(agreement: CustomerAgreement) {
    setConfirmRequest({ message: `Delete the ${agreement.servicePlan} agreement? This can't be undone.`, danger: true, confirmLabel: "Delete agreement", onConfirm: () => deleteAgreement(agreement) });
  }

  async function deleteAgreement(agreement: CustomerAgreement) {
    setDeletingAgreementId(agreement.id);
    setDeleteAgreementError(null);
    try {
      const response = await fetch(`/api/service-plans/${agreement.id}`, { method: "DELETE" });
      const payload = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not delete this service agreement");
      showToast("Service agreement deleted");
      onCustomerDeleted();
    } catch (error) {
      setDeleteAgreementError(error instanceof Error ? error.message : "Could not delete this service agreement");
    } finally {
      setDeletingAgreementId(null);
    }
  }

  function confirmDeleteCustomer(customer: CustomerRecord) {
    setConfirmRequest({ message: `Delete ${customer.name}? This also removes their jobs and service plan history. This can't be undone.`, danger: true, confirmLabel: "Delete", onConfirm: () => deleteCustomer(customer) });
  }

  async function deleteCustomer(customer: CustomerRecord) {
    setDeleting(true);
    setDeleteError(null);
    try {
      const response = await fetch(`/api/crm/customers/${customer.id}`, { method: "DELETE" });
      const payload = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not delete customer");
      showToast("Customer deleted");
      setSelectedCustomer(null);
      onCustomerDeleted();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "Could not delete customer");
    } finally {
      setDeleting(false);
    }
  }

  return <>
    <div className="page-heading"><div><p className="eyebrow">Customer records</p><h1>Customer directory</h1><p className="subheading">Every conversation, address, and completed job in one place.</p></div><button className="primary-button" onClick={onNewCustomer}><span><Plus size={16} /></span> Add customer</button></div>
    <div className="customer-toolbar"><label className="customer-search"><span><Search size={16} /></span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, phone, email, or address" /></label><div className="customer-filters">{["All", "Current", "Former"].map((item) => <button className={filter === item ? "filter-button active" : "filter-button"} key={item} onClick={() => setFilter(item as "All" | "Current" | "Former")}>{item}<span>{item === "All" ? customers.length : customers.filter((customer) => customer.status === item).length}</span></button>)}</div></div>
    <div className="customer-directory-grid"><section className="panel directory-list"><div className="directory-summary"><strong>{filteredCustomers.length} customers</strong><span>Sorted by recent activity</span></div>{filteredCustomers.length === 0 ? <p className="empty-calendar">No customers match yet.</p> : filteredCustomers.map((customer) => <button className="directory-row" key={customer.id} onClick={() => setSelectedCustomer(customer)}><span className={`avatar ${customer.color}`}>{customer.initials}</span><span className="directory-main"><strong>{customer.name}</strong><small>{customer.phone} · {customer.email}</small><small><MapPin size={11} className="icon-inline" /> {customer.address}</small>{customer.tags.length > 0 && <span className="tag-list">{customer.tags.map((tag) => <span className="tag-pill" key={tag}>{tag}</span>)}</span>}</span><span className="directory-job-count"><strong>{customer.jobs.length}</strong><small>{customer.jobs.length === 1 ? "job" : "jobs"}</small></span><span className={`customer-status ${customer.status.toLowerCase()}`}>{customer.status}</span><span className="row-arrow"><ChevronRight size={16} /></span></button>)}</section><aside className="customer-tip"><span className="insight-spark"><Sparkles size={18} /></span><strong>Customer history travels with the relationship.</strong><p>Use a customer profile before booking a new job to see previous work, quotes, and follow-up opportunities.</p></aside></div>
    {selectedCustomer && <div className="modal-backdrop" onClick={() => setSelectedCustomer(null)}><section className="modal customer-profile" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => setSelectedCustomer(null)} aria-label="Close"><X size={17} /></button><div className="profile-heading"><span className={`avatar ${selectedCustomer.color}`}>{selectedCustomer.initials}</span><div><p className="eyebrow">{selectedCustomer.status} customer</p><h2>{selectedCustomer.name}</h2></div></div><div className="profile-contact"><span><Phone size={13} className="icon-inline" /> {selectedCustomer.phone}</span><span><Mail size={13} className="icon-inline" /> {selectedCustomer.email}</span><span><MapPin size={13} className="icon-inline" /> {selectedCustomer.address}</span>{selectedCustomer.leadSource && <span><Target size={13} className="icon-inline" /> Lead source: {selectedCustomer.leadSource}</span>}</div>{selectedCustomer.tags.length > 0 && <span className="tag-list">{selectedCustomer.tags.map((tag) => <span className="tag-pill" key={tag}>{tag}</span>)}</span>}<h3>Previous jobs</h3><div className="history-list">{selectedCustomer.jobs.length === 0 ? <p className="empty-calendar">No jobs yet.</p> : selectedCustomer.jobs.map((job, index) => <div className="history-row" key={`${job.service}-${index}`}><span className="history-dot" /><span><strong>{job.service}</strong><small>{job.date} · {job.status}</small></span><b>{job.amount}</b></div>)}</div><h3>Service agreements</h3><div className="agreement-history-list">{selectedCustomer.agreements.length === 0 ? <p className="empty-calendar">No signed agreements yet.</p> : selectedCustomer.agreements.map((agreement) => <div className="agreement-history-card" key={agreement.id}><div className="agreement-history-row"><div className="agreement-history-main"><strong>{agreement.servicePlan}</strong><small>{agreementIntervalLabel(agreement.interval)} · {formatCents(agreement.amountCents)}</small><small>{agreement.signatureName ? `Signed by ${agreement.signatureName}${agreement.signedAt ? ` on ${new Date(agreement.signedAt).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}` : ""}` : agreement.interval === "ONE_TIME" ? "No signature required" : "Awaiting signature"}</small>{agreement.paymentStatus !== "SUCCEEDED" && <small>{agreement.paymentStatus === "REQUIRES_ACTION" ? "Payment pending" : agreement.paymentStatus === "FAILED" ? "Payment failed" : "Awaiting payment"}</small>}{agreement.status === "VOIDED" && <span className="status cancelled">Terminated</span>}</div>{agreement.signatureImage && <img className="agreement-signature-thumb" src={agreement.signatureImage} alt={`Signature of ${agreement.signatureName ?? "customer"}`} />}{agreement.agreementText && <button type="button" className="text-button" onClick={() => setExpandedAgreementId((current) => current === agreement.id ? null : agreement.id)}>{expandedAgreementId === agreement.id ? "Hide" : "View agreement"}</button>}{agreement.agreementText && <button type="button" className="text-button" onClick={() => printAgreement(agreement, selectedCustomer.name, companyProfile)}><Printer size={12} className="icon-inline" /> Print</button>}{isAdmin && agreement.interval !== "ONE_TIME" && agreement.status === "SIGNED" && <button type="button" className="text-button danger-text" disabled={terminatingId === agreement.id} onClick={() => confirmTerminatePlan(agreement)}>{terminatingId === agreement.id ? "Terminating..." : "Terminate plan"}</button>}{isAdmin && <button type="button" className="text-button danger-text" disabled={deletingAgreementId === agreement.id} onClick={() => confirmDeleteAgreement(agreement)}>{deletingAgreementId === agreement.id ? "Deleting..." : "Delete"}</button>}</div>{expandedAgreementId === agreement.id && agreement.agreementText && <div className="agreement-card"><div className="agreement-card-header"><span className="agreement-card-title"><FileSignature size={15} /> Service Agreement</span></div><p className="agreement-card-body">{agreement.agreementText}</p></div>}</div>)}</div>{terminateError && <p className="form-error">{terminateError}</p>}{deleteAgreementError && <p className="form-error">{deleteAgreementError}</p>}<h3 className="section-heading-row">Card on file <span className={`status ${selectedCustomer.cardOnFileStatus === "READY" ? "paid" : selectedCustomer.cardOnFileStatus === "PENDING" ? "sent" : selectedCustomer.cardOnFileStatus === "FAILED" ? "payment-failed" : "draft"}`}>{cardOnFileLabel(selectedCustomer.cardOnFileStatus)}</span></h3><p className="card-security-note">{selectedCustomer.cardOnFileStatus !== "READY" && <strong>A card on file is required for service plans. </strong>}Securely save a card for future service-plan payments. Card details go directly to Stripe.</p><CardOnFileForm customerId={selectedCustomer.id} customerName={selectedCustomer.name} onComplete={() => undefined} />{deleteError && <p className="form-error">{deleteError}</p>}<button type="button" className="secondary-button full-width edit-button" onClick={() => { setEditingCustomer(selectedCustomer); setSelectedCustomer(null); }}>Edit customer</button>{isAdmin && <button type="button" className="secondary-button full-width delete-button" disabled={deleting} onClick={() => confirmDeleteCustomer(selectedCustomer)}>{deleting ? "Deleting..." : "Delete customer"}</button>}</section></div>}
    {editingCustomer && <CustomerCreateForm customer={{ id: editingCustomer.id, name: editingCustomer.name, phone: editingCustomer.phoneRaw, email: editingCustomer.emailRaw, addressLine1: editingCustomer.addressLine1, city: editingCustomer.city, state: editingCustomer.state, postalCode: editingCustomer.postalCode, status: editingCustomer.status === "Current" ? "CURRENT" : "FORMER", tags: editingCustomer.tags, leadSource: editingCustomer.leadSource }} onClose={() => setEditingCustomer(null)} onCreated={() => { setEditingCustomer(null); showToast("Customer saved"); onCustomerDeleted(); }} />}
    {confirmRequest && <ConfirmDialog request={confirmRequest} onDismiss={() => setConfirmRequest(null)} />}
  </>;
}

function GlobalSearch({ customers, jobs, services, estimates, onClose, onSelectJob, onSelectService, onNavigate }: { customers: CustomerRecord[]; jobs: Job[]; services: ApiService[]; estimates: Estimate[]; onClose: () => void; onSelectJob: (job: Job) => void; onSelectService: (service: ApiService) => void; onNavigate: (tab: string) => void }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const matchedCustomers = q ? customers.filter((customer) => `${customer.name} ${customer.phone} ${customer.email} ${customer.address}`.toLowerCase().includes(q)).slice(0, 5) : [];
  const matchedJobs = q ? jobs.filter((job) => `${job.customer} ${job.service} ${job.address}`.toLowerCase().includes(q)).slice(0, 5) : [];
  const matchedServices = q ? services.filter((service) => `${service.name} ${service.description ?? ""}`.toLowerCase().includes(q)).slice(0, 5) : [];
  const matchedEstimates = q ? estimates.filter((estimate) => `${estimate.customer} ${estimate.title} ${estimate.number}`.toLowerCase().includes(q)).slice(0, 5) : [];
  const hasResults = matchedCustomers.length > 0 || matchedJobs.length > 0 || matchedServices.length > 0 || matchedEstimates.length > 0;

  return <div className="modal-backdrop" onClick={onClose}><section className="modal search-modal" onClick={(event) => event.stopPropagation()}>
    <button type="button" className="modal-close" onClick={onClose} aria-label="Close"><X size={17} /></button>
    <p className="eyebrow">Search</p>
    <div className="search-input-row"><Search size={16} /><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search customers, jobs, services, estimates..." /></div>
    {q && !hasResults && <p className="empty-calendar" style={{ padding: "22px" }}>No matches for &quot;{query}&quot;</p>}
    {matchedCustomers.length > 0 && <div className="search-group"><p className="search-group-title">Customers</p>{matchedCustomers.map((customer) => <button type="button" className="search-result-row" key={customer.id} onClick={() => { onNavigate("Customers"); onClose(); }}><Users size={14} /><span><strong>{customer.name}</strong><small>{customer.phone} · {customer.email}</small></span></button>)}</div>}
    {matchedJobs.length > 0 && <div className="search-group"><p className="search-group-title">Jobs</p>{matchedJobs.map((job) => <button type="button" className="search-result-row" key={job.id} onClick={() => { onSelectJob(job); onClose(); }}><ClipboardList size={14} /><span><strong>{job.customer}</strong><small>{job.service} · {job.address}</small></span></button>)}</div>}
    {matchedServices.length > 0 && <div className="search-group"><p className="search-group-title">Services</p>{matchedServices.map((service) => <button type="button" className="search-result-row" key={service.id} onClick={() => { onSelectService(service); onClose(); }}><Wrench size={14} /><span><strong>{service.name}</strong>{service.description && <small>{service.description}</small>}</span></button>)}</div>}
    {matchedEstimates.length > 0 && <div className="search-group"><p className="search-group-title">Estimates</p>{matchedEstimates.map((estimate) => <button type="button" className="search-result-row" key={estimate.id} onClick={() => { onNavigate("Estimates"); onClose(); }}><FileSignature size={14} /><span><strong>{estimate.number} · {estimate.customer}</strong><small>{estimate.title}</small></span></button>)}</div>}
  </section></div>;
}

export default function Home() {
  return <ToastProvider><Dashboard /></ToastProvider>;
}

function Dashboard() {
  const [activeNav, setActiveNav] = useState("Overview");
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [invoicingJob, setInvoicingJob] = useState<Job | null>(null);
  const [payingAgreement, setPayingAgreement] = useState<ApiAgreement | null>(null);
  const [showNewJob, setShowNewJob] = useState(false);
  const [showCreateCustomer, setShowCreateCustomer] = useState(false);
  const [showCreateService, setShowCreateService] = useState(false);
  const [editingService, setEditingService] = useState<ApiService | null>(null);
  const [editingJob, setEditingJob] = useState<Job | null>(null);
  const [showCreateMember, setShowCreateMember] = useState(false);
  const [editingMember, setEditingMember] = useState<ApiUser | null>(null);
  const [showCreateEstimate, setShowCreateEstimate] = useState(false);
  const [showStripeSetup, setShowStripeSetup] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [workspaceState, setWorkspaceState] = useState<"loading" | "empty" | "ready" | "error">("loading");
  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [deletingJob, setDeletingJob] = useState(false);
  const [deleteJobError, setDeleteJobError] = useState<string | null>(null);
  const [completingJob, setCompletingJob] = useState(false);
  const [completeJobError, setCompleteJobError] = useState<string | null>(null);
  const [updatingJobStatus, setUpdatingJobStatus] = useState(false);
  const [jobStatusError, setJobStatusError] = useState<string | null>(null);
  const [sendingReminder, setSendingReminder] = useState(false);
  const [reminderError, setReminderError] = useState<string | null>(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const [topbarMenuOpen, setTopbarMenuOpen] = useState(false);
  const topbarMenuRef = useRef<HTMLDivElement>(null);
  const [showSearch, setShowSearch] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const [stripeConnectMessage, setStripeConnectMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);
  const { toasts, showToast, dismiss } = useToast();
  const { orgRole } = useAuth();
  const isAdmin = orgRole === "org:admin";
  const { organization } = useOrganization();
  const { user } = useUser();
  const { signOut, openOrganizationProfile } = useClerk();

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

  useEffect(() => {
    if (!notificationsOpen) return;
    function handleClickOutside(event: MouseEvent) {
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) setNotificationsOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [notificationsOpen]);

  const workspaceName = organization?.name ?? "Your company";
  const adminName = user?.fullName ?? user?.primaryEmailAddress?.emailAddress ?? "Your account";
  const adminInitials = initialsFrom(user?.fullName ?? user?.primaryEmailAddress?.emailAddress);
  const roleLabel = formatRole(orgRole);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const stripeResult = params.get("stripe");
    if (params.get("tab") === "payments") setActiveNav("Invoices");
    if (stripeResult === "connected") setStripeConnectMessage({ text: "Stripe connected.", error: false });
    if (stripeResult === "error") setStripeConnectMessage({ text: "Could not connect Stripe. Please try again.", error: true });
    if (stripeResult === "paid") { setStripeConnectMessage({ text: "Payment received. Thank you!", error: false }); refreshOverview(); }
    if (params.has("tab") || params.has("stripe")) window.history.replaceState({}, "", window.location.pathname);
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
  const viewCustomers = useMemo(() => (overview?.customers ?? []).map((customer) => toViewCustomer(customer, viewJobs, overview?.agreements ?? [])), [overview, viewJobs]);
  const agreements = overview?.agreements ?? [];
  const services = overview?.services ?? [];
  const users = overview?.users ?? [];
  const viewEstimates = useMemo(() => (overview?.estimates ?? []).map(toViewEstimate), [overview]);
  const companyProfile = overview?.tenant ?? null;

  const today = todayKey();
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonthLabel = now.toLocaleDateString("en-US", { month: "long" });
  const todaysJobs = viewJobs.filter((job) => job.date === today);
  const jobsThisYear = viewJobs.filter((job) => job.date === null || Number(job.date.slice(0, 4)) === currentYear);
  const servicePlans = agreements.filter((agreement) => agreement.status === "SIGNED");
  const revenueCents = agreements
    .filter((agreement) => agreement.paymentStatus === "SUCCEEDED" && new Date(agreement.updatedAt).getFullYear() === now.getFullYear() && new Date(agreement.updatedAt).getMonth() === now.getMonth())
    .reduce((sum, agreement) => sum + agreement.amountCents, 0);
  const completedJobIds = new Set(agreements.filter((agreement) => agreement.jobId).map((agreement) => agreement.jobId));
  const completedJobsWithoutPlan = viewJobs.filter((job) => job.status === "COMPLETED" && !completedJobIds.has(job.id));
  const overdueInvoices = agreements.filter((agreement) => invoiceStatusFor(agreement) === "Overdue");
  const cardsNeededForPlans = viewCustomers.filter((customer) => customer.cardOnFileStatus !== "READY" && customer.agreements.some((agreement) => agreement.interval !== "ONE_TIME"));
  const notifications: { id: string; label: string; onClick: () => void }[] = [
    ...(todaysJobs.length > 0 ? [{ id: "today", label: `${todaysJobs.length} ${todaysJobs.length === 1 ? "job" : "jobs"} scheduled today`, onClick: () => setActiveNav("Calendar") }] : []),
    ...(overdueInvoices.length > 0 ? [{ id: "overdue", label: `${overdueInvoices.length} overdue ${overdueInvoices.length === 1 ? "invoice" : "invoices"}`, onClick: () => setActiveNav("Invoices") }] : []),
    ...(completedJobsWithoutPlan.length > 0 ? [{ id: "noplan", label: `${completedJobsWithoutPlan.length} completed ${completedJobsWithoutPlan.length === 1 ? "job" : "jobs"} without a service plan offer`, onClick: () => setActiveNav("Jobs") }] : []),
    ...(cardsNeededForPlans.length > 0 ? [{ id: "nocard", label: `${cardsNeededForPlans.length} service-plan ${cardsNeededForPlans.length === 1 ? "customer" : "customers"} missing a card on file`, onClick: () => setActiveNav("Customers") }] : []),
  ];
  const recentActivity = agreements.slice(0, 4).map((agreement) => ({
    id: agreement.id,
    label: agreement.paymentStatus === "SUCCEEDED" ? `Payment received from ${agreement.customer.name}` : `Service plan signed by ${agreement.customer.name}`,
    detail: `${agreement.servicePlan} · ${formatCents(agreement.amountCents)}`,
    date: new Date(agreement.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    icon: agreement.paymentStatus === "SUCCEEDED" ? "mint" as const : "coral" as const,
    Symbol: agreement.paymentStatus === "SUCCEEDED" ? Check : ArrowUpRight,
  }));

  const refreshOverview = () => fetch("/api/crm/overview").then((response) => response.ok ? response.json() as Promise<OverviewPayload> : null).then((data) => { if (data) setOverview(data); }).catch(() => undefined);

  function confirmDeleteJob(job: Job) {
    setConfirmRequest({ message: `Delete the ${job.service} job for ${job.customer}? This can't be undone. If a service plan or invoice is on file for this job, it will stay on the customer's record but will no longer be linked to this job.`, danger: true, confirmLabel: "Delete", onConfirm: () => deleteJob(job) });
  }

  async function deleteJob(job: Job) {
    setDeletingJob(true);
    setDeleteJobError(null);
    try {
      const response = await fetch(`/api/crm/jobs/${job.id}`, { method: "DELETE" });
      const payload = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not delete job");
      showToast("Job deleted");
      setSelectedJob(null);
      await refreshOverview();
    } catch (error) {
      setDeleteJobError(error instanceof Error ? error.message : "Could not delete job");
    } finally {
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
      setInvoicingJob({ ...job, status: "COMPLETED", statusLabel: "Completed" });
      refreshOverview();
    } catch (error) {
      setCompleteJobError(error instanceof Error ? error.message : "Could not mark job completed");
    } finally {
      setCompletingJob(false);
    }
  }

  async function updateJobStatus(job: Job, status: "IN_PROGRESS" | "CANCELLED") {
    setUpdatingJobStatus(true);
    setJobStatusError(null);
    try {
      const response = await fetch(`/api/crm/jobs/${job.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
      const payload = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not update job status");
      showToast(status === "IN_PROGRESS" ? "Job started" : "Job cancelled");
      setSelectedJob(null);
      refreshOverview();
    } catch (error) {
      setJobStatusError(error instanceof Error ? error.message : "Could not update job status");
    } finally {
      setUpdatingJobStatus(false);
    }
  }

  function confirmCancelJob(job: Job) {
    setConfirmRequest({ message: `Cancel the ${job.service} job for ${job.customer}? It will be kept on record as cancelled — you can still find it under Jobs.`, danger: true, confirmLabel: "Cancel job", onConfirm: () => updateJobStatus(job, "CANCELLED") });
  }

  async function sendReminder(job: Job) {
    setSendingReminder(true);
    setReminderError(null);
    try {
      const response = await fetch(`/api/crm/jobs/${job.id}/send-reminder`, { method: "POST" });
      const payload = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not send reminder");
      setSelectedJob((current) => current && current.id === job.id ? { ...current, reminderSentAt: new Date().toISOString() } : current);
      showToast("Reminder email sent");
      refreshOverview();
    } catch (error) {
      setReminderError(error instanceof Error ? error.message : "Could not send reminder");
    } finally {
      setSendingReminder(false);
    }
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand-mark"><Image src="/bidtorev-logo.jpg" alt="BidToRev Home Service CRM" width={220} height={116} priority /></div>
        <button type="button" className="workspace-switcher" onClick={() => openOrganizationProfile()} title="Manage company name and logo">{organization?.hasImage ? <img className="workspace-dot workspace-logo" src={organization.imageUrl} alt={workspaceName} /> : <span className="workspace-dot">{workspaceName.charAt(0).toUpperCase()}</span>}<span><strong>{workspaceName}</strong><small>Operations workspace</small></span><span className="chevron"><ChevronDown size={15} /></span></button>
        <nav className="primary-nav" aria-label="Main navigation">
          {NAV_ITEMS.map((label) => <button className={activeNav === label ? "nav-item active" : "nav-item"} key={label} onClick={() => setActiveNav(label)}><span className="nav-icon"><NavIcon label={label} size={17} /></span>{label}</button>)}
        </nav>
        <div className="sidebar-bottom" ref={userMenuRef}><button type="button" className="nav-item" onClick={() => setShowSettings(true)}><span className="nav-icon"><Settings size={17} /></span>Settings</button><div className="user-chip"><span className="avatar dark">{adminInitials}</span><span><strong>{adminName}</strong><small>{roleLabel}</small></span><button type="button" className="more" aria-label="Account menu" onClick={() => setUserMenuOpen((open) => !open)}>•••</button></div>{userMenuOpen && <div className="user-menu"><button type="button" className="user-menu-item" onClick={() => { setUserMenuOpen(false); setShowSettings(true); }}>Settings</button><a className="user-menu-item" href="/select-organization">Switch company</a><button type="button" className="user-menu-item" onClick={() => signOut({ redirectUrl: "/sign-in" })}>Sign out</button></div>}</div>
      </aside>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        {NAV_ITEMS.map((label) => <button className={activeNav === label ? "mobile-nav-item active" : "mobile-nav-item"} key={label} onClick={() => setActiveNav(label)}><span className="mobile-nav-icon"><NavIcon label={label} size={19} /></span><span>{label}</span></button>)}
      </nav>

      <section className="content">
        <header className="topbar"><div className="mobile-brand"><Image src="/bidtorev-logo.jpg" alt="BidToRev Home Service CRM" width={150} height={78} priority /></div><div className="topbar-actions"><button type="button" className="icon-button" aria-label="Search" onClick={() => setShowSearch(true)}><Search size={17} /></button><div className="topbar-notifications" ref={notificationsRef}><button type="button" className="notification" aria-label="Notifications" onClick={() => setNotificationsOpen((open) => !open)}><Bell size={17} />{notifications.length > 0 && <i />}</button>{notificationsOpen && <div className="user-menu topbar-user-menu notifications-panel"><p className="notifications-title">Notifications</p>{notifications.length === 0 ? <p className="notifications-empty">You&apos;re all caught up.</p> : notifications.map((item) => <button type="button" className="notification-row" key={item.id} onClick={() => { item.onClick(); setNotificationsOpen(false); }}>{item.label}</button>)}</div>}</div><div className="topbar-user" ref={topbarMenuRef}><button type="button" className="avatar dark mobile-avatar" aria-label="Account menu" onClick={() => setTopbarMenuOpen((open) => !open)}>{adminInitials}</button>{topbarMenuOpen && <div className="user-menu topbar-user-menu"><button type="button" className="user-menu-item" onClick={() => { setTopbarMenuOpen(false); setShowSettings(true); }}>Settings</button><a className="user-menu-item" href="/select-organization">Switch company</a><button type="button" className="user-menu-item" onClick={() => signOut({ redirectUrl: "/sign-in" })}>Sign out</button></div>}</div></div></header>
        <div className="page-content">
          {workspaceState === "loading" ? <div className="workspace-loading"><span className="spinner" /><p>Loading your company workspace...</p></div> : workspaceState === "error" ? <div className="workspace-loading"><p>We could not load this company workspace yet. Check your database connection and sign in again.</p></div> : activeNav === "Services" ? <ServicesView services={services} onAddService={() => setShowCreateService(true)} onSelectService={(service) => setEditingService(service)} /> : activeNav === "Team" ? <TeamView users={users} onAddMember={() => setShowCreateMember(true)} onSelectMember={(member) => setEditingMember(member)} /> : activeNav === "Estimates" ? <EstimatesView estimates={viewEstimates} onNewEstimate={() => setShowCreateEstimate(true)} onChanged={refreshOverview} isAdmin={isAdmin} /> : activeNav === "Invoices" ? <InvoicesView agreements={agreements} onOpenStripeSetup={() => setShowStripeSetup(true)} connectMessage={stripeConnectMessage} onCollectPayment={(agreement) => setPayingAgreement(agreement)} onChanged={refreshOverview} isAdmin={isAdmin} /> : activeNav === "Agreements" ? <AgreementsView agreements={agreements} onChanged={refreshOverview} isAdmin={isAdmin} companyProfile={companyProfile} /> : activeNav === "Reports" ? <ReportsView jobs={viewJobs} agreements={agreements} /> : workspaceState === "empty" ? <EmptyWorkspace activeNav={activeNav} onNewJob={() => setShowNewJob(true)} onNewCustomer={() => setShowCreateCustomer(true)} /> : activeNav === "Customers" ? <CustomerDirectory customers={viewCustomers} onNewCustomer={() => setShowCreateCustomer(true)} onCustomerDeleted={refreshOverview} isAdmin={isAdmin} companyProfile={companyProfile} /> : activeNav === "Calendar" ? <CalendarView jobs={viewJobs} onSelectJob={(job) => setSelectedJob(job)} onNewJob={() => setShowNewJob(true)} /> : activeNav === "Jobs" ? <JobsView jobs={viewJobs} onSelectJob={(job) => setSelectedJob(job)} onNewJob={() => setShowNewJob(true)} /> : <>
          <div className="page-heading"><div><p className="eyebrow">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</p><h1>Good morning, {user?.firstName ?? "there"} <span><Sparkles size={22} /></span></h1><p className="subheading">Here&apos;s what&apos;s happening across your business today.</p></div><button className="primary-button" onClick={() => setShowNewJob(true)}><span><Plus size={16} /></span> New job</button></div>
          <div className="stats-grid"><button type="button" className="stat-card" onClick={() => setActiveNav("Invoices")}><div className="stat-label">Revenue collected <span className="stat-icon green"><TrendingUp size={14} /></span></div><strong>{formatCents(revenueCents)}</strong><p><span>{currentMonthLabel} · from signed and paid service plans</span></p></button><button type="button" className="stat-card" onClick={() => setActiveNav("Jobs")}><div className="stat-label">Jobs on the books <span className="stat-icon orange"><Briefcase size={14} /></span></div><strong>{jobsThisYear.length}</strong><p><span>{currentYear} · {todaysJobs.length} scheduled today</span></p></button><button type="button" className="stat-card" onClick={() => setActiveNav("Customers")}><div className="stat-label">Customers <span className="stat-icon purple"><Users size={14} /></span></div><strong>{viewCustomers.length}</strong><p><span>{viewCustomers.filter((customer) => customer.status === "Current").length} current</span></p></button><button type="button" className="stat-card" onClick={() => setActiveNav("Invoices")}><div className="stat-label">Service plans <span className="stat-icon blue"><RefreshCw size={14} /></span></div><strong>{servicePlans.length}</strong><p><span>Signed agreements</span></p></button></div>
          <div className="dashboard-grid">
            <section className="panel"><div className="panel-heading"><div><h2>Today&apos;s schedule</h2><p>{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })} <span className="live-dot" /> Live</p></div><button className="text-button" onClick={() => setActiveNav("Calendar")}>View calendar <span><ArrowRight size={15} /></span></button></div><div>{todaysJobs.length === 0 ? <p className="empty-calendar" style={{ padding: "22px" }}>No jobs scheduled today.</p> : todaysJobs.map((job) => <button className="job-row" key={job.id} onClick={() => setSelectedJob(job)}><span className="job-time">{job.time}</span><span className={`job-marker ${job.color}`} /><span className="job-info"><strong>{job.customer}</strong><span>{job.service}</span><small>{job.address}</small></span><span className={`status ${job.statusLabel.toLowerCase().replace(" ", "-")}`}>{job.statusLabel}</span><span className="job-tech avatar">{job.tech}</span><span className="row-arrow"><ChevronRight size={16} /></span></button>)}</div><button className="schedule-footer" onClick={() => setActiveNav("Calendar")}>View all {viewJobs.length} jobs <span><ArrowRight size={15} /></span></button></section>
            <section className="panel"><div className="panel-heading"><div><h2>Recent customers</h2><p>Stay close to your customers</p></div><button className="circle-button" aria-label="Add customer" onClick={() => setShowCreateCustomer(true)}><Plus size={16} /></button></div><div>{viewCustomers.length === 0 ? <p className="empty-calendar" style={{ padding: "22px" }}>No customers yet.</p> : viewCustomers.slice(0, 4).map((customer) => <button className="customer-row" key={customer.id} onClick={() => setActiveNav("Customers")}><span className={`avatar ${customer.color}`}>{customer.initials}</span><span><strong>{customer.name}</strong><small>{customer.status} · {customer.jobs[0]?.service ?? "No jobs yet"}</small></span><span className="row-arrow"><ChevronRight size={16} /></span></button>)}</div><button className="schedule-footer" onClick={() => setActiveNav("Customers")}>View customer directory <span><ArrowRight size={15} /></span></button></section>
          </div>
          <section className="bottom-grid"><div className="insight-banner"><span className="insight-spark"><Sparkles size={18} /></span><div><strong>{completedJobsWithoutPlan.length > 0 ? "A follow-up can fill next week." : "You're all caught up."}</strong><p>{completedJobsWithoutPlan.length > 0 ? `You have ${completedJobsWithoutPlan.length} completed ${completedJobsWithoutPlan.length === 1 ? "job" : "jobs"} without a service plan offer.` : "Every completed job has been offered a service plan."}</p></div></div><div className="activity-panel"><div className="panel-heading"><div><h2>Activity</h2><p>Recent updates from your team</p></div></div>{recentActivity.length === 0 ? <p className="empty-calendar" style={{ padding: "22px" }}>No recent activity yet.</p> : recentActivity.map((item) => <div className="activity-item" key={item.id}><span className={`activity-symbol ${item.icon}`}><item.Symbol size={13} /></span><span><strong>{item.label}</strong><small>{item.detail}</small></span><time>{item.date}</time></div>)}</div></section>
          </>}
        </div>
      </section>

      {selectedJob && <div className="modal-backdrop" onClick={() => { setSelectedJob(null); setDeleteJobError(null); setCompleteJobError(null); setReminderError(null); setJobStatusError(null); }}><section className="modal" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => { setSelectedJob(null); setDeleteJobError(null); setCompleteJobError(null); setReminderError(null); setJobStatusError(null); }} aria-label="Close"><X size={17} /></button><p className="eyebrow">{selectedJob.time} · {selectedJob.statusLabel}</p><h2>{selectedJob.customer}</h2><p className="modal-service">{selectedJob.service}</p><div className="modal-details"><span><MapPin size={13} className="icon-inline" /> {selectedJob.address}</span><span><DollarSign size={13} className="icon-inline" /> Quote {formatQuotes(selectedJob.quotes)}</span>{selectedJob.tech !== "—" && <span><HardHat size={13} className="icon-inline" /> Technician {selectedJob.tech}</span>}</div><JobPhotos jobId={selectedJob.id} initialPhotos={selectedJob.photos} />{selectedJob.status === "SCHEDULED" && <button type="button" className="secondary-button full-width" disabled={updatingJobStatus} onClick={() => updateJobStatus(selectedJob, "IN_PROGRESS")}>{updatingJobStatus ? "Starting..." : "Start job"}</button>}{(selectedJob.status === "SCHEDULED" || selectedJob.status === "IN_PROGRESS") && <button className="primary-button full-width" disabled={completingJob} onClick={() => completeJob(selectedJob)}>{completingJob ? "Marking complete..." : "Job completed"}<span><ArrowRight size={15} /></span></button>}{selectedJob.status === "COMPLETED" && <button className="primary-button full-width" onClick={() => { setInvoicingJob(selectedJob); setSelectedJob(null); }}>Create invoice <span><ArrowRight size={15} /></span></button>}{selectedJob.status === "CANCELLED" && <p className="modal-service">This job was cancelled.</p>}{completeJobError && <p className="form-error">{completeJobError}</p>}{jobStatusError && <p className="form-error">{jobStatusError}</p>}{(selectedJob.status === "SCHEDULED" || selectedJob.status === "IN_PROGRESS") && (selectedJob.reminderSentAt ? <p className="modal-service">Reminder sent {new Date(selectedJob.reminderSentAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</p> : selectedJob.customerEmail ? <button type="button" className="secondary-button full-width" disabled={sendingReminder} onClick={() => sendReminder(selectedJob)}>{sendingReminder ? "Sending..." : "Send reminder email"}</button> : <p className="modal-service">Add a customer email to send reminders.</p>)}{reminderError && <p className="form-error">{reminderError}</p>}{deleteJobError && <p className="form-error">{deleteJobError}</p>}<button type="button" className="secondary-button full-width edit-button" onClick={() => { setEditingJob(selectedJob); setSelectedJob(null); }}>Edit job</button>{(selectedJob.status === "SCHEDULED" || selectedJob.status === "IN_PROGRESS") && <button type="button" className="secondary-button full-width" disabled={updatingJobStatus} onClick={() => confirmCancelJob(selectedJob)}>Cancel job</button>}{isAdmin && <button type="button" className="secondary-button full-width delete-button" disabled={deletingJob} onClick={() => confirmDeleteJob(selectedJob)}>{deletingJob ? "Deleting..." : "Delete job"}</button>}</section></div>}
      {invoicingJob && <InvoiceCreateForm jobId={invoicingJob.id} service={invoicingJob.service} quotes={invoicingJob.quotes} onClose={() => setInvoicingJob(null)} onCreated={(agreement) => { const customerName = invoicingJob.customer; setPayingAgreement({ id: agreement.id, customerId: invoicingJob.customerId, jobId: invoicingJob.id, servicePlan: agreement.servicePlan, interval: agreement.interval, amountCents: agreement.amountCents, status: "PENDING", paymentStatus: "NOT_STARTED", sentAt: new Date().toISOString(), dueDate: null, signatureName: null, signatureImage: null, signedAt: null, notes: null, updatedAt: new Date().toISOString(), customer: { name: customerName } }); setInvoicingJob(null); refreshOverview(); }} />}
      {payingAgreement && <SignServiceAgreement agreementId={payingAgreement.id} customerName={payingAgreement.customer.name} tenantName={workspaceName} servicePlan={payingAgreement.servicePlan} amountCents={payingAgreement.amountCents} interval={payingAgreement.interval} onClose={() => setPayingAgreement(null)} onSigned={() => { setPayingAgreement(null); showToast(payingAgreement.interval === "ONE_TIME" ? "Agreement signed and saved" : "Agreement signed — next visit added to the calendar"); refreshOverview(); }} />}
      {showCreateEstimate && <EstimateCreateForm onClose={() => setShowCreateEstimate(false)} onCreated={() => { setShowCreateEstimate(false); showToast("Estimate created"); refreshOverview(); }} />}
      {showCreateCustomer && <CustomerCreateForm onClose={() => setShowCreateCustomer(false)} onCreated={() => { setShowCreateCustomer(false); showToast("Customer added"); refreshOverview(); }} />}
      {showNewJob && <JobCreateForm onClose={() => setShowNewJob(false)} onCreated={() => { setShowNewJob(false); showToast("Job created"); refreshOverview(); }} />}
      {showCreateService && <ServiceCreateForm onClose={() => setShowCreateService(false)} onCreated={() => { setShowCreateService(false); showToast("Service added"); refreshOverview(); }} />}
      {editingService && <ServiceCreateForm service={editingService} onClose={() => setEditingService(null)} onCreated={() => { setEditingService(null); showToast("Service saved"); refreshOverview(); }} isAdmin={isAdmin} />}
      {editingJob && <JobEditForm job={{ id: editingJob.id, serviceIds: editingJob.serviceIds, address: editingJob.address, assignedToId: editingJob.assignedToId, ...editingJob.quoteAmounts, scheduledAt: editingJob.scheduledAtInput, notes: editingJob.notes }} onClose={() => setEditingJob(null)} onSaved={() => { setEditingJob(null); showToast("Job saved"); refreshOverview(); }} />}
      {showCreateMember && <TeamMemberForm onClose={() => setShowCreateMember(false)} onCreated={() => { setShowCreateMember(false); showToast("Team member added"); refreshOverview(); }} />}
      {editingMember && <TeamMemberForm member={editingMember} onClose={() => setEditingMember(null)} onCreated={() => { setEditingMember(null); showToast("Team member saved"); refreshOverview(); }} isAdmin={isAdmin} />}
      {showStripeSetup && <StripeSetupModal onClose={() => setShowStripeSetup(false)} />}
      {showSettings && <CompanySettings onClose={() => setShowSettings(false)} initialProfile={companyProfile} isAdmin={isAdmin} onOpenBranding={() => { setShowSettings(false); openOrganizationProfile(); }} onOpenBilling={() => { setShowSettings(false); setShowStripeSetup(true); }} onSaved={() => { setShowSettings(false); showToast("Company settings saved"); refreshOverview(); }} />}
      {showSearch && <GlobalSearch customers={viewCustomers} jobs={viewJobs} services={services} estimates={viewEstimates} onClose={() => setShowSearch(false)} onSelectJob={(job) => setSelectedJob(job)} onSelectService={(service) => setEditingService(service)} onNavigate={(tab) => setActiveNav(tab)} />}
      {confirmRequest && <ConfirmDialog request={confirmRequest} onDismiss={() => setConfirmRequest(null)} />}
      <Toaster toasts={toasts} onDismiss={dismiss} />
    </main>
  );
}
