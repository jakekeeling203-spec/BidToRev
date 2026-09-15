"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronUp, ChevronDown } from "lucide-react";

type ServiceOption = { id: string; name: string };

type ServicesMultiSelectProps = {
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  services: ServiceOption[];
  onServiceCreated: (service: ServiceOption) => void;
};

export default function ServicesMultiSelect({ selectedIds, onChange, services, onServiceCreated }: ServicesMultiSelectProps) {
  const [servicesOpen, setServicesOpen] = useState(false);
  const servicesRef = useRef<HTMLDivElement>(null);
  const [creatingNewService, setCreatingNewService] = useState(false);
  const [newService, setNewService] = useState({ name: "", description: "" });
  const [addingService, setAddingService] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!servicesOpen) return;
    function handleClickOutside(event: MouseEvent) {
      if (servicesRef.current && !servicesRef.current.contains(event.target as Node)) setServicesOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [servicesOpen]);

  const toggleService = (serviceId: string) => onChange(selectedIds.includes(serviceId) ? selectedIds.filter((id) => id !== serviceId) : [...selectedIds, serviceId]);

  async function addNewService() {
    if (!newService.name.trim()) {
      setMessage("New service name is required");
      return;
    }
    setAddingService(true);
    setMessage(null);
    try {
      const response = await fetch("/api/crm/services", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(newService) });
      const payload = await response.json() as { service?: ServiceOption; error?: string };
      if (!response.ok || !payload.service) throw new Error(payload.error ?? "Could not create service");
      const created = payload.service;
      onServiceCreated(created);
      onChange([...selectedIds, created.id]);
      setNewService({ name: "", description: "" });
      setCreatingNewService(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create service");
    } finally {
      setAddingService(false);
    }
  }

  return <div className="services-dropdown" ref={servicesRef}>
    <p className="input-label">Services *</p>
    <button type="button" className="services-dropdown-trigger" onClick={() => setServicesOpen((open) => !open)}>
      {selectedIds.length === 0 ? "Select services" : services.filter((service) => selectedIds.includes(service.id)).map((service) => service.name).join(", ")}
      <span>{servicesOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</span>
    </button>
    {servicesOpen && <div className="services-dropdown-panel">
      {services.length === 0 && !creatingNewService && <p className="modal-service" style={{ padding: "10px 13px" }}>No services yet.</p>}
      {services.map((service) => <label className="service-checkbox" key={service.id}><input type="checkbox" checked={selectedIds.includes(service.id)} onChange={() => toggleService(service.id)} />{service.name}</label>)}
      {creatingNewService ? <div className="new-service-row">
        <input value={newService.name} onChange={(event) => setNewService((current) => ({ ...current, name: event.target.value }))} placeholder="Service name" autoFocus />
        <input value={newService.description} onChange={(event) => setNewService((current) => ({ ...current, description: event.target.value }))} placeholder="Description (optional)" />
        <button type="button" className="text-button" disabled={addingService} onClick={addNewService}>{addingService ? "Adding..." : "Add service"}</button>
      </div> : <button type="button" className="add-service-trigger" onClick={() => setCreatingNewService(true)}>+ Add new service</button>}
    </div>}
    {message && <p className="form-error">{message}</p>}
  </div>;
}
