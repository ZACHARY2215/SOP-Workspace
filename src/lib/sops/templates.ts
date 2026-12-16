export interface SopStarterTemplate {
  id: string;
  name: string;
  summary: string;
  defaultTitle: string;
  steps: {
    title: string;
    description: string;
  }[];
}

export const SOP_STARTER_TEMPLATES: SopStarterTemplate[] = [
  {
    id: "employee-onboarding",
    name: "New Hire Onboarding",
    summary: "Account provisioning, tool access, and Day 1 checklist.",
    defaultTitle: "New Team Member Day-1 Onboarding",
    steps: [
      {
        title: "Provision workspace accounts & MFA",
        description:
          "<p>Confirm company email, password manager invite, and two-factor authentication before the start date.</p><ul><li>Verify role permissions inside SOP Workspace</li><li>Add to required team chat channels</li></ul>",
      },
      {
        title: "Review core safety & security policies",
        description:
          "<p>Have the new hire read and acknowledge the mandatory onboarding SOPs inside the workspace.</p>",
      },
      {
        title: "Schedule 30-minute role handoff & buddy check-in",
        description:
          "<p>Assign a mentor for the first two weeks and confirm all recurring meetings appear on their calendar.</p>",
      },
    ],
  },
  {
    id: "incident-response",
    name: "Incident Response",
    summary: "Triage, mitigate, communicate, and post-mortem.",
    defaultTitle: "Production Incident Triage & Recovery",
    steps: [
      {
        title: "Confirm scope & declare severity",
        description:
          "<p>Verify customer impact, error rates, and affected services. Notify <strong>#announcements</strong> immediately if user-facing downtime exceeds 5 minutes.</p>",
      },
      {
        title: "Mitigate & roll back to last known good build",
        description:
          "<p>Prioritize restoring service stability before root-cause debugging. Document any temporary flags toggled.</p>",
      },
      {
        title: "Publish post-incident summary & follow-up actions",
        description:
          "<p>Record timeline, root cause, and owner-assigned prevention tasks within 24 hours of resolution.</p>",
      },
    ],
  },
  {
    id: "client-handoff",
    name: "Client Handoff",
    summary: "Deliverables QA, billing verification, and kickoff.",
    defaultTitle: "Client Project Delivery & Handoff Checklist",
    steps: [
      {
        title: "Audit deliverables against scope",
        description:
          "<p>Check every milestone item against the signed agreement and verify staging links are live and accessible.</p>",
      },
      {
        title: "Transfer credentials & documentation",
        description:
          "<p>Share admin credentials securely and attach walkthrough links for key workflows.</p>",
      },
      {
        title: "Send kickoff recap & support SLA",
        description:
          "<p>Email the client summary, support contact channel, and schedule the 2-week check-in.</p>",
      },
    ],
  },
];
