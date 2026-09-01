"use client";

import { useState } from "react";
import { CreateOrganization, OrganizationList, useUser } from "@clerk/nextjs";

function AdminNameGate({ onSaved }: { onSaved: () => void }) {
  const { user } = useUser();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      setError("Enter your first and last name.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await user?.update({ firstName: firstName.trim(), lastName: lastName.trim() });
      onSaved();
    } catch {
      setError("We couldn't save your name. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="create-form" onSubmit={handleSubmit}>
      <div className="form-two-column">
        <label className="input-label">First name *<input value={firstName} onChange={(event) => setFirstName(event.target.value)} placeholder="First name" required autoFocus /></label>
        <label className="input-label">Last name *<input value={lastName} onChange={(event) => setLastName(event.target.value)} placeholder="Last name" required /></label>
      </div>
      {error && <p className="form-error">{error}</p>}
      <button className="primary-button full-width" type="submit" disabled={saving}>{saving ? "Saving…" : "Continue"}</button>
    </form>
  );
}

export default function SelectOrganizationPage() {
  const { isLoaded, user } = useUser();
  const [nameConfirmed, setNameConfirmed] = useState(false);
  const needsAdminName = isLoaded && !!user && !user.firstName?.trim();

  return (
    <main className="auth-page">
      <section className="organization-setup">
        <div className="organization-setup-copy">
          <p className="eyebrow">Welcome to BidToRev</p>
          {!isLoaded ? null : needsAdminName && !nameConfirmed ? (
            <>
              <h1>Tell us who&apos;s running the show.</h1>
              <p>We&apos;ll use your name to identify you as the administrator of this workspace.</p>
            </>
          ) : (
            <>
              <h1>Set up your company workspace.</h1>
              <p>Create the company workspace where your customers, jobs, calendar, service plans, and payments will live.</p>
            </>
          )}
        </div>
        {!isLoaded ? null : needsAdminName && !nameConfirmed ? (
          <AdminNameGate onSaved={() => setNameConfirmed(true)} />
        ) : (
          <>
            <CreateOrganization path="/select-organization" routing="path" afterCreateOrganizationUrl="/" />
            <div className="organization-divider"><span>or choose an existing company</span></div>
            <OrganizationList hidePersonal afterSelectOrganizationUrl="/" />
          </>
        )}
      </section>
    </main>
  );
}
