"use client";

import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { EventForm } from "@/components/events/event-form";
import { Icon } from "@/components/ui/icons";
import { AccessDenied } from "@/components/ui/state";
import { usePermissions } from "@/lib/auth-context";

export default function NewEventPage() {
  const { can } = usePermissions();

  if (!can("event:create")) {
    return (
      <div className="card">
        <AccessDenied
          description="Creating events requires the event:create permission. Ask a department administrator if you need it."
          action={
            <Link className="btn secondary s" href="/events">
              Back to events
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Create event"
        description="A new event starts as a draft. Submit it for approval when the details are final."
        actions={
          <Link className="btn secondary" href="/events">
            <Icon name="back" size={15} />
            Back to events
          </Link>
        }
      />
      <EventForm mode="create" />
    </>
  );
}
