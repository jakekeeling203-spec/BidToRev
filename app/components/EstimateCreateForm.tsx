"use client";

import { useEffect, useState } from "react";
import ServicesMultiSelect from "@/app/components/ServicesMultiSelect";
import { X, ArrowRight } from "lucide-react";

type CustomerOption = { id: string; name: string };
type ServiceOption = { id: string; name: string };
type EditableEstimate = { id: string; customerName: string; serviceIds: string[]; address: string; oneTimeQuoteAmount: string; quarterlyQuoteAmount: string; biAnnualQuoteAmount: string; annualQuoteAmount: string; notes: string };

type EstimateCreateFormProps = { onClose: () => void; onCreated: () => void; estimate?: EditableEstimate };

const NEW_CUSTOMER = "__new__";

export default function EstimateCreateForm({ onClose, onCreated, estimate }: EstimateCreateFormProps) {
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [services, setServices] = useState<ServiceOption[]>([]);
  const [form, setForm] = useState({
    customerId: "",
    serviceIds: estimate?.serviceIds ?? ([] as string[]),
    address: estimate?.address ?? "",
    oneTimeQuoteAmount: estimate?.oneTimeQuoteAmount ?? "",
    quarterlyQuoteAmount: estimate?.quarterlyQuoteAmount ?? "",
    biAnnualQuoteAmount: estimate?.biAnnualQuoteAmount ?? "",
    annualQuoteAmount: estimate?.annualQuoteAmount ?? "",
    notes: estimate?.notes ?? "",
  });
  const [newCustomer, setNewCustomer] = useState({ name: "", phone: "", email: "", addressLine1: "", city: "", state: "", postalCode: "" });
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const creatingNewCustomer = form.customerId === NEW_CUSTOMER;

  useEffect(() => {
    if (estimate) return;
    fetch("/api/crm/customers")
      .then((response) => response.json() as Promise<{ customers?: CustomerOption[]; error?: string }>)
      .then((data) => { if (data.customers) setCustomers(data.customers); else setMessage(data.error ?? "Could not load customers"); })
      .catch(() => setMessage("Could not load customers"));
  }, [estimate]);

  useEffect(() => {
    fetch("/api/crm/services")
      .then((response) => response.json() as Promise<{ services?: ServiceOption[]; error?: string }>)
      .then((data) => { if (data.services) setServices(data.services); else setMessage(data.error ?? "Could not load services"); })
      .catch(() => setMessage("Could not load services"));
  }, []);

  const updateNewCustomer = (field: keyof typeof newCustomer, value: string) => setNewCustomer((current) => ({ ...current, [field]: value }));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setMessage(null);
    if (form.serviceIds.length === 0) {
      setMessage("Select at least one service");
      return;
    }
    if (![form.oneTimeQuoteAmount, form.quarterlyQuoteAmount, form.biAnnualQuoteAmount, form.annualQuoteAmount].some((value) => value.trim() !== "")) {
      setMessage("Enter a price for at least one interval");
      return;
    }
    setBusy(true);
    try {
      if (estimate) {
        const response = await fetch(`/api/crm/estimates/${estimate.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
        const payload = await response.json() as { error?: string };
        if (!response.ok) throw new Error(payload.error ?? "Could not save estimate");
        onCreated();
        return;
      }

      let customerId = form.customerId;
      if (creatingNewCustomer) {
        if (!newCustomer.name.trim()) throw new Error("New customer name is required");
        const customerResponse = await fetch("/api/crm/customers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(newCustomer) });
        const customerPayload = await customerResponse.json() as { customer?: { id: string }; error?: string };
        if (!customerResponse.ok || !customerPayload.customer) throw new Error(customerPayload.error ?? "Could not create customer");
        customerId = customerPayload.customer.id;
      }

      const response = await fetch("/api/crm/estimates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, customerId }) });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not create estimate");
      onCreated();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : `Could not ${estimate ? "save" : "create"} estimate`);
    } finally {
      setBusy(false);
    }
  }

  return <div className="modal-backdrop" onClick={onClose}><form className="modal create-form" onClick={(event) => event.stopPropagation()} onSubmit={submit}><button type="button" className="modal-close" onClick={onClose} aria-label="Close"><X size={17} /></button><p className="eyebrow">Estimates</p><h2>{estimate ? "Edit estimate" : "Create an estimate"}</h2><p className="modal-service">Put together a proposal for a customer to approve before any work is scheduled.</p>{estimate ? <label className="input-label">Customer<input value={estimate.customerName} disabled /></label> : <label className="input-label">Customer *<select required value={form.customerId} onChange={(event) => setForm((current) => ({ ...current, customerId: event.target.value }))}><option value="">Choose a customer</option><option value={NEW_CUSTOMER}>+ Add new customer</option>{customers.map((customer) => <option value={customer.id} key={customer.id}>{customer.name}</option>)}</select></label>}{creatingNewCustomer && <><label className="input-label">New customer name *<input required value={newCustomer.name} onChange={(event) => updateNewCustomer("name", event.target.value)} placeholder="Customer or company name" /></label><div className="form-two-column"><label className="input-label">Phone<input value={newCustomer.phone} onChange={(event) => updateNewCustomer("phone", event.target.value)} placeholder="(512) 555-0100" /></label><label className="input-label">Email<input type="email" value={newCustomer.email} onChange={(event) => updateNewCustomer("email", event.target.value)} placeholder="name@example.com" /></label></div><label className="input-label">Address<input value={newCustomer.addressLine1} onChange={(event) => updateNewCustomer("addressLine1", event.target.value)} placeholder="Street address" /></label><div className="form-three-column"><label className="input-label">City<input value={newCustomer.city} onChange={(event) => updateNewCustomer("city", event.target.value)} placeholder="Austin" /></label><label className="input-label">State<input value={newCustomer.state} onChange={(event) => updateNewCustomer("state", event.target.value)} placeholder="TX" /></label><label className="input-label">ZIP<input value={newCustomer.postalCode} onChange={(event) => updateNewCustomer("postalCode", event.target.value)} placeholder="78701" /></label></div></>}<ServicesMultiSelect selectedIds={form.serviceIds} onChange={(serviceIds) => setForm((current) => ({ ...current, serviceIds }))} services={services} onServiceCreated={(service) => setServices((current) => [...current, service].sort((a, b) => a.name.localeCompare(b.name)))} /><label className="input-label">Job address *<input required value={form.address} onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))} placeholder="Street address where the work will happen" /></label><p className="input-label">Quote</p><p className="modal-service">Enter a price for whichever intervals you're proposing. Leave the rest blank.</p><div className="form-two-column"><label className="input-label">One time<input type="number" min="0" step="0.01" value={form.oneTimeQuoteAmount} onChange={(event) => setForm((current) => ({ ...current, oneTimeQuoteAmount: event.target.value }))} placeholder="0.00" /></label><label className="input-label">Quarterly<input type="number" min="0" step="0.01" value={form.quarterlyQuoteAmount} onChange={(event) => setForm((current) => ({ ...current, quarterlyQuoteAmount: event.target.value }))} placeholder="0.00" /></label><label className="input-label">Biannual<input type="number" min="0" step="0.01" value={form.biAnnualQuoteAmount} onChange={(event) => setForm((current) => ({ ...current, biAnnualQuoteAmount: event.target.value }))} placeholder="0.00" /></label><label className="input-label">Annual<input type="number" min="0" step="0.01" value={form.annualQuoteAmount} onChange={(event) => setForm((current) => ({ ...current, annualQuoteAmount: event.target.value }))} placeholder="0.00" /></label></div><label className="input-label">Notes<textarea value={form.notes} onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))} placeholder="Scope details, exclusions, or internal notes" rows={3} /></label>{message && <p className="form-error">{message}</p>}<button className="primary-button full-width" disabled={busy}>{busy ? "Saving..." : estimate ? "Save changes" : "Save estimate"}<span><ArrowRight size={15} /></span></button></form></div>;
}
