"use client";

import { listManagedEvents } from "@/lib/api/events";
import { usePermissions } from "@/lib/auth-context";
import { queryKeys } from "@/lib/query-keys";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { ErrorState } from "@/components/ui/state";
import { Select } from "@/components/ui/select";

export function useManagedEvents() {
  return useAuthedQuery({
    queryKey: queryKeys.events("manage", { limit: 100, sort: "-createdAt" }),
    queryFn: () => listManagedEvents({ limit: 100, sort: "-createdAt" }),
    staleTime: 60_000,
  });
}

export function EventPicker({ value, onChange, label = "Event", hint, anyPermissions }) {
  const { data, isPending, error, refetch } = useManagedEvents();
  const { canAnyForEvent } = usePermissions();
  const allEvents = data?.items ?? [];
  const events =
    Array.isArray(anyPermissions) && anyPermissions.length
      ? allEvents.filter((event) =>
          canAnyForEvent(anyPermissions, event.id, event.departmentId),
        )
      : allEvents;

  if (isPending) {
    return <div className="skel" style={{ height: 38, width: 320 }} />;
  }
  if (error) {
    return (
      <div className="card">
        <ErrorState
          error={error}
          title="Could not load events in your scope"
          onRetry={() => refetch()}
        />
      </div>
    );
  }
  if (!events.length) {
    return <div className="banner info">No events in your scope yet.</div>;
  }

  return (
    <div className="fld" style={{ maxWidth: 420 }}>
      <label htmlFor="event-picker">{label}</label>
      <Select
        id="event-picker"
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Select an event…</option>
        {events.map((event) => (
          <option key={event.id} value={event.id}>
            {event.title} · {event.status}
          </option>
        ))}
      </Select>
      {hint ? <div className="help">{hint}</div> : null}
    </div>
  );
}
