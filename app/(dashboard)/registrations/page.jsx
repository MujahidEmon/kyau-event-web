"use client";

import { keepPreviousData } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { Icon } from "@/components/ui/icons";
import { SearchInput, Segmented, Toolbar } from "@/components/ui/segmented";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { listMyRegistrations } from "@/lib/api/registrations";
import { formatDate } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

const PAGE_SIZE = 20;
const STATUSES = [
  { value: "", label: "All" },
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "WAITLISTED", label: "Waitlisted" },
  { value: "REJECTED", label: "Rejected" },
  { value: "CANCELLED", label: "Cancelled" },
];

export default function MyRegistrationsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const [status, setStatus] = useState("");

  const filters = { page, limit: PAGE_SIZE, q: debouncedSearch, status };
  const { data, isPending, error, refetch } = useAuthedQuery({
    queryKey: queryKeys.myRegistrations(filters),
    queryFn: () => listMyRegistrations(filters),
    placeholderData: keepPreviousData,
  });

  const columns = [
    {
      key: "event",
      label: "Event",
      render: (row) => (
        <div>
          <div className="t-sm strong">{row.event?.title ?? "Event"}</div>
          <div className="sub">{formatDate(row.event?.startAt)}</div>
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "paymentStatus",
      label: "Payment",
      render: (row) => <StatusBadge status={row.paymentStatus} />,
    },
    {
      key: "registeredAt",
      label: "Registered",
      className: "nowrap",
      render: (row) => <span className="t-cap muted">{formatDate(row.registeredAt)}</span>,
    },
    {
      key: "actions",
      label: "",
      className: "act",
      render: (row) => (
        <Link className="btn ghost s" href={`/registrations/${row.id}`}>
          Open
        </Link>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="My registrations"
        description="Your registrations, payment status, tickets and certificates in one place."
        actions={
          <Link className="btn secondary" href="/discover">
            Browse events
          </Link>
        }
      />

      <Card className="flush">
        <div style={{ padding: "14px 16px 12px" }}>
          <Toolbar>
            <div className="row g10 wrap">
              <SearchInput
                value={search}
                onChange={(value) => {
                  setSearch(value);
                  setPage(1);
                }}
                placeholder="Search your registrations"
              />
              <Segmented
                value={status}
                onChange={(value) => {
                  setStatus(value);
                  setPage(1);
                }}
                options={STATUSES}
              />
            </div>
            <Button variant="ghost" size="s" onClick={() => refetch()}>
              <Icon name="refresh" size={13} />
              Refresh
            </Button>
          </Toolbar>
        </div>

        {error ? (
          <ErrorState error={error} onRetry={() => refetch()} />
        ) : (
          <DataTable
            columns={columns}
            rows={data?.items}
            loading={isPending}
            meta={data?.meta}
            onPageChange={setPage}
            empty={
              <EmptyState
                icon="registrations"
                title="No registrations yet"
                description="Register for a published event and it will appear here."
                action={
                  <Link className="btn primary s" href="/events">
                    Browse events
                  </Link>
                }
              />
            }
          />
        )}
      </Card>
    </>
  );
}
