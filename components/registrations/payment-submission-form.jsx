"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { EmptyState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { uploadMedia } from "@/lib/api/media";
import { submitPayment } from "@/lib/api/payments";
import { describeError } from "@/lib/errors";
import {
  formatDateTime,
  formatEnum,
  formatMoney,
  fromDateTimeInput,
} from "@/lib/format";

export function PaymentSubmissionForm({ registration, config, onSubmitted }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const methods = (config.methods ?? []).filter((method) => method.isEnabled !== false);
  const firstMethod = methods[0];

  const [form, setForm] = useState({
    method: firstMethod?.method ?? "",
    amount: String(config.feeAmount ?? ""),
    senderAccount: "",
    reference: "",
    paidAt: "",
    note: "",
  });
  const [proofFile, setProofFile] = useState(null);
  const [proofMediaId, setProofMediaId] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const [idempotencyKey] = useState(() =>
    typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : undefined,
  );
  const [now] = useState(() => Date.now());

  const selectedAccount = methods.find((method) => method.method === form.method);
  const deadlinePassed = config.paymentDeadline
    ? new Date(config.paymentDeadline).getTime() < now
    : false;

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["registration", registration.id] });
    queryClient.invalidateQueries({ queryKey: ["registration", registration.id, "payments"] });
    queryClient.invalidateQueries({ queryKey: ["registrations", "me"] });
    queryClient.invalidateQueries({ queryKey: ["registrations"] });
    queryClient.invalidateQueries({ queryKey: ["payments"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const uploadProof = async (file) => {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const media = await uploadMedia(file, "PAYMENT_PROOF");
      setProofMediaId(media.id);
      setProofFile(file.name);
      toast.ok("Proof uploaded");
    } catch (uploadError) {
      setError(describeError(uploadError));
    } finally {
      setUploading(false);
    }
  };

  const submit = useMutation({
    mutationFn: () =>
      submitPayment(
        registration.id,
        {
          method: form.method,
          amount: Number(form.amount),
          ...(form.senderAccount.trim() ? { senderAccount: form.senderAccount.trim() } : {}),
          ...(selectedAccount?.receiverAccount
            ? { receiverAccount: selectedAccount.receiverAccount }
            : {}),
          reference: form.reference.trim(),
          ...(form.paidAt ? { paidAt: fromDateTimeInput(form.paidAt) } : {}),
          ...(proofMediaId ? { proofMediaId } : {}),
          ...(form.note.trim() ? { note: form.note.trim() } : {}),
        },
        idempotencyKey,
      ),
    onSuccess: () => {
      toast.ok("Payment submitted", "A verifier will review your submission.");
      onSubmitted?.();
      refresh();
    },
    onError: (mutationError) => setError(describeError(mutationError)),
  });

  const missingProof = config.proofRequired && !proofMediaId;
  const disabled =
    !form.method ||
    !form.reference.trim() ||
    Number(form.amount) <= 0 ||
    missingProof ||
    uploading ||
    submit.isPending ||
    deadlinePassed;

  return (
    <Card>
      <div className="card-h">
        <div>
          <div className="t-card">Submit payment</div>
          <div className="sub">
            Manual MFS/bank transfer. A human verifier approves the submitted reference.
          </div>
        </div>
        <StatusBadge status={registration.paymentStatus} />
      </div>

      <div className="col g12">
        {error ? (
          <div className="banner bad" role="alert">
            <Icon name="alert" size={15} />
            <span>{error}</span>
          </div>
        ) : null}
        {deadlinePassed ? (
          <div className="banner warn">
            <Icon name="clock" size={15} />
            <span>The payment window has closed. Contact the organizer if this is unexpected.</span>
          </div>
        ) : null}

        <div className="grid g-2">
          <div className="kv">
            <span className="k">Fee</span>
            <span className="v">{formatMoney(config.feeAmount)}</span>
          </div>
          <div className="kv">
            <span className="k">Deadline</span>
            <span className="v">
              {config.paymentDeadline ? formatDateTime(config.paymentDeadline) : "Before event start"}
            </span>
          </div>
        </div>

        {config.instructions ? (
          <div className="panel">
            <div className="t-cap muted">Instructions</div>
            <div className="t-sm">{config.instructions}</div>
          </div>
        ) : null}

        {methods.length === 0 ? (
          <EmptyState
            icon="wallet"
            title="No payment methods configured"
            description="Contact the organizer to set up a receiver method before submitting payment."
          />
        ) : (
          <>
            <div className="grid g-2">
              <Field label="Payment method" htmlFor="pay-method" required>
                <Select
                  id="pay-method"
                  value={form.method}
                  onChange={(changeEvent) =>
                    setForm((current) => ({ ...current, method: changeEvent.target.value }))
                  }
                >
                  {methods.map((method) => (
                    <option key={method.method} value={method.method}>
                      {formatEnum(method.method)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field
                label="Amount sent (BDT)"
                htmlFor="pay-amount"
                required
                hint="Must equal the event fee exactly."
              >
                <Input
                  id="pay-amount"
                  type="number"
                  min={1}
                  value={form.amount}
                  onChange={(changeEvent) =>
                    setForm((current) => ({ ...current, amount: changeEvent.target.value }))
                  }
                />
              </Field>
            </div>

            {selectedAccount ? (
              <div className="panel">
                <div className="kv">
                  <span className="k">Send to</span>
                  <span className="v mono">{selectedAccount.receiverAccount}</span>
                </div>
                {selectedAccount.accountType ? (
                  <div className="kv">
                    <span className="k">Account type</span>
                    <span className="v">{formatEnum(selectedAccount.accountType)}</span>
                  </div>
                ) : null}
                {selectedAccount.instructions ? (
                  <div className="t-cap muted" style={{ marginTop: 6 }}>
                    {selectedAccount.instructions}
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="grid g-2">
              <Field label="Sender account / number" htmlFor="pay-sender">
                <Input
                  id="pay-sender"
                  value={form.senderAccount}
                  onChange={(changeEvent) =>
                    setForm((current) => ({ ...current, senderAccount: changeEvent.target.value }))
                  }
                  placeholder="017XXXXXXXX"
                />
              </Field>
              <Field
                label="Transaction reference (TrxID)"
                htmlFor="pay-reference"
                required
                hint="bKash/Nagad/Rocket TrxID or bank reference."
              >
                <Input
                  id="pay-reference"
                  value={form.reference}
                  onChange={(changeEvent) =>
                    setForm((current) => ({ ...current, reference: changeEvent.target.value }))
                  }
                  className="mono"
                  autoComplete="off"
                />
              </Field>
            </div>

            <div className="grid g-2">
              <Field label="Payment date/time" htmlFor="pay-paid-at">
                <Input
                  id="pay-paid-at"
                  type="datetime-local"
                  value={form.paidAt}
                  onChange={(changeEvent) =>
                    setForm((current) => ({ ...current, paidAt: changeEvent.target.value }))
                  }
                />
              </Field>
              <Field
                label="Proof file"
                htmlFor="pay-proof"
                required={config.proofRequired}
                hint="JPEG, PNG, WebP or PDF · up to 5 MB."
              >
                <div className="col g6">
                  <input
                    id="pay-proof"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    className="sr-only"
                    onChange={(changeEvent) => uploadProof(changeEvent.target.files?.[0])}
                  />
                  <div className="row g8 wrap">
                    <label className="btn secondary sm" htmlFor="pay-proof">
                      <Icon name="upload" size={13} />
                      {proofFile ? "Replace proof" : "Choose proof"}
                    </label>
                    {uploading ? (
                      <span className="t-cap muted">Uploading…</span>
                    ) : proofFile ? (
                      <span className="t-cap">
                        <Icon name="check" size={12} /> {proofFile}
                      </span>
                    ) : null}
                  </div>
                </div>
              </Field>
            </div>

            <Field label="Note (optional)" htmlFor="pay-note">
              <Textarea
                id="pay-note"
                rows={2}
                value={form.note}
                onChange={(changeEvent) =>
                  setForm((current) => ({ ...current, note: changeEvent.target.value }))
                }
              />
            </Field>

            <div className="row g8 wrap">
              <Button disabled={disabled} loading={submit.isPending} onClick={() => submit.mutate()}>
                <Icon name="send" size={15} />
                Submit payment
              </Button>
              {config.proofRequired && !proofMediaId ? (
                <span className="t-cap muted">Upload the proof file before submitting.</span>
              ) : null}
            </div>
          </>
        )}
      </div>
    </Card>
  );
}
