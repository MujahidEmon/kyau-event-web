"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { EventCard } from "@/components/public/event-card";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { listCategories } from "@/lib/api/categories";
import { listPublicEvents } from "@/lib/api/events";
import { shouldRetryQuery } from "@/lib/errors";
import { formatNumber } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

const PAGE_SIZE = 12;

export default function DiscoverPage() {
  const [search, setSearch] = useState("");
  const query = useDebouncedValue(search, 320);
  const [categoryId, setCategoryId] = useState("");
  const [scope, setScope] = useState("upcoming");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const categories = useQuery({
    queryKey: queryKeys.categories({ isActive: true, limit: 100 }),
    queryFn: () => listCategories({ isActive: true, limit: 100 }),
    staleTime: 300_000,
    retry: shouldRetryQuery,
  });

  const filters = {
    limit,
    sort: "startAt",
    ...(query.trim() ? { q: query.trim() } : {}),
    ...(categoryId ? { categoryId } : {}),
    ...(scope === "upcoming" ? { startAfter: new Date().toISOString() } : {}),
  };

  const events = useQuery({
    queryKey: queryKeys.publicEvents(filters),
    queryFn: () => listPublicEvents(filters),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    retry: shouldRetryQuery,
  });

  const items = events.data?.items ?? [];
  const total = Number(events.data?.meta?.total ?? items.length);
  const categoryOptions = categories.data?.items ?? [];
  const hasFilters = Boolean(query.trim() || categoryId || scope === "upcoming");

  const reset = () => {
    setSearch("");
    setCategoryId("");
    setScope("upcoming");
    setLimit(PAGE_SIZE);
  };

  return (
    <div className="public-page discover">
      <section className="discover-hero">
        <p className="eyebrow">KYAU events calendar</p>
        <h1>Find your next event.</h1>
        <p className="lede">
          Seminars, workshops, tours and cultural programs — browse what is published and
          register in one place.
        </p>

        <div className="discover-search">
          <Icon name="search" size={18} />
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setLimit(PAGE_SIZE);
            }}
            placeholder="Search by title, venue or department"
            aria-label="Search events"
            autoComplete="off"
          />
          {search ? (
            <button type="button" onClick={() => setSearch("")} aria-label="Clear search">
              <Icon name="x" size={14} />
            </button>
          ) : null}
        </div>
      </section>

      <div className="discover-filters" role="group" aria-label="Filters">
        <div className="discover-chips">
          <button
            type="button"
            className={`dchip ${categoryId === "" ? "on" : ""}`.trim()}
            aria-pressed={categoryId === ""}
            onClick={() => {
              setCategoryId("");
              setLimit(PAGE_SIZE);
            }}
          >
            All
          </button>
          {categoryOptions.map((category) => (
            <button
              key={category.id}
              type="button"
              className={`dchip ${categoryId === category.id ? "on" : ""}`.trim()}
              aria-pressed={categoryId === category.id}
              onClick={() => {
                setCategoryId(category.id);
                setLimit(PAGE_SIZE);
              }}
            >
              {category.name}
            </button>
          ))}
        </div>

        <div className="discover-scope" role="group" aria-label="Date range">
          <button
            type="button"
            className={scope === "upcoming" ? "on" : undefined}
            aria-pressed={scope === "upcoming"}
            onClick={() => {
              setScope("upcoming");
              setLimit(PAGE_SIZE);
            }}
          >
            Upcoming
          </button>
          <button
            type="button"
            className={scope === "all" ? "on" : undefined}
            aria-pressed={scope === "all"}
            onClick={() => {
              setScope("all");
              setLimit(PAGE_SIZE);
            }}
          >
            All dates
          </button>
        </div>
      </div>

      <div className="discover-count" aria-live="polite">
        {events.isPending ? "Loading events…" : `${formatNumber(total)} event${total === 1 ? "" : "s"}`}
      </div>

      {events.error ? (
        <div className="card">
          <ErrorState error={events.error} onRetry={() => events.refetch()} />
        </div>
      ) : events.isPending ? (
        <div className="discover-grid">
          {Array.from({ length: 6 }).map((_, index) => (
            <div className="dcard dcard-skeleton" key={index}>
              <Skeleton style={{ height: 14, width: "35%" }} />
              <Skeleton style={{ height: 34, width: "55%" }} />
              <Skeleton style={{ height: 18, width: "90%" }} />
              <Skeleton style={{ height: 12, width: "60%" }} />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon="events"
          title="No events match"
          description={
            scope === "upcoming"
              ? "There are no upcoming events with these filters. Past events are still available."
              : "Try a different search or clear the category filter."
          }
          action={
            <div className="row g8 wrap">
              {scope === "upcoming" ? (
                <Button variant="secondary" size="s" onClick={() => setScope("all")}>
                  <Icon name="calendar" size={13} />
                  Show all dates
                </Button>
              ) : null}
              {hasFilters ? (
                <Button variant="ghost" size="s" onClick={reset}>
                  <Icon name="refresh" size={13} />
                  Reset filters
                </Button>
              ) : null}
            </div>
          }
        />
      ) : (
        <>
          <div className="discover-grid">
            {items.map((event) => (
              <EventCard event={event} key={event.id} />
            ))}
          </div>

          {items.length < total ? (
            <div className="discover-more">
              <Button
                variant="secondary"
                loading={events.isFetching}
                onClick={() => setLimit((current) => Math.min(100, current + PAGE_SIZE))}
              >
                Load more events
              </Button>
              <span className="t-cap muted">
                Showing {formatNumber(items.length)} of {formatNumber(total)}
              </span>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
