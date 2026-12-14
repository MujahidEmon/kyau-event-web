"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { SkeletonText } from "@/components/ui/skeleton";
import { formatDateTime } from "@/lib/format";

export function SessionsCard({
  query,
  draft,
  setDraft,
  onAdd,
  saving,
  editing,
  onEdit,
  canManage,
  onDelete,
}) {
  return (
    <Card>
      <div className="card-h">
        <div>
          <div className="t-card">Sessions</div>
          <div className="sub">Ordered programme items for this event.</div>
        </div>
      </div>
      {query.isPending ? (
        <SkeletonText lines={3} />
      ) : query.data?.length ? (
        <div className="col g6">
          {query.data.map((session) => (
            <div className="row between panel" key={session.id}>
              <div style={{ minWidth: 0 }}>
                <div className="t-sm strong">{session.title}</div>
                <div className="t-cap muted">
                  {formatDateTime(session.startAt)} → {formatDateTime(session.endAt)}
                  {session.venue ? ` · ${session.venue}` : ""}
                </div>
              </div>
              {canManage ? (
                <div className="row g6">
                  <button
                    type="button"
                    className="btn ghost s"
                    onClick={() => onEdit(session)}
                    aria-label={`Edit ${session.title}`}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn ghost s"
                    onClick={() => onDelete(session.id)}
                    aria-label={`Remove ${session.title}`}
                  >
                    Remove
                  </button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <p className="t-cap muted">No sessions yet.</p>
      )}

      {canManage ? (
        <div className="grid g-2 mt12">
          <Field label="Title" htmlFor="session-title">
            <Input
              id="session-title"
              value={draft.title}
              onChange={(changeEvent) =>
                setDraft((current) => ({ ...current, title: changeEvent.target.value }))
              }
              placeholder="Opening keynote"
            />
          </Field>
          <Field label="Room" htmlFor="session-venue">
            <Input
              id="session-venue"
              value={draft.venue}
              onChange={(changeEvent) =>
                setDraft((current) => ({ ...current, venue: changeEvent.target.value }))
              }
            />
          </Field>
          <Field label="Starts" htmlFor="session-start">
            <Input
              id="session-start"
              type="datetime-local"
              value={draft.startAt}
              onChange={(changeEvent) =>
                setDraft((current) => ({ ...current, startAt: changeEvent.target.value }))
              }
            />
          </Field>
          <Field label="Ends" htmlFor="session-end">
            <Input
              id="session-end"
              type="datetime-local"
              value={draft.endAt}
              onChange={(changeEvent) =>
                setDraft((current) => ({ ...current, endAt: changeEvent.target.value }))
              }
            />
          </Field>
          <div className="row" style={{ gridColumn: "1 / -1" }}>
            <Button
              size="s"
              variant="secondary"
              loading={saving}
              disabled={!draft.title || !draft.startAt || !draft.endAt}
              onClick={onAdd}
            >
              <Icon name="plus" size={13} />
              {editing ? "Save session" : "Add session"}
            </Button>
          </div>
        </div>
      ) : null}
    </Card>
  );
}
