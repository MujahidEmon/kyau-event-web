"use client";

import Link from "next/link";
import { useState } from "react";
import { EventPicker } from "@/components/events/event-picker";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icons";

export default function PaymentsIndexPage() {
  const [eventId, setEventId] = useState("");

  return (
    <>
      <PageHeader
        title="Payments"
        description="Payment review is event-scoped. Pick an event to configure fees and review submissions."
      />
      <Card>
        <EventPicker value={eventId} onChange={setEventId} label="Event" />
        <div className="row mt16">
          <Link
            className={`btn primary ${eventId ? "" : "disabled"}`.trim()}
            href={eventId ? `/events/${eventId}/payments` : "#"}
            aria-disabled={!eventId}
          >
            <Icon name="wallet" size={15} />
            Open payment queue
          </Link>
        </div>
      </Card>
    </>
  );
}
