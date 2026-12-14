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
import { SkeletonText } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { getFeedbackForm, getFeedbackSummary, putFeedbackForm } from "@/lib/api/feedback";
import { usePermissions } from "@/lib/auth-context";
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
  const params = useParams();
  const eventId = params?.id;
  const { can } = usePermissions();
  const toast = useToast();
  const queryClient = useQueryClient();

  const formQuery = useAuthedQuery({
    queryKey: queryKeys.feedbackForm(eventId),
    queryFn: () => getFeedbackForm(eventId),
    enabled: Boolean(eventId),
    retry: false,
  });

  const summary = useAuthedQuery({
    queryKey: queryKeys.feedbackSummary(eventId),
    queryFn: () => getFeedbackSummary(eventId),
    enabled: Boolean(eventId) && can("feedback:read_summary"),
    retry: false,
  });

  const readOnly = !can("event:update");

  return (
    <>
      <PageHeader
        title="Feedback"
        description="Aggregate-only summaries. Text answers are counted, never shown verbatim."
      />
      {eventId ? <EventTabs eventId={eventId} /> : null}

      <div className="split">
        <Card>
          <div className="card-h">
            <div>
              <div className="t-card">Feedback form</div>
              <div className="sub">
                Locked once submissions exist (<span className="mono">409</span>).
              </div>
            </div>
          </div>
          {formQuery.isPending ? (
            <SkeletonText lines={5} />
          ) : formQuery.error && formQuery.error.status !== 404 ? (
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
              <div className="sub">Aggregates only; no participant identities.</div>
            </div>
          </div>
          {!can("feedback:read_summary") ? (
            <EmptyState
              icon="shield"
              title="Not available to you"
              description="Reading feedback summaries requires feedback:read_summary."
            />
          ) : summary.isPending ? (
            <SkeletonText lines={4} />
          ) : summary.error?.status === 404 ? (
            <EmptyState
              icon="feedback"
              title="No summary yet"
              description="Enable the form and collect submissions first."
            />
          ) : summary.error ? (
            <ErrorState error={summary.error} onRetry={() => summary.refetch()} />
          ) : (
            <div className="col g2">
              {Object.entries(summary.data ?? {}).map(([key, value]) =>
                value === null || ["string", "number", "boolean"].includes(typeof value) ? (
                  <div className="kv" key={key}>
                    <span className="k">{formatTitle(key)}</span>
                    <span className="v">
                      {typeof value === "number" ? formatNumber(value) : String(value)}
                    </span>
                  </div>
                ) : Array.isArray(value) ? (
                  <div className="kv" key={key}>
                    <span className="k">{formatTitle(key)}</span>
                    <span className="v">
                      {formatNumber(value.length)} recorded
                      <span className="t-cap muted"> · counts only</span>
                    </span>
                  </div>
                ) : null,
              )}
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
