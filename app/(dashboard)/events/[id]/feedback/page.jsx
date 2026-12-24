"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useState } from "react";
import { EventTabs } from "@/components/events/event-tabs";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Select, Switch } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { PermissionGate } from "@/components/ui/permission-gate";
import { SkeletonText } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { getEvent } from "@/lib/api/events";
import { getFeedbackForm, getFeedbackSummary, putFeedbackForm } from "@/lib/api/feedback";
import { useAuth, usePermissions } from "@/lib/auth-context";
import { describeError } from "@/lib/errors";
import { formatNumber, formatTitle } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

const QUESTION_TYPES = ["RATING", "TEXT", "SINGLE_CHOICE", "MULTI_CHOICE"];

function toDraft(form) {
  return {
    isEnabled: form?.isEnabled ?? false,
    questions: (form?.questions ?? []).map((question) => ({
      label: question.label ?? "",
      questionType: question.questionType ?? "RATING",
      isRequired: Boolean(question.isRequired),
      optionsText: Array.isArray(question.options) ? question.options.join(", ") : "",
      orderIndex: question.orderIndex ?? 0,
    })),
  };
}

export default function EventFeedbackPage() {
  return (
    <PermissionGate
      any={["feedback:read_summary", "event:update"]}
      title="Feedback tools are not available to you"
      description="Building feedback forms or reading summaries needs feedback access on the event."
    >
      <EventFeedbackContent />
    </PermissionGate>
  );
}

function EventFeedbackContent() {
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
  const canReadSummary = canForEvent("feedback:read_summary", eventId, departmentId);
  const canEdit = canForEvent("event:update", eventId, departmentId);

  const formQuery = useAuthedQuery({
    queryKey: queryKeys.feedbackForm(eventId),
    queryFn: () => getFeedbackForm(eventId),
    enabled: Boolean(eventId),
    retry: false,
  });

  const summary = useAuthedQuery({
    queryKey: queryKeys.feedbackSummary(eventId),
    queryFn: () => getFeedbackSummary(eventId),
    enabled: Boolean(eventId) && canReadSummary,
    retry: false,
  });

  const readOnly = !canEdit;

  return (
    <>
      <PageHeader
        title="Feedback"
        description="Results are anonymous: ratings, choices and comments are shown without names."
      />
      {eventId ? <EventTabs eventId={eventId} /> : null}

      <div className="split">
        <Card>
          <div className="card-h">
            <div>
              <div className="t-card">Feedback form</div>
              <div className="sub">
                Once someone has answered, you can only turn the form on or off.
              </div>
            </div>
          </div>
          {formQuery.isPending ? (
            <SkeletonText lines={5} />
          ) : formQuery.error ? (
            <ErrorState error={formQuery.error} onRetry={() => formQuery.refetch()} />
          ) : (
            <FeedbackBuilder
              key={formQuery.data ? "loaded" : "empty"}
              eventId={eventId}
              initial={toDraft(formQuery.data)}
              readOnly={readOnly}
              onSaved={() => {
                toast.ok("Feedback form saved");
                queryClient.invalidateQueries({ queryKey: queryKeys.feedbackForm(eventId) });
              }}
              onError={(message) => toast.error("Could not save", message)}
            />
          )}
        </Card>

        <Card>
          <div className="card-h">
            <div>
              <div className="t-card">Summary</div>
              <div className="sub">Anonymous; no participant names.</div>
            </div>
          </div>
          {!canReadSummary ? (
            <EmptyState
              icon="shield"
              title="Not available to you"
              description="Reading feedback summaries requires feedback:read_summary."
            />
          ) : summary.isPending ? (
            <SkeletonText lines={4} />
          ) : summary.error ? (
            <ErrorState error={summary.error} onRetry={() => summary.refetch()} />
          ) : !summary.data || Number(summary.data.submissions ?? 0) === 0 ? (
            <EmptyState
              icon="feedback"
              title="No feedback yet"
              description="Enable the form and collect submissions first."
            />
          ) : (
            <div className="col g3">
              <div className="kv">
                <span className="k">Submissions</span>
                <span className="v">{formatNumber(summary.data.submissions)}</span>
              </div>
              {(summary.data.questions ?? []).map((question) => (
                <div className="panel col g4" key={question.id ?? question.label}>
                  <div className="t-sm strong">{question.label}</div>
                  <div className="t-cap muted">
                    {formatTitle(question.questionType)} ·{" "}
                    {formatNumber(question.responses ?? 0)} responses
                  </div>
                  {question.average !== undefined && question.average !== null ? (
                    <div className="kv">
                      <span className="k">Average</span>
                      <span className="v">{question.average}</span>
                    </div>
                  ) : null}
                  {(question.comments ?? []).map((comment, index) => (
                    <p className="t-sm" style={{ margin: 0, whiteSpace: "pre-wrap" }} key={index}>
                      “{comment}”
                    </p>
                  ))}
                  {question.distribution ? (
                    <div className="row g6 wrap">
                      {Object.entries(question.distribution).map(([rating, count]) => (
                        <span className="tag" key={rating}>
                          {rating}★ · {formatNumber(count)}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  {question.counts ? (
                    <div className="row g6 wrap">
                      {Object.entries(question.counts).map(([option, count]) => (
                        <span className="tag" key={option}>
                          {option} · {formatNumber(count)}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}

function FeedbackBuilder({ eventId, initial, readOnly, onSaved, onError }) {
  const [draft, setDraft] = useState(initial);

  const save = useMutation({
    mutationFn: () =>
      putFeedbackForm(eventId, {
        isEnabled: draft.isEnabled,
        questions: draft.questions.map((question, index) => ({
          label: question.label.trim(),
          questionType: question.questionType,
          isRequired: Boolean(question.isRequired),
          orderIndex: index,
          ...(question.questionType === "SINGLE_CHOICE" || question.questionType === "MULTI_CHOICE"
            ? {
                options: question.optionsText
                  .split(",")
                  .map((option) => option.trim())
                  .filter(Boolean),
              }
            : {}),
        })),
      }),
    onSuccess: onSaved,
    onError: (mutationError) => onError(describeError(mutationError)),
  });

  const update = (index, patch) => {
    setDraft((current) => ({
      ...current,
      questions: current.questions.map((question, questionIndex) =>
        questionIndex === index ? { ...question, ...patch } : question,
      ),
    }));
  };

  const invalid =
    draft.questions.length === 0 ||
    draft.questions.some(
      (question) =>
        question.label.trim().length < 2 ||
        (["SINGLE_CHOICE", "MULTI_CHOICE"].includes(question.questionType) &&
          !question.optionsText.trim()),
    );

  return (
    <div className="col g12">
      <Switch
        id="feedback-enabled"
        label={draft.isEnabled ? "Feedback enabled" : "Feedback disabled"}
        description="Participants submit once per confirmed registration."
        checked={draft.isEnabled}
        disabled={readOnly}
        onChange={(changeEvent) =>
          setDraft((current) => ({ ...current, isEnabled: changeEvent.target.checked }))
        }
      />

      {draft.questions.length ? (
        draft.questions.map((question, index) => (
          <div className="panel col g8" key={index}>
            <div className="row between">
              <span className="t-cap muted">Question {index + 1}</span>
              {readOnly ? null : (
                <button
                  type="button"
                  className="btn ghost xs"
                  onClick={() =>
                    setDraft((current) => ({
                      ...current,
                      questions: current.questions.filter((_, i) => i !== index),
                    }))
                  }
                >
                  Remove
                </button>
              )}
            </div>
            <div className="grid g-2">
              <Field label="Label" htmlFor={`q-label-${index}`}>
                <Input
                  id={`q-label-${index}`}
                  value={question.label}
                  disabled={readOnly}
                  onChange={(changeEvent) => update(index, { label: changeEvent.target.value })}
                />
              </Field>
              <Field label="Type" htmlFor={`q-type-${index}`}>
                <Select
                  id={`q-type-${index}`}
                  value={question.questionType}
                  disabled={readOnly}
                  onChange={(changeEvent) =>
                    update(index, { questionType: changeEvent.target.value })
                  }
                >
                  {QUESTION_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type.replaceAll("_", " ")}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            {["SINGLE_CHOICE", "MULTI_CHOICE"].includes(question.questionType) ? (
              <Field label="Options" htmlFor={`q-options-${index}`} hint="Comma separated.">
                <Input
                  id={`q-options-${index}`}
                  value={question.optionsText}
                  disabled={readOnly}
                  onChange={(changeEvent) => update(index, { optionsText: changeEvent.target.value })}
                />
              </Field>
            ) : null}
            <Switch
              id={`q-required-${index}`}
              label="Required"
              checked={question.isRequired}
              disabled={readOnly}
              onChange={(changeEvent) => update(index, { isRequired: changeEvent.target.checked })}
            />
          </div>
        ))
      ) : (
        <p className="t-cap muted">No questions yet.</p>
      )}

      {readOnly ? null : (
        <div className="row g8">
          <Button
            variant="secondary"
            size="s"
            onClick={() =>
              setDraft((current) => ({
                ...current,
                questions: [
                  ...current.questions,
                  {
                    label: "",
                    questionType: "RATING",
                    isRequired: true,
                    optionsText: "",
                    orderIndex: current.questions.length,
                  },
                ],
              }))
            }
          >
            <Icon name="plus" size={13} />
            Add question
          </Button>
          <Button
            size="s"
            loading={save.isPending}
            disabled={invalid}
            onClick={() => save.mutate()}
          >
            Save form
          </Button>
        </div>
      )}
    </div>
  );
}
