"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import CardOnFileForm from "@/app/components/CardOnFileForm";
import ServicePlanOffer from "@/app/components/ServicePlanOffer";
import CustomerCreateForm from "@/app/components/CustomerCreateForm";
import JobCreateForm from "@/app/components/JobCreateForm";

type Job = { id: number; customerId: string; time: string; customer: string; service: string; address: string; tech: string; status: string; color: string };
type CustomerRecord = { id: string; initials: string; name: string; phone: string; email: string; address: string; status: "Current" | "Former"; jobs: { service: string; date: string; amount: string; status: string }[]; color: string };
type CalendarJob = Job & { date: string };

const jobs: Job[] = [
  { id: 1, customerId: "customer_maya", time: "8:30 AM", customer: "Maya Rodriguez", service: "Window cleaning", address: "18 Alder Street, Austin", tech: "JR", status: "Confirmed", color: "coral" },
  { id: 2, customerId: "customer_hill", time: "10:00 AM", customer: "The Hill House", service: "Solar panel cleaning", address: "402 Westfield Drive, Austin", tech: "TK", status: "In progress", color: "mint" },
  { id: 3, customerId: "customer_jon", time: "1:15 PM", customer: "Jon Bell", service: "Pressure washing estimate", address: "77 Larkspur Lane, Austin", tech: "AM", status: "Needs attention", color: "yellow" },
  { id: 4, customerId: "customer_sierra", time: "3:30 PM", customer: "Sierra & Co.", service: "Recurring window cleaning", address: "220 Congress Avenue, Austin", tech: "JR", status: "Confirmed", color: "blue" },
];

const calendarJobs: CalendarJob[] = [
  { ...jobs[0], date: "2026-08-20" },
  { ...jobs[1], date: "2026-08-20" },
  { ...jobs[2], date: "2026-08-20" },
  { ...jobs[3], date: "2026-08-20" },
  { id: 5, customerId: "customer_maya", date: "2026-08-12", time: "9:00 AM", customer: "Maya Rodriguez", service: "Exterior window cleaning", address: "18 Alder Street, Austin", tech: "JR", status: "Completed", color: "coral" },
  { id: 6, customerId: "customer_hill", date: "2026-08-05", time: "11:30 AM", customer: "The Hill House", service: "Solar panel cleaning", address: "402 Westfield Drive, Austin", tech: "TK", status: "Completed", color: "mint" },
  { id: 7, customerId: "customer_sierra", date: "2026-08-22", time: "8:00 AM", customer: "Sierra & Co.", service: "Recurring window cleaning", address: "220 Congress Avenue, Austin", tech: "JR", status: "Confirmed", color: "blue" },
  { id: 8, customerId: "customer_jon", date: "2026-08-27", time: "2:00 PM", customer: "Jon Bell", service: "Pressure washing", address: "77 Larkspur Lane, Austin", tech: "AM", status: "Confirmed", color: "yellow" },
  { id: 9, customerId: "customer_maya", date: "2026-09-03", time: "9:30 AM", customer: "Maya Rodriguez", service: "Annual maintenance", address: "18 Alder Street, Austin", tech: "JR", status: "Confirmed", color: "coral" },
];

function CalendarView({ onSelectJob }: { onSelectJob: (job: Job) => void }) {
  const [monthOffset, setMonthOffset] = useState(0);
  const [filter, setFilter] = useState<"All" | "Upcoming" | "Past">("All");
  const month = new Date(2026, 7 + monthOffset, 1);
  const monthKey = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`;
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const leadingDays = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
  const visibleJobs = calendarJobs.filter((job) => {
    const inMonth = job.date.startsWith(monthKey);
    const isPast = job.date < "2026-08-20";
    return inMonth && (filter === "All" || (filter === "Past" && isPast) || (filter === "Upcoming" && !isPast));
  });
  const monthJobs = calendarJobs.filter((job) => job.date.startsWith(monthKey));
  const calendarDays = Array.from({ length: leadingDays + daysInMonth }, (_, index) => index < leadingDays ? null : index - leadingDays + 1);

  return <>
    <div className="page-heading"><div><p className="eyebrow">Schedule overview</p><h1>Job calendar</h1><p className="subheading">See completed work, today&apos;s route, and what&apos;s coming next.</p></div><button className="primary-button"><span>＋</span> New job</button></div>
    <div className="calendar-toolbar"><div className="month-controls"><button className="circle-button" onClick={() => setMonthOffset((value) => value - 1)} aria-label="Previous month">‹</button><strong>{month.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</strong><button className="circle-button" onClick={() => setMonthOffset((value) => value + 1)} aria-label="Next month">›</button><button className="today-button" onClick={() => setMonthOffset(0)}>Today</button></div><div className="customer-filters">{["All", "Upcoming", "Past"].map((item) => <button className={filter === item ? "filter-button active" : "filter-button"} key={item} onClick={() => setFilter(item as "All" | "Upcoming" | "Past")}>{item}<span>{item === "All" ? monthJobs.length : monthJobs.filter((job) => item === "Past" ? job.date < "2026-08-20" : job.date >= "2026-08-20").length}</span></button>)}</div></div>
    <section className="panel calendar-panel"><div className="calendar-weekdays">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <span key={day}>{day}</span>)}</div><div className="calendar-grid">{calendarDays.map((day, index) => { const dayJobs = day ? visibleJobs.filter((job) => Number(job.date.slice(-2)) === day) : []; const isToday = day === 20 && monthOffset === 0; return <div className={isToday ? "calendar-day today" : "calendar-day"} key={`${monthKey}-${index}`}>{day && <><span className="day-number">{day}</span><div className="day-jobs">{dayJobs.map((job) => <button className={`calendar-event ${job.color}`} key={job.id} onClick={() => onSelectJob(job)}><span>{job.time}</span><strong>{job.customer}</strong><small>{job.service}</small></button>)}</div></>}</div>; })}</div></section>
    <div className="calendar-list"><h2>All jobs in this month</h2>{monthJobs.length === 0 ? <p className="empty-calendar">No jobs scheduled for this month.</p> : monthJobs.sort((a, b) => a.date.localeCompare(b.date)).map((job) => <button className="calendar-list-row" key={`list-${job.id}`} onClick={() => onSelectJob(job)}><span className={`job-marker ${job.color}`} /><span><strong>{new Date(`${job.date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })} · {job.customer}</strong><small>{job.time} · {job.service}</small></span><span className={`status ${job.status.toLowerCase().replace(" ", "-")}`}>{job.status}</span><span className="row-arrow">›</span></button>)}</div>
  </>;
}

function EmptyWorkspace({ activeNav, onNewJob, onNewCustomer }: { activeNav: string; onNewJob: () => void; onNewCustomer: () => void }) {
  const area = activeNav === "Overview" ? "your workspace" : activeNav.toLowerCase();
  return <div className="empty-workspace"><div className="empty-orbit"><span>✦</span></div><p className="eyebrow">{activeNav === "Overview" ? "Fresh workspace" : `${activeNav} is ready`}</p><h1>{activeNav === "Overview" ? "Start with a clean slate." : `No ${area} yet.`}</h1><p className="empty-copy">This company workspace is empty. Add your first customer and job to start building a complete operating history.</p><div className="empty-actions"><button className="primary-button" onClick={onNewCustomer}><span>＋</span> Add first customer</button><button className="secondary-button" onClick={onNewJob}>Create a job <span>→</span></button></div><div className="empty-checklist"><div><span>01</span><strong>Customer records</strong><small>Names, contacts, addresses, and job history</small></div><div><span>02</span><strong>Job calendar</strong><small>Upcoming routes and completed work</small></div><div><span>03</span><strong>Service plans</strong><small>Present, sign, and collect payment</small></div></div></div>;
}

const customers: CustomerRecord[] = [
  { id: "customer_maya", initials: "MR", name: "Maya Rodriguez", phone: "(512) 555-0182", email: "maya.rodriguez@example.com", address: "18 Alder Street, Austin, TX 78701", status: "Current", jobs: [{ service: "Window cleaning", date: "Aug 20, 2026", amount: "$680", status: "Scheduled" }, { service: "Exterior window cleaning", date: "May 14, 2026", amount: "$680", status: "Completed" }], color: "coral" },
  { id: "customer_hill", initials: "TH", name: "The Hill House", phone: "(512) 555-0144", email: "hello@thehillhouse.example", address: "402 Westfield Drive, Austin, TX 78704", status: "Current", jobs: [{ service: "Solar panel cleaning", date: "Aug 20, 2026", amount: "$420", status: "In progress" }, { service: "Annual solar maintenance", date: "Aug 20, 2025", amount: "$420", status: "Completed" }], color: "mint" },
  { id: "customer_jon", initials: "JB", name: "Jon Bell", phone: "(512) 555-0116", email: "jon.bell@example.com", address: "77 Larkspur Lane, Austin, TX 78745", status: "Current", jobs: [{ service: "Pressure washing estimate", date: "Aug 20, 2026", amount: "$0", status: "Estimate" }], color: "yellow" },
  { id: "customer_sierra", initials: "SC", name: "Sierra & Co.", phone: "(512) 555-0198", email: "office@sierra.example.com", address: "220 Congress Avenue, Austin, TX 78701", status: "Current", jobs: [{ service: "Recurring window cleaning", date: "Aug 22, 2026", amount: "$540", status: "Scheduled" }, { service: "Window cleaning", date: "Jun 18, 2026", amount: "$540", status: "Completed" }], color: "blue" },
  { id: "customer_drew", initials: "DP", name: "Drew Parker", phone: "(512) 555-0167", email: "drew.parker@example.com", address: "901 Briarwood Road, Austin, TX 78731", status: "Former", jobs: [{ service: "Quarterly window cleaning", date: "Dec 02, 2025", amount: "$390", status: "Completed" }, { service: "Quarterly window cleaning", date: "Sep 04, 2025", amount: "$390", status: "Completed" }], color: "purple" },
];

function CustomerDirectory() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"All" | "Current" | "Former">("All");
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerRecord | null>(null);
  const [showCreateCustomer, setShowCreateCustomer] = useState(false);
  const filteredCustomers = customers.filter((customer) => {
    const searchable = `${customer.name} ${customer.phone} ${customer.email} ${customer.address}`.toLowerCase();
    return (filter === "All" || customer.status === filter) && searchable.includes(query.toLowerCase());
  });

  return <>
    <div className="page-heading"><div><p className="eyebrow">Customer records</p><h1>Customer directory</h1><p className="subheading">Every conversation, address, and completed job in one place.</p></div><button className="primary-button" onClick={() => setShowCreateCustomer(true)}><span>＋</span> Add customer</button></div>
    <div className="customer-toolbar"><label className="customer-search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, phone, email, or address" /></label><div className="customer-filters">{["All", "Current", "Former"].map((item) => <button className={filter === item ? "filter-button active" : "filter-button"} key={item} onClick={() => setFilter(item as "All" | "Current" | "Former")}>{item}<span>{item === "All" ? customers.length : customers.filter((customer) => customer.status === item).length}</span></button>)}</div></div>
    <div className="customer-directory-grid"><section className="panel directory-list"><div className="directory-summary"><strong>{filteredCustomers.length} customers</strong><span>Sorted by recent activity</span></div>{filteredCustomers.map((customer) => <button className="directory-row" key={customer.name} onClick={() => setSelectedCustomer(customer)}><span className={`avatar ${customer.color}`}>{customer.initials}</span><span className="directory-main"><strong>{customer.name}</strong><small>{customer.phone} · {customer.email}</small><small>⌖ {customer.address}</small></span><span className="directory-job-count"><strong>{customer.jobs.length}</strong><small>{customer.jobs.length === 1 ? "job" : "jobs"}</small></span><span className={`customer-status ${customer.status.toLowerCase()}`}>{customer.status}</span><span className="row-arrow">›</span></button>)}</section><aside className="customer-tip"><span className="insight-spark">✦</span><strong>Customer history travels with the relationship.</strong><p>Use a customer profile before booking a new job to see previous work, quotes, and follow-up opportunities.</p></aside></div>
    {selectedCustomer && <div className="modal-backdrop" onClick={() => setSelectedCustomer(null)}><section className="modal customer-profile" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => setSelectedCustomer(null)} aria-label="Close">×</button><div className="profile-heading"><span className={`avatar ${selectedCustomer.color}`}>{selectedCustomer.initials}</span><div><p className="eyebrow">{selectedCustomer.status} customer</p><h2>{selectedCustomer.name}</h2></div></div><div className="profile-contact"><span>☎ {selectedCustomer.phone}</span><span>✉ {selectedCustomer.email}</span><span>⌖ {selectedCustomer.address}</span></div><h3>Previous jobs</h3><div className="history-list">{selectedCustomer.jobs.map((job) => <div className="history-row" key={`${job.service}-${job.date}`}><span className="history-dot" /><span><strong>{job.service}</strong><small>{job.date} · {job.status}</small></span><b>{job.amount}</b></div>)}</div><h3>Card on file</h3><p className="card-security-note">Securely save a card for future service-plan payments. Card details go directly to Stripe.</p><CardOnFileForm customerId={selectedCustomer.id} customerName={selectedCustomer.name} onComplete={() => undefined} /></section></div>}{showCreateCustomer && <CustomerCreateForm onClose={() => setShowCreateCustomer(false)} onCreated={() => window.location.reload()} />}
  </>;
}

export default function Home() {
  const [activeNav, setActiveNav] = useState("Overview");
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [planJob, setPlanJob] = useState<Job | null>(null);
  const [showNewJob, setShowNewJob] = useState(false);
  const [showCreateCustomer, setShowCreateCustomer] = useState(false);
  const [workspaceState, setWorkspaceState] = useState<"loading" | "empty" | "ready" | "error">("loading");

  useEffect(() => {
    fetch("/api/crm/overview")
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load workspace");
        return response.json() as Promise<{ isEmpty: boolean }>;
      })
      .then((data) => setWorkspaceState(data.isEmpty ? "empty" : "ready"))
      .catch(() => setWorkspaceState("error"));
  }, []);

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand-mark"><Image src="/bidtorev-logo.jpg" alt="BidToRev Home Service CRM" width={220} height={116} priority /></div>
        <div className="workspace-switcher"><span className="workspace-dot">B</span><span><strong>Brightside Services</strong><small>Operations workspace</small></span><span className="chevron">⌄</span></div>
        <nav className="primary-nav" aria-label="Main navigation">
          {["Overview", "Calendar", "Customers", "Quotes", "Payments"].map((label) => <button className={activeNav === label ? "nav-item active" : "nav-item"} key={label} onClick={() => setActiveNav(label)}><span className="nav-icon">{label === "Payments" ? "$" : label === "Overview" ? "⌂" : label === "Calendar" ? "◫" : label === "Customers" ? "◌" : "⌁"}</span>{label}{label === "Quotes" && <span className="nav-count">4</span>}</button>)}
        </nav>
        <div className="sidebar-bottom"><button className="nav-item"><span className="nav-icon">⚙</span>Settings</button><div className="user-chip"><span className="avatar dark">AM</span><span><strong>Alex Morgan</strong><small>Administrator</small></span><span className="more">•••</span></div></div>
      </aside>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        {["Overview", "Calendar", "Customers", "Quotes", "Payments"].map((label) => <button className={activeNav === label ? "mobile-nav-item active" : "mobile-nav-item"} key={label} onClick={() => setActiveNav(label)}><span className="mobile-nav-icon">{label === "Payments" ? "$" : label === "Overview" ? "⌂" : label === "Calendar" ? "◫" : label === "Customers" ? "◌" : "⌁"}</span><span>{label}</span></button>)}
      </nav>

      <section className="content">
        <header className="topbar"><div className="mobile-brand"><Image src="/bidtorev-logo.jpg" alt="BidToRev Home Service CRM" width={150} height={78} priority /></div><div className="topbar-actions"><button className="icon-button" aria-label="Search">⌕</button><button className="notification" aria-label="Notifications">♢<i /></button><span className="avatar dark mobile-avatar">AM</span></div></header>
        <div className="page-content">
          {workspaceState === "loading" ? <div className="workspace-loading">Loading your company workspace...</div> : workspaceState === "error" ? <div className="workspace-loading">We could not load this company workspace yet. Check your database connection and sign in again.</div> : workspaceState === "empty" ? <EmptyWorkspace activeNav={activeNav} onNewJob={() => setShowNewJob(true)} onNewCustomer={() => setShowCreateCustomer(true)} /> : activeNav === "Customers" ? <CustomerDirectory /> : activeNav === "Calendar" ? <CalendarView onSelectJob={(job) => setSelectedJob(job)} /> : <>
          <div className="page-heading"><div><p className="eyebrow">Thursday, August 20, 2026</p><h1>Good morning, Alex <span>✦</span></h1><p className="subheading">Here&apos;s what&apos;s happening across your business today.</p></div><button className="primary-button" onClick={() => setShowNewJob(true)}><span>＋</span> New job</button></div>
          <div className="stats-grid"><article className="stat-card"><div className="stat-label">Today&apos;s revenue <span className="stat-icon green">↗</span></div><strong>$2,840</strong><p><b className="up">↑ 12.5%</b> <span>vs. last Thursday</span></p></article><article className="stat-card"><div className="stat-label">Jobs on the books <span className="stat-icon orange">▣</span></div><strong>18</strong><p><b className="up">↑ 3</b> <span>from yesterday</span></p></article><article className="stat-card"><div className="stat-label">Open quotes <span className="stat-icon purple">⌁</span></div><strong>4</strong><p><b className="neutral">$6,420</b> <span>potential revenue</span></p></article><article className="stat-card"><div className="stat-label">Service plans <span className="stat-icon blue">↻</span></div><strong>27</strong><p><b className="up">↑ 8.2%</b> <span>this month</span></p></article></div>
          <div className="dashboard-grid">
            <section className="panel"><div className="panel-heading"><div><h2>Today&apos;s schedule</h2><p>Thursday, August 20 <span className="live-dot" /> Live</p></div><button className="text-button" onClick={() => setActiveNav("Calendar")}>View calendar <span>→</span></button></div><div>{jobs.map((job) => <button className="job-row" key={job.id} onClick={() => setSelectedJob(job)}><span className="job-time">{job.time}</span><span className={`job-marker ${job.color}`} /><span className="job-info"><strong>{job.customer}</strong><span>{job.service}</span><small>{job.address}</small></span><span className={`status ${job.status.toLowerCase().replace(" ", "-")}`}>{job.status}</span><span className="job-tech avatar">{job.tech}</span><span className="row-arrow">›</span></button>)}</div><button className="schedule-footer" onClick={() => setActiveNav("Calendar")}>View all 18 jobs <span>→</span></button></section>
            <section className="panel"><div className="panel-heading"><div><h2>Recent customers</h2><p>Stay close to your customers</p></div><button className="circle-button" aria-label="Add customer">＋</button></div><div>{customers.slice(0, 4).map((customer) => <button className="customer-row" key={customer.name} onClick={() => setActiveNav("Customers")}><span className={`avatar ${customer.color}`}>{customer.initials}</span><span><strong>{customer.name}</strong><small>{customer.status} · {customer.jobs[0].service}</small></span><span className="row-arrow">›</span></button>)}</div><button className="schedule-footer" onClick={() => setActiveNav("Customers")}>View customer directory <span>→</span></button></section>
          </div>
          <section className="bottom-grid"><div className="insight-banner"><span className="insight-spark">✦</span><div><strong>One follow-up can fill next week.</strong><p>You have 6 completed jobs without a service plan offer.</p></div><button className="dark-button">Review opportunities <span>→</span></button></div><div className="activity-panel"><div className="panel-heading"><div><h2>Activity</h2><p>Recent updates from your team</p></div><button className="text-button">See all</button></div><div className="activity-item"><span className="activity-symbol mint">✓</span><span><strong>Payment received from The Hill House</strong><small>Annual solar maintenance · $420.00</small></span><time>12m</time></div><div className="activity-item"><span className="activity-symbol coral">↗</span><span><strong>New quote accepted by Maya Rodriguez</strong><small>Exterior window cleaning · $680.00</small></span><time>48m</time></div></div></section>
          </>}
        </div>
      </section>

      {selectedJob && <div className="modal-backdrop" onClick={() => setSelectedJob(null)}><section className="modal" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => setSelectedJob(null)} aria-label="Close">×</button><p className="eyebrow">{selectedJob.time} · {selectedJob.status}</p><h2>{selectedJob.customer}</h2><p className="modal-service">{selectedJob.service}</p><div className="modal-details"><span>⌖ {selectedJob.address}</span><span>◉ Technician {selectedJob.tech}</span></div><button className="primary-button full-width" onClick={() => { setPlanJob(selectedJob); setSelectedJob(null); }}>Complete job &amp; present plans <span>→</span></button></section></div>}
      {planJob && <ServicePlanOffer customerId={planJob.customerId} jobId={String(planJob.id)} customerName={planJob.customer} service={planJob.service} onClose={() => setPlanJob(null)} />}
      {showCreateCustomer && <CustomerCreateForm onClose={() => setShowCreateCustomer(false)} onCreated={() => window.location.reload()} />}
      {showNewJob && <JobCreateForm onClose={() => setShowNewJob(false)} onCreated={() => window.location.reload()} />}
    </main>
  );
}
