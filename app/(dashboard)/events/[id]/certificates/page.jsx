"use client";

import { keepPreviousData, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useState } from "react";
import { EventTabs } from "@/components/events/event-tabs";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { DataTable } from "@/components/ui/data-table";
import { Field, Input, Switch, Textarea } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { Icon } from "@/components/ui/icons";
import { Segmented, Toolbar } from "@/components/ui/segmented";
import { SkeletonText } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import {
  downloadCertificate,
  getCertificateConfig,
  issueCertificate,
  listEventCertificates,
  putCertificateConfig,
  reissueCertificate,
  revokeCertificate,
} from "@/lib/api/certificates";
import { listEventRegistrations } from "@/lib/api/registrations";
import { usePermissions } from "@/lib/auth-context";
import { saveBlob } from "@/lib/download";
import { describeError } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

export default function EventCertificatesPage() {
  const params = useParams();
  const eventId = params?.id;
  const { can } = usePermissions();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [registrationId, setRegistrationId] = useState("");
  const [revoking, setRevoking] = useState(null);
  const [reason, setReason] = useState("");

  const configQuery = useAuthedQuery({
    queryKey: queryKeys.certificateConfig(eventId),
    queryFn: () => getCertificateConfig(eventId),
    enabled: Boolean(eventId),
    retry: false,
  });

  const filters = { page, limit: 20, status };
  const certificates = useAuthedQuery({
    queryKey: queryKeys.certificates(eventId, filters),
    queryFn: () => listEventCertificates(eventId, filters),
    enabled: Boolean(eventId) && can("certificate:issue"),
    placeholderData: keepPreviousData,
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["certificates", eventId] });
    queryClient.invalidateQueries({ queryKey: queryKeys.certificateConfig(eventId) });
  };

  const participants = useAuthedQuery({
    queryKey: [...queryKeys.registrations(eventId, { status: "CONFIRMED" }), "certificate-picker"],
    queryFn: () => listEventRegistrations(eventId, { limit: 100, status: "CONFIRMED" }),
    enabled: Boolean(eventId) && can("certificate:issue"),
    staleTime: 60_000,
  });

  const reissue = useMutation({
    mutationFn: (id) => reissueCertificate(id),
    onSuccess: () => {
      toast.ok("Certificate reissued", "The previous certificate stays revoked in the chain.");
      refresh();
    },
    onError: (mutationError) => toast.error("Could not reissue", describeError(mutationError)),
  });

  const revoke = useMutation({
    mutationFn: () => revokeCertificate(revoking.id, reason.trim()),
    onSuccess: () => {
      toast.ok("Certificate revoked");
      setRevoking(null);
      setReason("");
      refresh();
    },
    onError: (mutationError) => toast.error("Could not revoke", describeError(mutationError)),
  });

  const issue = useMutation({
    mutationFn: () => issueCertificate(registrationId.trim()),
    onSuccess: () => {
      toast.ok("Certificate issued");
      setRegistrationId("");
      refresh();
    },
    onError: (mutationError) => toast.error("Could not issue", describeError(mutationError)),
  });

  const download = useMutation({
    mutationFn: (id) => downloadCertificate(id),
    onSuccess: (blob) => saveBlob(blob, `certificate-${Date.now()}.pdf`),
    onError: (mutationError) => toast.error("Download failed", describeError(mutationError)),
  });

  const columns = [
    {
      key: "participant",
      label: "Participant",
      render: (row) => (
        <div>
          <div className="t-sm strong">
            {row.registration?.user?.fullName ?? row.registrationId?.slice(0, 8)}
          </div>
          <div className="sub mono">{row.serial ?? row.verifyCode ?? row.id.slice(0, 8)}</div>
        </div>
      ),
    },
    { key: "status", label: "Status", render: (row) => <StatusBadge status={row.status} /> },
    {
      key: "issuedAt",
      label: "Issued",
      className: "nowrap",
      render: (row) => <span className="t-cap muted">{formatDate(row.issuedAt)}</span>,
    },
    {
      key: "actions",
      label: "",
      className: "act",
      render: (row) => (
        <div className="rowact">
          <Button
            variant="ghost"
            size="sm"
            loading={download.isPending}
            onClick={() => download.mutate(row.id)}
          >
            Download
          </Button>
          {row.verifyCode ? (
            <a
              className="btn ghost s"
              href={`/certifications/verify/${row.verifyCode}`}
              target="_blank"
              rel="noreferrer"
            >
              Verify
            </a>
          ) : null}
          {can("certificate:revoke") && row.status !== "REVOKED" ? (
            <Button variant="ghost" size="sm" onClick={() => setRevoking(row)}>
              Revoke
            </Button>
          ) : null}
          {can("certificate:issue") ? (
            <Button
              variant="ghost"
              size="sm"
              loading={reissue.isPending && reissue.variables === row.id}
              onClick={() => reissue.mutate(row.id)}
            >
              Reissue
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Certificates"
        description="PDFs require the Bearer header, so downloads are fetched as blobs."
      />
      {eventId ? <EventTabs eventId={eventId} /> : null}

      <div className="split">
        <Card>
          <div className="card-h">
            <div>
              <div className="t-card">Configuration</div>
              <div className="sub">Eligibility is event-configurable, not a global rule.</div>
            </div>
          </div>
          {configQuery.isPending ? (
            <SkeletonText lines={4} />
          ) : configQuery.error && configQuery.error.status !== 404 ? (
            <ErrorState error={configQuery.error} onRetry={() => configQuery.refetch()} />
          ) : (
            <CertificateConfigForm
              key={configQuery.data ? "loaded" : "empty"}
              eventId={eventId}
              initial={configQuery.data}
              readOnly={!can("event:update")}
              onSaved={() => {
                toast.ok("Certificate configuration saved");
                refresh();
              }}
              onError={(message) => toast.error("Could not save", message)}
            />
          )}
        </Card>

        <Card>
          <div className="card-h">
            <div>
              <div className="t-card">Issued certificates</div>
              <div className="sub">Issue one per confirmed, eligible registration.</div>
            </div>
          </div>
          {can("certificate:issue") ? (
            <>
              <Toolbar>
                <div className="row g8">
                  <Select
                    aria-label="Registration"
                    style={{ width: 320 }}
                    value={registrationId}
                    onChange={(changeEvent) => setRegistrationId(changeEvent.target.value)}
                  >
                    <option value="">
                      {participants.isPending ? "Loading participants…" : "Select a participant…"}
                    </option>
                    {(participants.data?.items ?? []).map((registration) => (
                      <option key={registration.id} value={registration.id}>
                        {registration.user?.fullName ?? "Participant"}
                        {registration.user?.studentId
                          ? ` · ${registration.user.studentId}`
                          : ""}
                      </option>
                    ))}
                  </Select>
                  <Button
                    size="s"
                    variant="secondary"
                    disabled={!registrationId.trim()}
                    loading={issue.isPending}
                    onClick={() => issue.mutate()}
                  >
                    Issue certificate
                  </Button>
                </div>
                <Segmented
                  value={status}
                  onChange={(value) => {
                    setStatus(value);
                    setPage(1);
                  }}
                  options={[
                    { value: "", label: "All" },
                    { value: "ACTIVE", label: "Active" },
                    { value: "REVOKED", label: "Revoked" },
                  ]}
                />
              </Toolbar>
              <DataTable
                columns={columns}
                rows={certificates.data?.items}
                loading={certificates.isPending}
                meta={certificates.data?.meta}
                onPageChange={setPage}
                empty={
                  <EmptyState
                    icon="certificate"
                    title="No certificates"
                    description="Issue a certificate for an eligible confirmed registration."
                  />
                }
              />
            </>
          ) : (
            <EmptyState
              icon="shield"
              title="Not available to you"
              description="Listing certificates requires certificate:issue."
            />
          )}
        </Card>
      </div>

      <Dialog
        open={Boolean(revoking)}
        onClose={() => setRevoking(null)}
        title="Revoke certificate"
        description="Revocation preserves the chain; a reissue creates a new certificate."
        footer={
          <>
            <Button variant="secondary" onClick={() => setRevoking(null)} disabled={revoke.isPending}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={revoke.isPending}
              disabled={reason.trim().length < 3}
              onClick={() => revoke.mutate()}
            >
              Revoke
            </Button>
          </>
        }
      >
        <Field label="Reason" htmlFor="revoke-reason" required>
          <Textarea
            id="revoke-reason"
            rows={3}
            value={reason}
            onChange={(changeEvent) => setReason(changeEvent.target.value)}
            autoFocus
          />
        </Field>
      </Dialog>
    </>
  );
}

function CertificateConfigForm({ eventId, initial, readOnly, onSaved, onError }) {
  const [form, setForm] = useState({
    enabled: initial?.enabled ?? false,
    title: initial?.title ?? "Certificate of Participation",
    bodyTemplate: initial?.bodyTemplate ?? "",
    minAttendancePercentage: initial?.minAttendancePercentage ?? 0,
  });

  const save = useMutation({
    mutationFn: () =>
      putCertificateConfig(eventId, {
        enabled: form.enabled,
        title: form.title.trim(),
        ...(form.bodyTemplate.trim() ? { bodyTemplate: form.bodyTemplate.trim() } : {}),
        minAttendancePercentage: Number(form.minAttendancePercentage || 0),
      }),
    onSuccess: onSaved,
    onError: (mutationError) => onError(describeError(mutationError)),
  });

  return (
    <div className="col g12">
      <Switch
        id="certificate-enabled"
        label={form.enabled ? "Certificates enabled" : "Certificates disabled"}
        checked={form.enabled}
        disabled={readOnly}
        onChange={(changeEvent) =>
          setForm((current) => ({ ...current, enabled: changeEvent.target.checked }))
        }
      />
      <Field label="Title" htmlFor="certificate-title">
        <Input
          id="certificate-title"
          value={form.title}
          disabled={readOnly}
          onChange={(changeEvent) =>
            setForm((current) => ({ ...current, title: changeEvent.target.value }))
          }
        />
      </Field>
      <Field label="Body template" htmlFor="certificate-body">
        <Textarea
          id="certificate-body"
          rows={4}
          value={form.bodyTemplate}
          disabled={readOnly}
          onChange={(changeEvent) =>
            setForm((current) => ({ ...current, bodyTemplate: changeEvent.target.value }))
          }
        />
      </Field>
      <Field
        label="Minimum attendance (%)"
        htmlFor="certificate-attendance"
        hint="Attendance is event-wide; attended = 100%, otherwise 0%."
      >
        <Input
          id="certificate-attendance"
          type="number"
          min={0}
          max={100}
          value={form.minAttendancePercentage}
          disabled={readOnly}
          onChange={(changeEvent) =>
            setForm((current) => ({
              ...current,
              minAttendancePercentage: changeEvent.target.value,
            }))
          }
        />
      </Field>
      {readOnly ? null : (
        <div className="row">
          <Button size="s" loading={save.isPending} onClick={() => save.mutate()}>
            Save configuration
          </Button>
        </div>
      )}
    </div>
  );
}
