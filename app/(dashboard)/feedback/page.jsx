"use client";

import Link from "next/link";
import { useState } from "react";
import { EventPicker } from "@/components/events/event-picker";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icons";
import { PermissionGate } from "@/components/ui/permission-gate";

const ANY = ["feedback:read_summary", "event:update"];

export default function FeedbackIndexPage() {
  return (
    <PermissionGate
      any={ANY}
      title="Feedback is not available to you"
      description="Feedback tools need feedback:read_summary or event:update on an event."
    >
      <FeedbackIndexContent />
    </PermissionGate>
  );
}

function FeedbackIndexContent() {
  const [eventId, setEventId] = useState("");

  return (
    <>
      <PageHeader
        title="Feedback"
        description="Pick an event to build its form or read the aggregate summary."
      />
      <Card>
        <EventPicker value={eventId} onChange={setEventId} label="Event" anyPermissions={ANY} />
        <div className="row mt16">
          <Link
            className={`btn primary ${eventId ? "" : "disabled"}`.trim()}
            href={eventId ? `/events/${eventId}/feedback` : "#"}
            aria-disabled={!eventId}
          >
            <Icon name="feedback" size={15} />
            Open feedback
          </Link>
        </div>
      </Card>
    </>
  );
}
