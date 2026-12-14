"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { listRefunds, recordRefund } from "@/lib/api/payments";
import { usePermissions } from "@/lib/auth-context";
import { describeError } from "@/lib/errors";
import { formatDate, formatMoney } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

const EMPTY = { amount: "", reason: "" };

export function RefundPanel({ registrationId }) {
  const { can } = usePermissions();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(EMPTY);
  const [formError, setFormError] = useState(null);

  const { data, isPending, error, refetch } = useAuthedQuery({
    queryKey: queryKeys.refunds(registrationId),
    queryFn: () => listRefunds(registrationId),
    enabled: Boolean(registrationId),
  });

  const refunds = Array.isArray(data) ? data : data?.items ?? [];

  const record = useMutation({
    mutationFn: () =>
      recordRefund(registrationId, {
        amount: Number(draft.amount),
        reason: draft.reason.trim(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.refunds(registrationId) });
      setOpen(false);
      setDraft(EMPTY);
      setFormError(null);
      toast.ok("Refund recorded", "Record-only: no money is moved by this system.");
    },
    onError: (mutationError) => setFormError(describeError(mutationError)),
  });

  return (
    <Card>
      <CardHeader
        title="Refunds"
        description="Record-only. The university returns the money outside this system; nothing is auto-refunded."
        action={
          can("payment:record_refund") ? (
            <Button variant="secondary" size="s" onClick={() => setOpen(true)}>
              <Icon name="undo" size={14} />
              Record refund
            </Button>
          ) : null
        }
      />

      {isPending ? (
        <div className="skel" style={{ height: 44 }} aria-hidden="true" />
      ) : error ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : refunds.length === 0 ? (
        <EmptyState
          icon="wallet"
          title="No refunds recorded"
          description="Only a Super Admin can record a refund, and it never moves money."
        />
      ) : (
        <div className="col g1">
          {refunds.map((refund) => (
            <div className="landing-event" key={refund.id}>
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="t-sm strong">{formatMoney(refund.amount)}</div>
                <div className="sub">{refund.reason}</div>
              </div>
              <div className="t-cap muted" style={{ whiteSpace: "nowrap" }}>
                {formatDate(refund.createdAt)}
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog
        open={open}
        onClose={() => {
          setOpen(false);
          setFormError(null);
        }}
        title="Record a refund"
        description="Records the refund on the registration. The money is returned outside this system."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!draft.amount || Number(draft.amount) <= 0) {
                  return setFormError("Enter the refunded amount.");
                }
                if (draft.reason.trim().length < 3) {
                  return setFormError("Give a reason (3+ characters).");
                }
                record.mutate();
              }}
              loading={record.isPending}
            >
              Record refund
            </Button>
          </>
        }
      >
        {formError ? (
          <div className="banner bad" role="alert">
            {formError}
          </div>
        ) : null}

        <div className="banner info">
          <Icon name="info" size={15} />
          <span>Record-only: this does not send money back. Complete the transfer separately.</span>
        </div>

        <Field label="Amount (BDT)" htmlFor="refund-amount">
          <Input
            id="refund-amount"
            type="number"
            min="1"
            step="0.01"
            value={draft.amount}
            onChange={(event) =>
              setDraft((current) => ({ ...current, amount: event.target.value }))
            }
          />
        </Field>

        <Field label="Reason" htmlFor="refund-reason" hint="3–500 characters.">
          <Textarea
            id="refund-reason"
            rows={3}
            value={draft.reason}
            onChange={(event) =>
              setDraft((current) => ({ ...current, reason: event.target.value }))
            }
          />
        </Field>
      </Dialog>
    </Card>
  );
}
