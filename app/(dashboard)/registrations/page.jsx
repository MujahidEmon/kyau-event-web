"use client";

import Link from "next/link";
import { useState } from "react";
import { EventPicker } from "@/components/events/event-picker";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icons";
import { PermissionGate } from "@/components/ui/permission-gate";

export default function RegistrationsIndexPage() {
  return (
    <PermissionGate
      any={["registration:read_dept", "registration:read_assigned"]}
      title="Registrations are not available to you"
      description="Registration review is handled per event by event staff. Participants register through the KYAU Events mobile app."
    >
      <RegistrationsIndexContent />
    </PermissionGate>
  );
}

function RegistrationsIndexContent() {
  const [eventId, setEventId] = useState("");

  return (
    <>
      <PageHeader
        title="Registrations"
        description="Registration review is event-scoped. Pick an event to approve, reject or export its registrations."
      />
      <Card>
        <EventPicker
          value={eventId}
          onChange={setEventId}
          label="Event"
          anyPermissions={["registration:read_dept", "registration:read_assigned"]}
        />
        <div className="row mt16">
          <Link
            className={`btn primary ${eventId ? "" : "disabled"}`.trim()}
            href={eventId ? `/events/${eventId}/registrations` : "#"}
            aria-disabled={!eventId}
          >
            <Icon name="registrations" size={15} />
            Open registrations
          </Link>
        </div>
      </Card>
    </>
  );
}
