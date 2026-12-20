"use client";

import Link from "next/link";
import { useState } from "react";
import { EventPicker } from "@/components/events/event-picker";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icons";
import { PermissionGate } from "@/components/ui/permission-gate";

const ANY = ["attendance:read_assigned"];

export default function AttendanceIndexPage() {
  return (
    <PermissionGate
      any={ANY}
      title="Attendance is not available to you"
      description="Reading an event's attendance roster needs attendance:read_assigned on that event."
    >
      <AttendanceIndexContent />
    </PermissionGate>
  );
}

function AttendanceIndexContent() {
  const [eventId, setEventId] = useState("");

  return (
    <>
      <PageHeader
        title="Attendance"
        description="Check-in and corrections are event-scoped. Pick an event to open its attendance list."
      />
      <Card>
        <EventPicker value={eventId} onChange={setEventId} label="Event" anyPermissions={ANY} />
        <div className="row mt16">
          <Link
            className={`btn primary ${eventId ? "" : "disabled"}`.trim()}
            href={eventId ? `/attendance/${eventId}` : "#"}
            aria-disabled={!eventId}
          >
            <Icon name="qr" size={15} />
            Open attendance
          </Link>
        </div>
      </Card>
    </>
  );
}
