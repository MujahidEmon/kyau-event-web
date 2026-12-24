"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { getCertificateConfig, putCertificateConfig } from "@/lib/api/certificates";
import { listCategories } from "@/lib/api/categories";
import { listDepartments } from "@/lib/api/departments";
import { createEvent, updateEvent } from "@/lib/api/events";
import { getMediaContent, uploadMedia } from "@/lib/api/media";
import { putPaymentConfig } from "@/lib/api/payments";
import { listVenues } from "@/lib/api/venues";
import { VenueBookingNote } from "@/components/events/venue-booking-note";
import { useAuth, usePermissions } from "@/lib/auth-context";
import { describeError, fieldErrors } from "@/lib/errors";
import { formatNumber, fromDateTimeInput, toDateTimeInput } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { isCentralAdminCapability, isSuperAdminCapability } from "@/lib/roles";

const schema = z
  .object({
    title: z.string().trim().min(3, "At least 3 characters.").max(200),
    description: z.string().trim().min(1, "Describe the event.").max(20000),
    categoryId: z.string().min(1, "Choose a category."),
    departmentId: z.string().optional(),
    visibility: z.enum(["PUBLIC", "PRIVATE"]),
    audience: z.enum(["UNIVERSITY", "DEPARTMENT", "DEPARTMENT_AND_GUESTS"]),
    venue: z.string().trim().max(200).optional(),
    venueId: z.string().optional(),
    timezone: z.string().trim().min(1).max(64),
    startAt: z.string().min(1, "Start is required."),
    endAt: z.string().min(1, "End is required."),
    registrationOpenAt: z.string().min(1, "Registration opening is required."),
    registrationCloseAt: z.string().min(1, "Registration closing is required."),
    capacity: z.coerce.number().int().min(1, "Capacity must be at least 1.").max(1_000_000),
    requiresApproval: z.boolean(),
    facultyRegistrationEnabled: z.boolean(),
    studentsMustRegister: z.boolean(),
    attendanceMandatory: z.boolean(),
    hasCertificate: z.boolean(),
    feeAmount: z.coerce
      .number()
      .min(0, "Fee cannot be negative.")
      .max(1_000_000, "Fee is too large."),
    paymentDeadline: z.string().optional(),
    proofRequired: z.boolean(),
    paymentInstructions: z.string().trim().max(2000, "Instructions are too long.").optional(),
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

function paymentStateFromConfig(config) {
  return {
    feeAmount: config?.isPaid ? String(config.feeAmount ?? "") : "",
    paymentDeadline: toDateTimeInput(config?.paymentDeadline),
    proofRequired: config?.proofRequired ?? true,
    paymentInstructions: config?.instructions ?? "",
  };
}

function paymentPayloadFromValues(values) {
  const fee = Number(values.feeAmount || 0);
  const isPaid = fee > 0;
  return {
    isPaid,
    feeAmount: isPaid ? fee : 0,
    currency: "BDT",
    proofRequired: Boolean(values.proofRequired),
    ...(isPaid && values.paymentDeadline
      ? { paymentDeadline: fromDateTimeInput(values.paymentDeadline) }
      : {}),
    ...(isPaid && values.paymentInstructions?.trim()
      ? { instructions: values.paymentInstructions.trim() }
      : {}),
  };
}

function paymentChanged(values, config) {
  const baseline = paymentStateFromConfig(config);
  return (
    Number(values.feeAmount || 0) !== Number(baseline.feeAmount || 0) ||
    (values.paymentDeadline || "") !== baseline.paymentDeadline ||
    Boolean(values.proofRequired) !== baseline.proofRequired ||
    (values.paymentInstructions?.trim() || "") !== baseline.paymentInstructions
  );
}

function defaultsFor(event, me) {
  const start = new Date(Date.now() + 24 * 60 * 60 * 1000);
  start.setMinutes(0, 0, 0);
  const end = new Date(start.getTime() + 4 * 60 * 60 * 1000);
  const open = new Date();
  const close = new Date(start.getTime() - 60 * 60 * 1000);

  return {
    title: event?.title ?? "",
    description: event?.description ?? "",
    categoryId: event?.categoryId ?? event?.category?.id ?? "",
    departmentId:
      event?.departmentId ?? event?.department?.id ?? me?.department?.id ?? "",
    visibility: event?.visibility ?? "PUBLIC",
    audience: event?.audience ?? "UNIVERSITY",
    venue: event?.venue ?? "",
    venueId: event?.venueId ?? (event?.venue ? "__current_venue__" : ""),
    timezone: event?.timezone ?? "Asia/Dhaka",
    startAt: toDateTimeInput(event?.startAt) || toDateTimeInput(start),
    endAt: toDateTimeInput(event?.endAt) || toDateTimeInput(end),
    registrationOpenAt: toDateTimeInput(event?.registrationOpenAt) || toDateTimeInput(open),
    registrationCloseAt: toDateTimeInput(event?.registrationCloseAt) || toDateTimeInput(close),
    capacity: event?.capacity ?? 100,
    requiresApproval: event?.requiresApproval ?? true,
    facultyRegistrationEnabled: event?.facultyRegistrationEnabled ?? false,
    studentsMustRegister: event?.studentsMustRegister ?? true,
    attendanceMandatory: event?.attendanceMandatory ?? false,
    hasCertificate: Boolean(event?.certificateConfig?.enabled),
    ...paymentStateFromConfig(event?.paymentConfig),
    contactEmail: event?.contactEmail ?? "",
    contactPhone: event?.contactPhone ?? "",
  };
}

export function EventForm({ mode = "create", event = null }) {
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { me, reload } = useAuth();
  const { can, canForEvent } = usePermissions();
  const centralAdmin = isCentralAdminCapability(can);
  const globalEventAdmin = centralAdmin || isSuperAdminCapability(can);
  const scopedOrGlobal = (key) =>
    mode === "edit" && event?.id
      ? canForEvent(key, event.id, event.departmentId)
      : can(key);
  const canConfigurePayments =
    centralAdmin ||
    scopedOrGlobal("payment:configure") ||
    scopedOrGlobal("event:create") ||
    scopedOrGlobal("event:update");
  const canConfigureCertificates =
    centralAdmin || scopedOrGlobal("event:create") || scopedOrGlobal("event:update");
  const [formError, setFormError] = useState(null);
  const [coverMediaId, setCoverMediaId] = useState(event?.coverMediaId ?? "");
  const [uploading, setUploading] = useState(false);
  const [coverPreview, setCoverPreview] = useState("");
  const [coverFileName, setCoverFileName] = useState("");
  const [coverError, setCoverError] = useState(null);
  const coverPreviewRef = useRef("");
  const [feeInput, setFeeInput] = useState(
    event?.paymentConfig?.isPaid ? String(event.paymentConfig.feeAmount ?? "") : "",
  );
  const hasFee = Number(feeInput || 0) > 0;

  const locked = mode === "edit" && Number(event?.registeredCount ?? 0) > 0;
  const reapprovalRequired =
    mode === "edit" && ["APPROVED", "PUBLISHED"].includes(event?.status);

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
  const [bookingVenueId, bookingStart, bookingEnd] = useWatch({
    control,
    name: ["venueId", "startAt", "endAt"],
  });

  // Load a preview for an existing saved cover image (EVENT_COVER files are
  // readable by authenticated staff through the media content endpoint).
  useEffect(() => {
    let cancelled = false;
    let objectUrl = "";
    const mediaId = event?.coverMediaId;
    if (!mediaId) return undefined;
    getMediaContent(mediaId)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        coverPreviewRef.current = objectUrl;
        setCoverPreview(objectUrl);
      })
      .catch(() => {
        // Preview unavailable; the form can still save/replace the cover.
      });
    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        if (coverPreviewRef.current === objectUrl) coverPreviewRef.current = "";
      }
    };
  }, [event?.coverMediaId]);

  useEffect(
    () => () => {
      if (coverPreviewRef.current) URL.revokeObjectURL(coverPreviewRef.current);
    },
    [],
  );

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
  const defaultDepartmentId = myDepartment?.id ?? departmentOptions[0]?.id ?? "";
  // Admin/Super Admin events are university-owned, so they have no
  // owning-department field.
  const showDepartmentField = !globalEventAdmin;

  // On a cold load the form can mount before `/auth/me` resolves, which leaves
  // the hidden/default department empty.
  useEffect(() => {
    if (globalEventAdmin || mode !== "create" || !defaultDepartmentId) return;
    if (!getValues("departmentId")) {
      setValue("departmentId", defaultDepartmentId, { shouldDirty: false });
    }
  }, [globalEventAdmin, mode, defaultDepartmentId, getValues, setValue]);

  const onInvalid = (formErrors) => {
    const firstError = Object.values(formErrors).find((entry) => entry?.message);
    toast.error(
      mode === "edit" ? "Could not save changes" : "Could not create the event",
      firstError?.message ?? "Please review the highlighted fields.",
    );
  };

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const isEdit = mode === "edit" && Boolean(event);
    const initial = isEdit ? defaultsFor(event, me) : null;

    if (!globalEventAdmin && !values.departmentId?.trim()) {
      setError("departmentId", { type: "manual", message: "Choose a department." });
      return;
    }

    if (isEdit) {
      // Send only fields that actually changed, and preserve the stored ISO
      // timestamp verbatim when a datetime-local input was not edited (the
      // input drops seconds, which would otherwise look like a date change).
      const payload = {};
      const scalarFields = [
        "title",
        "description",
        "categoryId",
        ...(globalEventAdmin ? [] : ["departmentId"]),
        "visibility",
        "audience",
        "timezone",
        "requiresApproval",
        "facultyRegistrationEnabled",
        "studentsMustRegister",
        "attendanceMandatory",
      ];
      for (const field of scalarFields) {
        const next = typeof values[field] === "string" ? values[field].trim() : values[field];
        if (next !== initial[field]) payload[field] = next;
      }
      for (const field of ["startAt", "endAt", "registrationOpenAt", "registrationCloseAt"]) {
        if (values[field] !== initial[field]) payload[field] = fromDateTimeInput(values[field]);
      }
      if (Number(values.capacity) !== Number(initial.capacity)) {
        payload.capacity = Number(values.capacity);
      }
      const nextVenue = values.venue?.trim() ?? "";
      if (nextVenue !== (initial.venue ?? "")) payload.venue = nextVenue;
      const nextVenueId =
        values.venueId === "__current_venue__" ? "" : (values.venueId ?? "");
      if (nextVenueId !== (event?.venueId ?? "")) {
        payload.venueId = nextVenueId || null;
      }
      const nextEmail = values.contactEmail?.trim() ?? "";
      if (nextEmail !== (initial.contactEmail ?? "") && nextEmail) payload.contactEmail = nextEmail;
      const nextPhone = values.contactPhone?.trim() ?? "";
      if (nextPhone !== (initial.contactPhone ?? "")) payload.contactPhone = nextPhone;
      if (coverMediaId && coverMediaId !== (event.coverMediaId ?? "")) {
        payload.coverMediaId = coverMediaId;
      }

      const paymentBody = paymentPayloadFromValues(values);
      const feeChanged =
        canConfigurePayments && paymentChanged(values, event.paymentConfig);
      const certificateChanged =
        canConfigureCertificates &&
        Boolean(values.hasCertificate) !== Boolean(event.certificateConfig?.enabled);

      if (Object.keys(payload).length === 0 && !feeChanged && !certificateChanged) {
        toast.info?.("No changes", "Nothing has changed yet.");
        return;
      }

      try {
        let saved = event;
        if (Object.keys(payload).length > 0) {
          saved = await updateEvent(event.id, payload);
        }
        if (feeChanged) {
          try {
            await putPaymentConfig(event.id, paymentBody);
          } catch (feeError) {
            toast.error("Fee could not be saved", describeError(feeError));
          }
        }
        if (certificateChanged) {
          try {
            const existingConfig = await getCertificateConfig(event.id).catch(() => null);
            await putCertificateConfig(event.id, {
              enabled: Boolean(values.hasCertificate),
              title: existingConfig?.title || "Certificate of Participation",
              minAttendancePercentage: existingConfig?.minAttendancePercentage || 100,
              ...(existingConfig?.bodyTemplate
                ? { bodyTemplate: existingConfig.bodyTemplate }
                : {}),
            });
          } catch (certError) {
            toast.error(
              "Certificate settings could not be saved",
              describeError(certError),
            );
          }
        }
        queryClient.invalidateQueries({ queryKey: ["events"] });
        queryClient.invalidateQueries({ queryKey: ["event", saved.id] });
        queryClient.invalidateQueries({ queryKey: ["certificate-config", event.id] });
        queryClient.invalidateQueries({ queryKey: queryKeys.paymentConfig(event.id) });
        toast.ok("Event updated");
        router.push(`/events/${saved.id}`);
      } catch (submitError) {
        const mapped = fieldErrors(submitError);
        Object.entries(mapped).forEach(([field, message]) => {
          if (field in initial) setError(field, { type: "server", message });
        });
        if (!Object.keys(mapped).length) setFormError(describeError(submitError));
      }
      return;
    }

    const body = {
      title: values.title.trim(),
      description: values.description.trim(),
      categoryId: values.categoryId,
      visibility: values.visibility,
      audience: globalEventAdmin ? "UNIVERSITY" : values.audience,
      timezone: values.timezone.trim(),
      startAt: fromDateTimeInput(values.startAt),
      endAt: fromDateTimeInput(values.endAt),
      registrationOpenAt: fromDateTimeInput(values.registrationOpenAt),
      registrationCloseAt: fromDateTimeInput(values.registrationCloseAt),
      capacity: Number(values.capacity),
      requiresApproval: Boolean(values.requiresApproval),
      facultyRegistrationEnabled: Boolean(values.facultyRegistrationEnabled),
      studentsMustRegister: Boolean(values.studentsMustRegister),
      attendanceMandatory: Boolean(values.attendanceMandatory),
    };
    if (!globalEventAdmin && values.departmentId?.trim()) {
      body.departmentId = values.departmentId.trim();
    }
    if (values.venue?.trim()) body.venue = values.venue.trim();
    if (values.venueId && values.venueId !== "__current_venue__") {
      body.venueId = values.venueId;
    }
    if (coverMediaId) body.coverMediaId = coverMediaId;
    if (values.contactEmail?.trim()) body.contactEmail = values.contactEmail.trim();
    if (values.contactPhone?.trim()) body.contactPhone = values.contactPhone.trim();

    try {
      const saved = await createEvent(body);
      if (canConfigurePayments) {
        try {
          await putPaymentConfig(saved.id, paymentPayloadFromValues(values));
        } catch (feeError) {
          toast.error("Event created, but fee could not be saved", describeError(feeError));
        }
      }
      if (canConfigureCertificates && values.hasCertificate) {
        try {
          await putCertificateConfig(saved.id, {
            enabled: true,
            title: "Certificate of Participation",
            minAttendancePercentage: 100,
          });
        } catch (certError) {
          toast.error(
            "Event created, but certificate settings could not be saved",
            describeError(certError),
          );
        }
      }
      queryClient.invalidateQueries({ queryKey: ["events"] });
      queryClient.invalidateQueries({ queryKey: ["event", saved.id] });
      queryClient.invalidateQueries({ queryKey: ["certificate-config", saved.id] });
      queryClient.invalidateQueries({ queryKey: queryKeys.paymentConfig(saved.id) });
      // The backend auto-assigns the central Admin to the new event. Refresh the
      // principal so scoped event actions are available immediately.
      await reload().catch(() => {});
      toast.ok("Draft created");
      router.push(`/events/${saved.id}`);
    } catch (submitError) {
      const mapped = fieldErrors(submitError);
      Object.entries(mapped).forEach(([field, message]) => {
        if (field in defaultsFor(null, me)) setError(field, { type: "server", message });
      });
      if (!Object.keys(mapped).length) setFormError(describeError(submitError));
    }
  }, onInvalid);

  const uploadCover = async (file) => {
    if (!file) return;
    setCoverError(null);
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setCoverError("Use a JPEG, PNG or WebP image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setCoverError("Image must be 5 MB or smaller.");
      return;
    }

    const previousPreview = coverPreviewRef.current;
    const previousName = coverFileName;
    const localUrl = URL.createObjectURL(file);
    coverPreviewRef.current = localUrl;
    setCoverPreview(localUrl);
    setCoverFileName(file.name);
    setUploading(true);

    try {
      const media = await uploadMedia(file, "EVENT_COVER");
      setCoverMediaId(media.id);
      if (previousPreview && previousPreview !== localUrl) {
        URL.revokeObjectURL(previousPreview);
      }
      toast.ok("Cover image uploaded");
    } catch (uploadError) {
      if (coverPreviewRef.current === localUrl) {
        URL.revokeObjectURL(localUrl);
        coverPreviewRef.current = previousPreview || "";
        setCoverPreview(previousPreview || "");
        setCoverFileName(previousName);
      }
      const message = describeError(uploadError);
      setCoverError(message);
      toast.error("Upload failed", message);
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
            People have registered, so the event dates are locked. You can still move the
            registration deadline and change the capacity.
          </span>
        </div>
      ) : null}
      {reapprovalRequired ? (
        <div className="banner info" style={{ marginBottom: 12 }}>
          <Icon name="shield" size={15} />
          <span>
            This event is already approved or published. Changing its title, category, venue,
            dates, capacity, audience or visibility sends it back for approval (HOD review for
            faculty-created events, Super Admin review for admin/HOD-created events). Final
            approval publishes it again automatically.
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

          <div className={showDepartmentField ? "grid g-2" : ""}>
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
            {showDepartmentField ? (
              <Controller
                control={control}
                name="departmentId"
                render={({ field, fieldState }) => (
                  <Field
                    label={globalEventAdmin ? "Owning department" : "Department"}
                    htmlFor="event-department"
                    error={fieldState.error?.message}
                    required
                    hint={
                      mode === "edit"
                        ? "Department cannot be changed after creation."
                        : centralAdmin
                          ? "Choose any department as the administrative owner. Central Admin events are always university-wide."
                          : globalEventAdmin
                            ? "Choose any department as the administrative owner."
                            : departmentLocked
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
                      disabled={departmentLocked || mode === "edit"}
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
            ) : null}
          </div>

          <div className="grid g-2">
            <Controller
              control={control}
              name="visibility"
              render={({ field }) => (
                <Field
                  label="Visibility"
                  htmlFor="event-visibility"
                  hint="Public events are visible to participants once published."
                >
                  <Select
                    id="event-visibility"
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                  >
                    <option value="PUBLIC">Public (visible to participants)</option>
                    <option value="PRIVATE">Private (staff only)</option>
                  </Select>
                </Field>
              )}
            />
            <Controller
              control={control}
              name="audience"
              render={({ field }) => (
                <Field
                  label="Audience"
                  htmlFor="event-audience"
                  hint={
                    globalEventAdmin
                      ? "University-owned events are university-wide and open to every department."
                      : "University-wide creates a central event open to every department."
                  }
                >
                  <Select
                    id="event-audience"
                    value={globalEventAdmin ? "UNIVERSITY" : field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                  >
                    <option value="UNIVERSITY">University-wide</option>
                    {globalEventAdmin ? null : (
                      <>
                        <option value="DEPARTMENT">This department only</option>
                        <option value="DEPARTMENT_AND_GUESTS">Department and guests</option>
                      </>
                    )}
                  </Select>
                </Field>
              )}
            />
          </div>

          <Controller
            control={control}
            name="venueId"
            render={({ field }) => (
              <Field
                label="Venue"
                htmlFor="event-venue-id"
                hint="Choose a campus venue. Leave it as to be announced if the room is not confirmed yet."
                error={errors.venueId?.message || errors.venue?.message}
              >
                <Select
                  id="event-venue-id"
                  value={field.value ?? ""}
                  onChange={(changeEvent) => {
                    const nextId = changeEvent.target.value;
                    field.onChange(changeEvent);
                    if (nextId === "__current_venue__") {
                      setValue("venue", event?.venue ?? "", { shouldDirty: false });
                      return;
                    }
                    const picked = (venues.data?.items ?? []).find(
                      (venue) => venue.id === nextId,
                    );
                    setValue("venue", picked?.name ?? "", { shouldDirty: true });
                  }}
                  onBlur={field.onBlur}
                >
                  <option value="">To be announced</option>
                  {event?.venue && !event?.venueId ? (
                    <option value="__current_venue__">{event.venue}</option>
                  ) : null}
                  {(venues.data?.items ?? []).map((venue) => (
                    <option key={venue.id} value={venue.id}>
                      {venue.name}
                      {venue.location ? ` · ${venue.location}` : ""}
                      {venue.booked ? " · booked" : ""}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
          />
          <VenueBookingNote
            venueId={bookingVenueId}
            startAt={bookingStart}
            endAt={bookingEnd}
            eventId={event?.id}
          />

          <div className="grid g-2">
            <Controller
              control={control}
              name="startAt"
              render={({ field, fieldState }) => (
                <Field
                  label="Starts"
                  htmlFor="event-start"
                  error={fieldState.error?.message}
                  required
                >
                  <DateTimePicker
                    id="event-start"
                    name={field.name}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    disabled={locked}
                    invalid={Boolean(fieldState.error)}
                  />
                </Field>
              )}
            />
            <Controller
              control={control}
              name="endAt"
              render={({ field, fieldState }) => (
                <Field label="Ends" htmlFor="event-end" error={fieldState.error?.message} required>
                  <DateTimePicker
                    id="event-end"
                    name={field.name}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    disabled={locked}
                    invalid={Boolean(fieldState.error)}
                  />
                </Field>
              )}
            />
          </div>

          <div className="grid g-2">
            <Controller
              control={control}
              name="registrationOpenAt"
              render={({ field, fieldState }) => (
                <Field
                  label="Registration opens"
                  htmlFor="event-registration-open"
                  error={fieldState.error?.message}
                  required
                >
                  <DateTimePicker
                    id="event-registration-open"
                    name={field.name}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    invalid={Boolean(fieldState.error)}
                  />
                </Field>
              )}
            />
            <Controller
              control={control}
              name="registrationCloseAt"
              render={({ field, fieldState }) => (
                <Field
                  label="Registration closes"
                  htmlFor="event-registration-close"
                  error={fieldState.error?.message}
                  required
                >
                  <DateTimePicker
                    id="event-registration-close"
                    name={field.name}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    invalid={Boolean(fieldState.error)}
                  />
                </Field>
              )}
            />
          </div>

          <div className="grid g-2">
            <Field
              label="Capacity"
              htmlFor="event-capacity"
              hint={locked ? "Cannot be lower than the seats already taken." : "Must be at least 1."}
              error={errors.capacity?.message}
            >
              <Input
                id="event-capacity"
                type="number"
                min={1}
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
          </div>

          <div className="grid g-2">
            <Controller
              control={control}
              name="facultyRegistrationEnabled"
              render={({ field }) => (
                <Switch
                  id="event-faculty-registration"
                  label="Allow faculty registration"
                  description="Faculty and faculty staff may register as participants."
                  checked={Boolean(field.value)}
                  onChange={(changeEvent) => field.onChange(changeEvent.target.checked)}
                />
              )}
            />
            <Controller
              control={control}
              name="studentsMustRegister"
              render={({ field }) => (
                <Switch
                  id="event-students-must-register"
                  label="Students must register"
                  description="Registration is the participation record for students."
                  checked={Boolean(field.value)}
                  onChange={(changeEvent) => field.onChange(changeEvent.target.checked)}
                />
              )}
            />
            <Controller
              control={control}
              name="attendanceMandatory"
              render={({ field }) => (
                <Switch
                  id="event-attendance-mandatory"
                  label="Attendance is mandatory"
                  description="Check-in is expected for confirmed participants."
                  checked={Boolean(field.value)}
                  onChange={(changeEvent) => field.onChange(changeEvent.target.checked)}
                />
              )}
            />
            {canConfigureCertificates ? (
              <Controller
                control={control}
                name="hasCertificate"
                render={({ field }) => (
                  <Switch
                    id="event-has-certificate"
                    label="Has certificate"
                    description="Attendees who check in receive a PDF certificate by email after the event is completed."
                    checked={Boolean(field.value)}
                    onChange={(changeEvent) => field.onChange(changeEvent.target.checked)}
                  />
                )}
              />
            ) : null}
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
            error={coverError}
            hint={
              coverPreview
                ? "Image preview shown. Choose another file to replace it."
                : "JPEG, PNG or WebP up to 5 MB. Optional."
            }
          >
            <div className="col g8">
              {coverPreview ? (
                <div className="row g10 wrap" style={{ alignItems: "flex-start" }}>
                  <Image
                    src={coverPreview}
                    alt="Event cover preview"
                    width={220}
                    height={124}
                    unoptimized
                    style={{
                      width: 220,
                      maxWidth: "100%",
                      aspectRatio: "16 / 9",
                      objectFit: "cover",
                      borderRadius: 14,
                      background: "var(--sunken)",
                      boxShadow: "var(--sh-glass-in)",
                    }}
                  />
                  <div className="col g6" style={{ minWidth: 0 }}>
                    <span className="t-cap ell">
                      {coverFileName || "Saved cover image"}
                    </span>
                    <div className="row g8 wrap">
                      <label className="btn secondary sm" htmlFor="event-cover">
                        <Icon name="upload" size={13} />
                        {uploading ? "Uploading…" : "Replace image"}
                      </label>
                      {!uploading ? (
                        <span className="t-cap muted">
                          {coverMediaId ? "Saved to this event" : "Ready to upload"}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="row g8 wrap">
                  <label className="btn secondary sm" htmlFor="event-cover">
                    <Icon name="upload" size={13} />
                    {uploading ? "Uploading…" : "Choose cover image"}
                  </label>
                  {uploading ? <span className="t-cap muted">Uploading image…</span> : null}
                </div>
              )}
              <input
                id="event-cover"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={uploading}
                onChange={(changeEvent) => {
                  const file = changeEvent.target.files?.[0];
                  changeEvent.target.value = "";
                  uploadCover(file);
                }}
                className="sr-only"
              />
            </div>
          </Field>
        </div>
      </div>

      {canConfigurePayments ? (
        <div className="card mt16">
          <div className="card-h">
            <div>
              <div className="t-card">Registration fee</div>
              <div className="sub">
                Enter the registration fee in Bangladeshi Taka. Leave it 0 for a free event.
              </div>
            </div>
            <Badge tone={hasFee ? "warn" : "ok"} dot={false}>
              {hasFee ? "Paid event" : "Free event"}
            </Badge>
          </div>

          <div className="col g12">
            <Controller
              control={control}
              name="feeAmount"
              render={({ field, fieldState }) => (
                <Field
                  label="Registration fee (BDT)"
                  htmlFor="event-fee"
                  error={fieldState.error?.message}
                  hint="Enter the amount in taka, e.g. 500. Enter 0 for a free event."
                >
                  <Input
                    id="event-fee"
                    type="number"
                    min={0}
                    step="1"
                    placeholder="0"
                    invalid={Boolean(fieldState.error)}
                    value={field.value ?? ""}
                    onChange={(changeEvent) => {
                      field.onChange(changeEvent.target.value);
                      setFeeInput(changeEvent.target.value);
                    }}
                    onBlur={field.onBlur}
                  />
                </Field>
              )}
            />

            {hasFee ? (
              <>
                <div className="grid g-2">
                  <Controller
                    control={control}
                    name="paymentDeadline"
                    render={({ field }) => (
                      <Field
                        label="Payment deadline (optional)"
                        htmlFor="event-payment-deadline"
                        hint="Defaults to the event start time when left blank."
                      >
                        <DateTimePicker
                          id="event-payment-deadline"
                          name={field.name}
                          value={field.value}
                          onChange={field.onChange}
                          onBlur={field.onBlur}
                          placeholder="Same as event start"
                        />
                      </Field>
                    )}
                  />
                  <Controller
                    control={control}
                    name="proofRequired"
                    render={({ field }) => (
                      <Switch
                        id="event-proof-required"
                        label={field.value ? "Payment proof required" : "Payment proof optional"}
                        description="Participants upload a screenshot or PDF after paying."
                        checked={Boolean(field.value)}
                        onChange={(changeEvent) => field.onChange(changeEvent.target.checked)}
                      />
                    )}
                  />
                </div>

                <Field
                  label="Payment instructions (optional)"
                  htmlFor="event-payment-instructions"
                >
                  <Textarea
                    id="event-payment-instructions"
                    rows={3}
                    placeholder="e.g. Send the fee via bKash, then submit the TrxID."
                    {...register("paymentInstructions")}
                  />
                </Field>

                <div className="banner info">
                  <Icon name="info" size={15} />
                  <span>
                    Participants will pay {formatNumber(Number(feeInput || 0))} BDT. After saving
                    the event, add the receiver bKash/Nagad/bank accounts from the event&apos;s
                    Payments tab so participants can submit payment proof.
                  </span>
                </div>
              </>
            ) : (
              <p className="t-cap muted" style={{ margin: 0 }}>
                This event is free. Enter a fee above to make it a paid event.
              </p>
            )}
          </div>
        </div>
      ) : null}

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
