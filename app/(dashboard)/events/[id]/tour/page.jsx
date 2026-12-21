"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useState } from "react";
import { EventTabs } from "@/components/events/event-tabs";
import { PageHeader } from "@/components/layout/page-header";
import { Button, IconButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Switch, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { PermissionGate } from "@/components/ui/permission-gate";
import { SkeletonText } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import {
  addItineraryItem,
  addTourGroup,
  deleteItineraryItem,
  deleteTourGroup,
  getTour,
  putTour,
} from "@/lib/api/tours";
import { getEvent } from "@/lib/api/events";
import { useAuth, usePermissions } from "@/lib/auth-context";
import { describeError, isNotFound, toApiError } from "@/lib/errors";
import { formatDateTime, fromDateTimeInput } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

const EMPTY_DETAILS = {
  destination: "",
  consentRequired: false,
  supervisorName: "",
  supervisorContact: "",
};

const EMPTY_STOP = { activity: "", location: "", startAt: "", orderIndex: 0 };
const EMPTY_GROUP = { name: "", capacity: "", vehicleInfo: "" };

export default function EventTourPage() {
  return (
    <PermissionGate
      any={["event:read_dept", "event:read_assigned", "event:update", "event:create"]}
      title="Tour planning is not available to you"
      description="Department-tour planning is limited to the event's department and assigned staff."
    >
      <EventTourContent />
    </PermissionGate>
  );
}

function EventTourContent() {
  const params = useParams();
  const eventId = params?.id;
  const { me } = useAuth();
  const { canForEvent } = usePermissions();
  const toast = useToast();
  const queryClient = useQueryClient();

  const eventQuery = useAuthedQuery({
    queryKey: queryKeys.event(eventId),
    queryFn: () => getEvent(eventId),
    enabled: Boolean(eventId),
  });
  const departmentId = eventQuery.data?.departmentId ?? me?.department?.id;
  const canEdit = canForEvent("event:update", eventId, departmentId);

  const [stopOpen, setStopOpen] = useState(false);
  const [stop, setStop] = useState(EMPTY_STOP);
  const [groupOpen, setGroupOpen] = useState(false);
  const [group, setGroup] = useState(EMPTY_GROUP);
  const [formError, setFormError] = useState(null);

  const tour = useAuthedQuery({
    queryKey: queryKeys.tour(eventId),
    queryFn: () => getTour(eventId),
    enabled: Boolean(eventId),
    retry: false,
  });

  const notATour = tour.error && toApiError(tour.error).code === "not_a_tour_event";
  const missing = tour.error && isNotFound(tour.error);
  const data = tour.data ?? null;

  const itinerary = Array.isArray(data?.itinerary) ? data.itinerary : [];
  const groups = Array.isArray(data?.groups) ? data.groups : [];

  const invalidate = () => queryClient.invalidateQueries({ queryKey: queryKeys.tour(eventId) });

  const addStop = useMutation({
    mutationFn: () =>
      addItineraryItem(eventId, {
        activity: stop.activity.trim(),
        ...(stop.location.trim() ? { location: stop.location.trim() } : {}),
        ...(stop.startAt ? { startAt: fromDateTimeInput(stop.startAt) } : {}),
        orderIndex: Number(stop.orderIndex) || 0,
      }),
    onSuccess: () => {
      invalidate();
      setStopOpen(false);
      setStop(EMPTY_STOP);
      setFormError(null);
      toast.ok("Itinerary stop added");
    },
    onError: (error) => setFormError(describeError(error)),
  });

  const addGroup = useMutation({
    mutationFn: () =>
      addTourGroup(eventId, {
        name: group.name.trim(),
        ...(group.capacity ? { capacity: Number(group.capacity) } : {}),
        ...(group.vehicleInfo.trim() ? { vehicleInfo: group.vehicleInfo.trim() } : {}),
      }),
    onSuccess: () => {
      invalidate();
      setGroupOpen(false);
      setGroup(EMPTY_GROUP);
      setFormError(null);
      toast.ok("Group added");
    },
    onError: (error) => setFormError(describeError(error)),
  });

  const removeStop = useMutation({
    mutationFn: (id) => deleteItineraryItem(eventId, id),
    onSuccess: () => {
      invalidate();
      toast.ok("Stop removed");
    },
    onError: (error) => toast.error("Could not remove stop", describeError(error)),
  });

  const removeGroup = useMutation({
    mutationFn: (id) => deleteTourGroup(eventId, id),
    onSuccess: () => {
      invalidate();
      toast.ok("Group removed");
    },
    onError: (error) => toast.error("Could not remove group", describeError(error)),
  });

  return (
    <>
      <PageHeader
        title="Tour"
        description="Destination, supervisor, itinerary and travel groups for a department tour."
      />
      <EventTabs eventId={eventId} />

      {tour.isPending ? (
        <Card>
          <SkeletonText lines={5} />
        </Card>
      ) : notATour ? (
        <Card>
          <EmptyState
            icon="pin"
            title="This event is not a department tour"
            description="Tours are only available for events in the department-tour category."
          />
        </Card>
      ) : tour.error && !missing ? (
        <Card>
          <ErrorState error={tour.error} onRetry={() => tour.refetch()} />
        </Card>
      ) : (
        <div className="col g14">
          <TourDetailsForm
            key={data?.id ?? "new-tour"}
            tour={data}
            eventId={eventId}
            canEdit={canEdit}
            creating={Boolean(missing)}
            onSaved={invalidate}
          />

          <Card>
            <CardHeader
              title="Itinerary"
              description="Ordered stops. Lower order numbers appear first."
              action={
                canEdit ? (
                  <Button variant="secondary" size="s" onClick={() => setStopOpen(true)}>
                    <Icon name="plus" size={14} />
                    Add stop
                  </Button>
                ) : null
              }
            />
            {itinerary.length === 0 ? (
              <EmptyState
                icon="calendar"
                title="No stops yet"
                description="Add the first stop so participants know the plan."
              />
            ) : (
              <div className="col g1">
                {[...itinerary]
                  .sort((left, right) => (left.orderIndex ?? 0) - (right.orderIndex ?? 0))
                  .map((item) => (
                    <div className="landing-event" key={item.id}>
                      <div className="grow" style={{ minWidth: 0 }}>
                        <div className="t-sm strong">{item.activity}</div>
                        <div className="sub">
                          {[item.location, item.startAt ? formatDateTime(item.startAt) : null]
                            .filter(Boolean)
                            .join(" · ") || "No time set"}
                        </div>
                      </div>
                      {canEdit ? (
                        <IconButton
                          label={`Remove ${item.activity}`}
                          small
                          onClick={() => removeStop.mutate(item.id)}
                        >
                          <Icon name="trash" size={13} />
                        </IconButton>
                      ) : null}
                    </div>
                  ))}
              </div>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Travel groups"
              description="Group participants onto buses. Membership is managed in the mobile app."
              action={
                canEdit ? (
                  <Button variant="secondary" size="s" onClick={() => setGroupOpen(true)}>
                    <Icon name="plus" size={14} />
                    Add group
                  </Button>
                ) : null
              }
            />
            {groups.length === 0 ? (
              <EmptyState
                icon="users"
                title="No groups yet"
                description="Create a group for each bus or cohort."
              />
            ) : (
              <div className="col g1">
                {groups.map((item) => (
                  <div className="landing-event" key={item.id}>
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="t-sm strong">{item.name}</div>
                      <div className="sub">
                        {[
                          item.capacity ? `${item.capacity} seats` : null,
                          item.vehicleInfo,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "No capacity set"}
                      </div>
                    </div>
                    {canEdit ? (
                      <IconButton
                        label={`Remove ${item.name}`}
                        small
                        onClick={() => removeGroup.mutate(item.id)}
                      >
                        <Icon name="trash" size={13} />
                      </IconButton>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      <Dialog
        open={stopOpen}
        onClose={() => setStopOpen(false)}
        title="Add itinerary stop"
        footer={
          <>
            <Button variant="secondary" onClick={() => setStopOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!stop.activity.trim()) return setFormError("Describe the activity.");
                addStop.mutate();
              }}
              loading={addStop.isPending}
            >
              Add stop
            </Button>
          </>
        }
      >
        {formError ? (
          <div className="banner bad" role="alert">
            {formError}
          </div>
        ) : null}
        <Field label="Activity" htmlFor="stop-activity">
          <Input
            id="stop-activity"
            value={stop.activity}
            onChange={(event) => setStop((current) => ({ ...current, activity: event.target.value }))}
          />
        </Field>
        <div className="grid g-2">
          <Field label="Location" htmlFor="stop-location">
            <Input
              id="stop-location"
              value={stop.location}
              onChange={(event) =>
                setStop((current) => ({ ...current, location: event.target.value }))
              }
            />
          </Field>
          <Field label="Starts" htmlFor="stop-start">
            <Input
              id="stop-start"
              type="datetime-local"
              value={stop.startAt}
              onChange={(event) => setStop((current) => ({ ...current, startAt: event.target.value }))}
            />
          </Field>
        </div>
        <Field label="Order" htmlFor="stop-order" hint="Lower numbers appear first.">
          <Input
            id="stop-order"
            type="number"
            min="0"
            value={stop.orderIndex}
            onChange={(event) =>
              setStop((current) => ({ ...current, orderIndex: event.target.value }))
            }
          />
        </Field>
      </Dialog>

      <Dialog
        open={groupOpen}
        onClose={() => setGroupOpen(false)}
        title="Add travel group"
        footer={
          <>
            <Button variant="secondary" onClick={() => setGroupOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!group.name.trim()) return setFormError("Name the group.");
                addGroup.mutate();
              }}
              loading={addGroup.isPending}
            >
              Add group
            </Button>
          </>
        }
      >
        {formError ? (
          <div className="banner bad" role="alert">
            {formError}
          </div>
        ) : null}
        <Field label="Name" htmlFor="group-name">
          <Input
            id="group-name"
            value={group.name}
            onChange={(event) => setGroup((current) => ({ ...current, name: event.target.value }))}
            placeholder="Bus A"
          />
        </Field>
        <div className="grid g-2">
          <Field label="Capacity" htmlFor="group-capacity">
            <Input
              id="group-capacity"
              type="number"
              min="1"
              value={group.capacity}
              onChange={(event) =>
                setGroup((current) => ({ ...current, capacity: event.target.value }))
              }
            />
          </Field>
          <Field label="Vehicle" htmlFor="group-vehicle">
            <Input
              id="group-vehicle"
              value={group.vehicleInfo}
              onChange={(event) =>
                setGroup((current) => ({ ...current, vehicleInfo: event.target.value }))
              }
              placeholder="Bus · KA-1234"
            />
          </Field>
        </div>
      </Dialog>
    </>
  );
}

function TourDetailsForm({ tour, eventId, canEdit, creating, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({
    destination: tour?.destination ?? "",
    consentRequired: Boolean(tour?.consentRequired),
    supervisorName: tour?.supervisor?.name ?? tour?.supervisorName ?? "",
    supervisorContact: tour?.supervisor?.contact ?? tour?.supervisorContact ?? "",
  });
  const [error, setError] = useState(null);

  const save = useMutation({
    mutationFn: () =>
      putTour(eventId, {
        destination: form.destination.trim(),
        consentRequired: Boolean(form.consentRequired),
        ...(form.supervisorName.trim() ? { supervisorName: form.supervisorName.trim() } : {}),
        ...(form.supervisorContact.trim()
          ? { supervisorContact: form.supervisorContact.trim() }
          : {}),
      }),
    onSuccess: () => {
      setError(null);
      onSaved();
      toast.ok("Tour details saved");
    },
    onError: (mutationError) => setError(describeError(mutationError)),
  });

  return (
    <Card>
      <CardHeader
        title="Tour details"
        description="One tour per event. Consent is collected from participants when required."
      />
      {error ? (
        <div className="banner bad" role="alert" style={{ marginBottom: 12 }}>
          {error}
        </div>
      ) : null}
      <div className="col g12">
        <Field label="Destination" htmlFor="tour-destination">
          <Input
            id="tour-destination"
            value={form.destination}
            disabled={!canEdit}
            onChange={(event) =>
              setForm((current) => ({ ...current, destination: event.target.value }))
            }
            placeholder="Cox's Bazar"
          />
        </Field>
        <div className="grid g-2">
          <Field label="Supervisor" htmlFor="tour-supervisor">
            <Input
              id="tour-supervisor"
              value={form.supervisorName}
              disabled={!canEdit}
              onChange={(event) =>
                setForm((current) => ({ ...current, supervisorName: event.target.value }))
              }
            />
          </Field>
          <Field label="Supervisor contact" htmlFor="tour-contact">
            <Input
              id="tour-contact"
              value={form.supervisorContact}
              disabled={!canEdit}
              onChange={(event) =>
                setForm((current) => ({ ...current, supervisorContact: event.target.value }))
              }
            />
          </Field>
        </div>
        <Switch
          id="tour-consent"
          label="Require participant consent"
          description="Participants must accept the tour terms before joining."
          checked={form.consentRequired}
          disabled={!canEdit}
          onChange={(event) =>
            setForm((current) => ({ ...current, consentRequired: event.target.checked }))
          }
        />
        <div className="row g8">
          <Button
            onClick={() => save.mutate()}
            loading={save.isPending}
            disabled={!canEdit || !form.destination.trim()}
          >
            {creating ? "Create tour" : "Save details"}
          </Button>
        </div>
      </div>
    </Card>
  );
}
