"use client";

import Link from "next/link";
import { useState } from "react";
import { EventPicker } from "@/components/events/event-picker";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icons";
import { PermissionGate } from "@/components/ui/permission-gate";

const ANY = ["certificate:issue", "certificate:revoke"];

export default function CertificatesIndexPage() {
  return (
    <PermissionGate
      any={ANY}
      title="Certificates are not available to you"
      description="Certificate management needs certificate:issue or certificate:revoke on an event."
    >
      <CertificatesIndexContent />
    </PermissionGate>
  );
}

function CertificatesIndexContent() {
  const [eventId, setEventId] = useState("");

  return (
    <>
      <PageHeader
        title="Certificates"
        description="Configure and issue certificates per event. Public verification is unauthenticated."
      />
      <Card>
        <EventPicker value={eventId} onChange={setEventId} label="Event" anyPermissions={ANY} />
        <div className="row mt16 g8 wrap">
          <Link
            className={`btn primary ${eventId ? "" : "disabled"}`.trim()}
            href={eventId ? `/events/${eventId}/certificates` : "#"}
            aria-disabled={!eventId}
          >
            <Icon name="certificate" size={15} />
            Open certificates
          </Link>
        </div>
      </Card>
    </>
  );
}
