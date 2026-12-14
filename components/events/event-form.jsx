"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { listCategories } from "@/lib/api/categories";
import { listDepartments } from "@/lib/api/departments";
import { createEvent, updateEvent } from "@/lib/api/events";
import { uploadMedia } from "@/lib/api/media";
import { listVenues } from "@/lib/api/venues";
import { useAuth } from "@/lib/auth-context";
import { describeError, fieldErrors } from "@/lib/errors";
import { fromDateTimeInput, toDateTimeInput } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

const schema = z
  .object({
    title: z.string().trim().min(3, "At least 3 characters.").max(200),
    description: z.string().trim().min(1, "Describe the event.").max(20000),
    categoryId: z.string().min(1, "Choose a category."),
    departmentId: z.string().min(1, "Choose a department."),
    visibility: z.enum(["PUBLIC", "PRIVATE"]),
    audience: z.enum(["UNIVERSITY", "DEPARTMENT", "DEPARTMENT_AND_GUESTS"]),
    venue: z.string().trim().max(200).optional(),
    venueId: z.string().optional(),
    timezone: z.string().trim().min(1).max(64),
    startAt: z.string().min(1, "Start is required."),
    endAt: z.string().min(1, "End is required."),
    registrationOpenAt: z.string().min(1, "Registration opening is required."),
    registrationCloseAt: z.string().min(1, "Registration closing is required."),
    capacity: z.coerce.number().int().min(0, "Capacity cannot be negative.").max(1_000_000),
    requiresApproval: z.boolean(),
    allowWaitlist: z.boolean(),
    contactEmail: z.union([z.literal(""), z.string().email("Invalid email.")]).optional(),
    contactPhone: z.string().trim().max(20).optional(),
  })
  .superRefine((value, ctx) => {
    const start = Date.parse(value.startAt);
    const end = Date.parse(value.endAt);
    const open = Date.parse(value.registrationOpenAt);
    const close = Date.parse(value.registrationCloseAt);

    if (end <= start) {
      ctx.addIssue({ code: "custom", path: ["endAt"], message: "End must be after start." });
    }
    if (close > start) {
      ctx.addIssue({
        code: "custom",
        path: ["registrationCloseAt"],
        message: "Registration must close on or before the start.",
      });
    }
    if (open >= close) {
      ctx.addIssue({
        code: "custom",
        path: ["registrationCloseAt"],
        message: "Registration must close after it opens.",
      });
    }
  });

function defaultsFor(event, me) {
  const start = new Date(Date.now() + 24 * 60 * 60 * 1000);
  start.setMinutes(0, 0, 0);
  const end = new Date(start.getTime() + 4 * 60 * 60 * 1000);
  const open = new Date();
  const close = new Date(start.getTime() - 24 * 60 * 60 * 1000);

  return {
    title: event?.title ?? "",
    description: event?.description ?? "",
    categoryId: event?.categoryId ?? event?.category?.id ?? "",
    departmentId:
      event?.departmentId ?? event?.department?.id ?? me?.department?.id ?? "",
    visibility: event?.visibility ?? "PRIVATE",
    audience: event?.audience ?? "UNIVERSITY",
    venue: event?.venue ?? "",
    venueId: event?.venueId ?? "",
    timezone: event?.timezone ?? "Asia/Dhaka",
    startAt: toDateTimeInput(event?.startAt) || toDateTimeInput(start),
    endAt: toDateTimeInput(event?.endAt) || toDateTimeInput(end),
    registrationOpenAt: toDateTimeInput(event?.registrationOpenAt) || toDateTimeInput(open),
    registrationCloseAt: toDateTimeInput(event?.registrationCloseAt) || toDateTimeInput(close),
    capacity: event?.capacity ?? 100,
    requiresApproval: event?.requiresApproval ?? true,
    allowWaitlist: event?.allowWaitlist ?? false,
    contactEmail: event?.contactEmail ?? "",
    contactPhone: event?.contactPhone ?? "",
  };
}

export function EventForm({ mode = "create", event = null }) {
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { me } = useAuth();
  const [formError, setFormError] = useState(null);
  const [coverMediaId, setCoverMediaId] = useState(event?.coverMediaId ?? "");
  const [uploading, setUploading] = useState(false);

  const locked = mode === "edit" && Number(event?.registeredCount ?? 0) > 0;

  const categories = useAuthedQuery({
    queryKey: queryKeys.categories({ limit: 100 }),
    queryFn: () => listCategories({ limit: 100 }),
    staleTime: 300_000,
  });
  const departments = useAuthedQuery({
    queryKey: queryKeys.departments({ limit: 100 }),
    queryFn: () => listDepartments({ limit: 100 }),
    staleTime: 300_000,
  });
  const venues = useAuthedQuery({
    queryKey: queryKeys.venues({ limit: 100 }),
    queryFn: () => listVenues({ limit: 100 }),
    staleTime: 300_000,
  });

  const {
    register,
    handleSubmit,
    control,
    setError,
    getValues,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: defaultsFor(event, me),
  });

  // On a cold load the form can mount before `/auth/me` resolves, which leaves
  // the department empty (and the select locked to that same department).
  useEffect(() => {
    if (mode !== "create" || !me?.department?.id) return;
    if (!getValues("departmentId")) {
      setValue("departmentId", me.department.id, { shouldDirty: false });
    }
  }, [mode, me?.department?.id, getValues, setValue]);

  // `GET /departments` is denied to department-scoped actors (the route expects
  // a global grant), but `/auth/me` already carries their department. An HOD or
  // organizer can therefore still create an event for their own department.
  const listedDepartments = departments.data?.items ?? [];
  const myDepartment = me?.department ?? null;
  const departmentOptions = listedDepartments.length
    ? listedDepartments
    : myDepartment
      ? [{ id: myDepartment.id, name: myDepartment.name, code: myDepartment.code }]
      : [];
  const departmentLocked = listedDepartments.length === 0 && Boolean(myDepartment);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    const body = {
      title: values.title.trim(),
      description: values.description.trim(),
      categoryId: values.categoryId,
      departmentId: values.departmentId,
      visibility: values.visibility,
      audience: values.audience,
      timezone: values.timezone.trim(),
      startAt: fromDateTimeInput(values.startAt),
      endAt: fromDateTimeInput(values.endAt),
      registrationOpenAt: fromDateTimeInput(values.registrationOpenAt),
      registrationCloseAt: fromDateTimeInput(values.registrationCloseAt),
      capacity: Number(values.capacity),
      requiresApproval: Boolean(values.requiresApproval),
      allowWaitlist: Boolean(values.allowWaitlist),
    };
    if (values.venue?.trim()) body.venue = values.venue.trim();
    if (values.venueId) body.venueId = values.venueId;
    if (coverMediaId) body.coverMediaId = coverMediaId;
    if (values.contactEmail?.trim()) body.contactEmail = values.contactEmail.trim();
    if (values.contactPhone?.trim()) body.contactPhone = values.contactPhone.trim();

    try {
      const saved =
        mode === "edit" ? await updateEvent(event.id, body) : await createEvent(body);
      queryClient.invalidateQueries({ queryKey: ["events"] });
      queryClient.invalidateQueries({ queryKey: ["event", saved.id] });
      toast.ok(mode === "edit" ? "Event updated" : "Draft created");
      router.push(`/events/${saved.id}`);
    } catch (submitError) {
      const mapped = fieldErrors(submitError);
      Object.entries(mapped).forEach(([field, message]) => {
        if (field in defaultsFor(event, me)) setError(field, { type: "server", message });
      });
      if (!Object.keys(mapped).length) setFormError(describeError(submitError));
    }
  });

  const uploadCover = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const media = await uploadMedia(file, "EVENT_COVER");
      setCoverMediaId(media.id);
      toast.ok("Cover uploaded", media.url ? "" : "Stored privately; preview is unavailable here.");
    } catch (uploadError) {
      toast.error("Upload failed", describeError(uploadError));
    } finally {
      setUploading(false);
    }
  };

  return (
    <form onSubmit={onSubmit} noValidate>
      {formError ? (
        <div className="banner bad" style={{ marginBottom: 12 }} role="alert">
          <Icon name="alert" size={15} />
          <span>{formError}</span>
        </div>
      ) : null}
      {locked ? (
        <div className="banner warn" style={{ marginBottom: 12 }}>
          <Icon name="alert" size={15} />
          <span>
            Registrations exist, so dates and capacity are locked by the server
            (<span className="mono">event_locked_after_registrations</span>).
          </span>
        </div>
      ) : null}

      <div className="card">
        <div className="card-h">
          <div>
            <div className="t-card">Event details</div>
            <div className="sub">Mirrors the create-event contract exactly.</div>
          </div>
        </div>

        <div className="col g12">
          <Field label="Title" htmlFor="event-title" error={errors.title?.message} required>
            <Input id="event-title" invalid={Boolean(errors.title)} {...register("title")} />
          </Field>

          <Field
            label="Description"
            htmlFor="event-description"
            error={errors.description?.message}
            required
          >
            <Textarea
              id="event-description"
              rows={5}
              invalid={Boolean(errors.description)}
              {...register("description")}
            />
          </Field>

          <div className="grid g-2">
            <Controller
              control={control}
              name="categoryId"
              render={({ field, fieldState }) => (
                <Field
                  label="Category"
                  htmlFor="event-category"
                  error={fieldState.error?.message}
                  required
                >
                  <Select
                    id="event-category"
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    invalid={Boolean(fieldState.error)}
                  >
                    <option value="">Select…</option>
                    {(categories.data?.items ?? []).map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
            />
            <Controller
              control={control}
              name="departmentId"
              render={({ field, fieldState }) => (
                <Field
                  label="Department"
                  htmlFor="event-department"
                  error={fieldState.error?.message}
                  required
                  hint={
                    departmentLocked
                      ? "Events you create belong to your department."
                      : departments.error
                        ? "Departments could not be loaded for this account."
                        : undefined
                  }
                >
                  <Select
                    id="event-department"
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    invalid={Boolean(fieldState.error)}
                    disabled={departmentLocked}
                  >
                    {departmentOptions.length === 0 ? (
                      <option value="">No department available</option>
                    ) : null}
                    {!departmentLocked ? <option value="">Select…</option> : null}
                    {departmentOptions.map((department) => (
                      <option key={department.id} value={department.id}>
                        {department.code} · {department.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
            />
          </div>

          <div className="grid g-2">
            <Controller
              control={control}
              name="visibility"
              render={({ field }) => (
                <Field label="Visibility" htmlFor="event-visibility">
                  <Select
                    id="event-visibility"
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                  >
                    <option value="PRIVATE">Private (staff only)</option>
                    <option value="PUBLIC">Public</option>
                  </Select>
                </Field>
              )}
            />
            <Controller
              control={control}
              name="audience"
              render={({ field }) => (
                <Field label="Audience" htmlFor="event-audience">
                  <Select
                    id="event-audience"
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                  >
                    <option value="UNIVERSITY">University</option>
                    <option value="DEPARTMENT">Department</option>
                    <option value="DEPARTMENT_AND_GUESTS">Department and guests</option>
                  </Select>
                </Field>
              )}
            />
          </div>

          <div className="grid g-2">
            <Field label="Venue (free text)" htmlFor="event-venue" error={errors.venue?.message}>
              <Input id="event-venue" placeholder="Main Auditorium" {...register("venue")} />
            </Field>
            <Controller
              control={control}
              name="venueId"
              render={({ field }) => (
                <Field
                  label="Managed room"
                  htmlFor="event-venue-id"
                  hint="Publishing requires an approved room allocation when one is set."
                >
                  <Select
                    id="event-venue-id"
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                  >
                    <option value="">No managed room</option>
                    {(venues.data?.items ?? []).map((venue) => (
                      <option key={venue.id} value={venue.id}>
                        {venue.name}
                        {venue.booked ? " · booked" : ""}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
            />
          </div>

          <div className="grid g-2">
            <Field label="Starts" htmlFor="event-start" error={errors.startAt?.message} required>
              <Input
                id="event-start"
                type="datetime-local"
                disabled={locked}
                invalid={Boolean(errors.startAt)}
                {...register("startAt")}
              />
            </Field>
            <Field label="Ends" htmlFor="event-end" error={errors.endAt?.message} required>
              <Input
                id="event-end"
                type="datetime-local"
                disabled={locked}
                invalid={Boolean(errors.endAt)}
                {...register("endAt")}
              />
            </Field>
          </div>

          <div className="grid g-2">
            <Field
              label="Registration opens"
              htmlFor="event-registration-open"
              error={errors.registrationOpenAt?.message}
              required
            >
              <Input
                id="event-registration-open"
                type="datetime-local"
                {...register("registrationOpenAt")}
              />
            </Field>
            <Field
              label="Registration closes"
              htmlFor="event-registration-close"
              error={errors.registrationCloseAt?.message}
              required
            >
              <Input
                id="event-registration-close"
                type="datetime-local"
                disabled={locked}
                invalid={Boolean(errors.registrationCloseAt)}
                {...register("registrationCloseAt")}
              />
            </Field>
          </div>

          <div className="grid g-2">
            <Field
              label="Capacity"
              htmlFor="event-capacity"
              hint="0 means no capacity limit is modelled."
              error={errors.capacity?.message}
            >
              <Input
                id="event-capacity"
                type="number"
                min={0}
                disabled={locked}
                {...register("capacity")}
              />
            </Field>
            <Field label="Timezone" htmlFor="event-timezone">
              <Input id="event-timezone" {...register("timezone")} />
            </Field>
          </div>

          <div className="grid g-2">
            <Controller
              control={control}
              name="requiresApproval"
              render={({ field }) => (
                <Switch
                  id="event-requires-approval"
                  label="Registrations require approval"
                  description="A staff member approves each registration."
                  checked={Boolean(field.value)}
                  onChange={(changeEvent) => field.onChange(changeEvent.target.checked)}
                />
              )}
            />
            <Controller
              control={control}
              name="allowWaitlist"
              render={({ field }) => (
                <Switch
                  id="event-allow-waitlist"
                  label="Allow a waiting list"
                  description="At capacity, new registrations are waitlisted."
                  checked={Boolean(field.value)}
                  onChange={(changeEvent) => field.onChange(changeEvent.target.checked)}
                />
              )}
            />
          </div>

          <div className="grid g-2">
            <Field
              label="Contact email"
              htmlFor="event-contact-email"
              error={errors.contactEmail?.message}
            >
              <Input id="event-contact-email" type="email" {...register("contactEmail")} />
            </Field>
            <Field label="Contact phone" htmlFor="event-contact-phone">
              <Input id="event-contact-phone" {...register("contactPhone")} />
            </Field>
          </div>

          <Field
            label="Cover image"
            htmlFor="event-cover"
            hint={
              coverMediaId
                ? `Uploaded (media ${coverMediaId.slice(0, 8)}…). Private files have no public URL.`
                : "JPEG, PNG, or WebP up to 5 MB. Optional."
            }
          >
            <input
              id="event-cover"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={uploading}
              onChange={(changeEvent) => uploadCover(changeEvent.target.files?.[0])}
              className="t-cap"
            />
          </Field>
        </div>
      </div>

      <div className="row between mt16">
        <Button variant="secondary" type="button" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" loading={isSubmitting || uploading}>
          {mode === "edit" ? "Save changes" : "Create draft"}
        </Button>
      </div>
    </form>
  );
}
