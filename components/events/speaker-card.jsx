"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { SkeletonText } from "@/components/ui/skeleton";

export function SpeakersCard({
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
          <div className="t-card">Speakers</div>
          <div className="sub">Named speakers linked to this event.</div>
        </div>
      </div>
      {query.isPending ? (
        <SkeletonText lines={2} />
      ) : query.data?.length ? (
        <div className="col g6">
          {query.data.map((speaker) => (
            <div className="row between panel" key={speaker.id}>
              <div>
                <div className="t-sm strong">{speaker.name}</div>
                <div className="t-cap muted">
                  {[speaker.designation, speaker.organization].filter(Boolean).join(" · ") || "—"}
                </div>
              </div>
              {canManage ? (
                <div className="row g6">
                  <button
                    type="button"
                    className="btn ghost s"
                    onClick={() => onEdit(speaker)}
                    aria-label={`Edit ${speaker.name}`}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn ghost s"
                    onClick={() => onDelete(speaker.id)}
                    aria-label={`Remove ${speaker.name}`}
                  >
                    Remove
                  </button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <p className="t-cap muted">No speakers yet.</p>
      )}

      {canManage ? (
        <div className="grid g-3 mt12">
          <Field label="Name" htmlFor="speaker-name">
            <Input
              id="speaker-name"
              value={draft.name}
              onChange={(changeEvent) =>
                setDraft((current) => ({ ...current, name: changeEvent.target.value }))
              }
            />
          </Field>
          <Field label="Designation" htmlFor="speaker-designation">
            <Input
              id="speaker-designation"
              value={draft.designation}
              onChange={(changeEvent) =>
                setDraft((current) => ({ ...current, designation: changeEvent.target.value }))
              }
            />
          </Field>
          <Field label="Organization" htmlFor="speaker-organization">
            <Input
              id="speaker-organization"
              value={draft.organization}
              onChange={(changeEvent) =>
                setDraft((current) => ({ ...current, organization: changeEvent.target.value }))
              }
            />
          </Field>
          <div className="row" style={{ gridColumn: "1 / -1" }}>
            <Button
              size="s"
              variant="secondary"
              loading={saving}
              disabled={!draft.name.trim()}
              onClick={onAdd}
            >
              <Icon name="plus" size={13} />
              {editing ? "Save speaker" : "Add speaker"}
            </Button>
          </div>
        </div>
      ) : null}
    </Card>
  );
}
