"use client";

import Link from "next/link";
import { useState } from "react";
import { EventPicker } from "@/components/events/event-picker";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icons";

export default function CertificatesIndexPage() {
  const [eventId, setEventId] = useState("");

  return (
    <>
      <PageHeader
        title="Certificates"
        description="Configure and issue certificates per event. Public verification is unauthenticated."
      />
      <Card>
        <EventPicker value={eventId} onChange={setEventId} label="Event" />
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
