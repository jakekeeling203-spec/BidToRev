"use client";

import { CreateOrganization, OrganizationList } from "@clerk/nextjs";

export default function SelectOrganizationPage() {
  return (
    <main className="auth-page">
      <section className="organization-setup">
        <div className="organization-setup-copy">
          <p className="eyebrow">Welcome to BidToRev</p>
          <h1>Set up your company workspace.</h1>
          <p>Create the company workspace where your customers, jobs, calendar, service plans, and payments will live.</p>
        </div>
        <CreateOrganization path="/select-organization" routing="path" afterCreateOrganizationUrl="/" />
        <div className="organization-divider"><span>or choose an existing company</span></div>
        <OrganizationList hidePersonal afterSelectOrganizationUrl="/" />
      </section>
    </main>
  );
}
