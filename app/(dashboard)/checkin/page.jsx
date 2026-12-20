"use client";

import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { EventPicker } from "@/components/events/event-picker";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { EmptyState } from "@/components/ui/state";
import { PermissionGate } from "@/components/ui/permission-gate";
import { useToast } from "@/components/ui/toast";
import { checkIn } from "@/lib/api/attendance";
import { describeError, toApiError } from "@/lib/errors";
import { formatDateTime, formatEnum } from "@/lib/format";

const READER_ID = "kyau-qr-reader";

function cameraMessage(error) {
  const message = String(error?.message ?? error ?? "");
  if (/NotAllowed|Permission|denied/i.test(message)) {
    return "Camera permission was denied. Allow camera access, or paste the token.";
  }
  if (/NotFound|no camera|Requested device/i.test(message)) {
    return "No camera was found on this device. Paste the token instead.";
  }
  if (/NotReadable|in use|Could not start/i.test(message)) {
    return "The camera is already in use by another application.";
  }
  return "The camera could not start. Paste the token instead.";
}

function CheckinPageContent() {
  const toast = useToast();
  const [eventId, setEventId] = useState("");
  const [token, setToken] = useState("");
  const [result, setResult] = useState(null);
  const [failure, setFailure] = useState(null);
  const [scanState, setScanState] = useState("idle");
  const [cameraError, setCameraError] = useState(null);

  const scannerRef = useRef(null);
  const lastTokenRef = useRef("");
  const scanLockRef = useRef(false);

  const submit = useMutation({
    mutationFn: (value) => checkIn(eventId, value),
    onSuccess: (payload) => {
      setResult(payload);
      setFailure(null);
      toast.ok("Checked in");
    },
    onError: (mutationError) => {
      const apiError = toApiError(mutationError);
      setFailure({ code: apiError.code, message: describeError(mutationError) });
      setResult(null);
    },
  });

  const stopScan = async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    setScanState("idle");
    if (!scanner) return;
    try {
      await scanner.stop();
      scanner.clear();
    } catch {
      // The scanner is already stopped or was never fully started.
    }
  };

  const runCheckIn = (value) => {
    const trimmed = String(value ?? "").trim();
    if (!eventId) {
      toast.warn("Choose an event first");
      return;
    }
    if (!trimmed) return;
    if (scanLockRef.current) return;
    scanLockRef.current = true;
    lastTokenRef.current = trimmed;
    setToken(trimmed);
    submit.mutate(trimmed, {
      onSettled: () => {
        window.setTimeout(() => {
          scanLockRef.current = false;
          lastTokenRef.current = "";
        }, 1200);
      },
    });
  };

  const startScan = async () => {
    if (!eventId) {
      toast.warn("Choose an event first");
      return;
    }
    if (scannerRef.current) return;

    setCameraError(null);
    setScanState("starting");
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const scanner = new Html5Qrcode(READER_ID);
      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          if (scanLockRef.current) return;
          scanLockRef.current = true;
          stopScan().then(() => {
            scanLockRef.current = false;
            runCheckIn(decodedText);
          });
        },
        undefined,
      );
      setScanState("scanning");
    } catch (error) {
      scannerRef.current = null;
      setScanState("idle");
      const message = cameraMessage(error);
      setCameraError(message);
      toast.error("Camera unavailable", message);
    }
  };

  useEffect(
    () => () => {
      const scanner = scannerRef.current;
      scannerRef.current = null;
      if (scanner) {
        scanner.stop().then(() => scanner.clear()).catch(() => {});
      }
    },
    [],
  );

  return (
    <>
      <PageHeader
        title="Check-in"
        description="Scan an opaque ticket token. Check-in is atomic and scoped to the selected event."
        actions={
          <Link className="btn secondary" href="/attendance">
            <Icon name="scan" size={15} />
            Attendance roster
          </Link>
        }
      />

      <div className="split">
        <Card>
          <div className="card-h">
            <div>
              <div className="t-card">Scanner</div>
              <div className="sub">Camera or manual token entry.</div>
            </div>
          </div>

          <div className="col g12">
            <EventPicker
              value={eventId}
              onChange={(value) => {
                setEventId(value);
                setResult(null);
                setFailure(null);
                setCameraError(null);
              }}
              label="Event"
              hint="Only events assigned to you with check-in access are listed."
              anyPermissions={["attendance:checkin"]}
            />

            <div
              style={{
                position: "relative",
                borderRadius: 16,
                overflow: "hidden",
                background: "var(--sunken)",
                minHeight: 280,
              }}
            >
              <div id={READER_ID} style={{ width: "100%" }} />
              {scanState === "idle" ? (
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    display: "grid",
                    placeItems: "center",
                    textAlign: "center",
                    padding: 16,
                  }}
                >
                  <div>
                    <Icon name="scan" size={26} />
                    <p className="t-cap muted" style={{ marginTop: 6 }}>
                      Camera is off
                    </p>
                  </div>
                </div>
              ) : null}
              {scanState === "starting" ? (
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  <p className="t-cap muted">Starting camera…</p>
                </div>
              ) : null}
            </div>

            <div className="row g8 wrap">
              {scanState === "scanning" ? (
                <Button variant="secondary" onClick={stopScan}>
                  <Icon name="stop" size={14} />
                  Stop camera
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  onClick={startScan}
                  disabled={!eventId || scanState === "starting"}
                  loading={scanState === "starting"}
                >
                  <Icon name="scan" size={14} />
                  Start camera
                </Button>
              )}
              {cameraError ? (
                <span className="t-cap" style={{ color: "var(--bad-ink)" }}>
                  {cameraError}
                </span>
              ) : null}
            </div>

            <Field
              label="Ticket token"
              htmlFor="checkin-token"
              hint="Paste the token when the camera is unavailable."
            >
              <div className="row g8">
                <div className="input" style={{ flex: 1 }}>
                  <input
                    id="checkin-token"
                    value={token}
                    onChange={(changeEvent) => setToken(changeEvent.target.value)}
                    onKeyDown={(keyEvent) => {
                      if (keyEvent.key === "Enter") runCheckIn(token);
                    }}
                    placeholder="opaque ticket token"
                    className="mono"
                    autoComplete="off"
                  />
                </div>
                <Button
                  loading={submit.isPending}
                  disabled={!eventId || !token.trim()}
                  onClick={() => runCheckIn(token)}
                >
                  Check in
                </Button>
              </div>
            </Field>
          </div>
        </Card>

        <div className="col g16">
          <Card>
            <div className="card-h">
              <div>
                <div className="t-card">Result</div>
                <div className="sub">The most recent scan.</div>
              </div>
            </div>

            {failure ? (
              <div className="col g8" role="alert">
                <div className="banner bad">
                  <Icon name="alert" size={15} />
                  <span>{failure.message}</span>
                </div>
                <div className="kv">
                  <span className="k">Code</span>
                  <span className="v mono">{failure.code}</span>
                </div>
                <p className="t-cap muted">
                  Invalid, used, revoked, wrong-event, and closed-window tickets are reported
                  separately.
                </p>
              </div>
            ) : result ? (
              <div className="col g8" role="status" aria-live="polite">
                <div className="banner ok">
                  <Icon name="check" size={15} />
                  <span>Checked in</span>
                </div>
                <div className="kv">
                  <span className="k">Participant</span>
                  <span className="v">
                    {result.participantName ??
                      result.participant?.fullName ??
                      result.registration?.user?.fullName ??
                      "Participant"}
                  </span>
                </div>
                <div className="kv">
                  <span className="k">Method</span>
                  <span className="v">{formatEnum(result.method ?? "QR")}</span>
                </div>
                <div className="kv">
                  <span className="k">Time</span>
                  <span className="v">
                    {formatDateTime(result.checkedInAt ?? result.attendance?.checkedInAt)}
                  </span>
                </div>
                <Button variant="secondary" size="s" onClick={startScan}>
                  <Icon name="scan" size={13} />
                  Scan next
                </Button>
              </div>
            ) : (
              <EmptyState
                icon="qr"
                title="No scan yet"
                description="Scan a ticket or paste a token to see the result."
              />
            )}
          </Card>

          <Card>
            <div className="card-h">
              <div>
                <div className="t-card">Rules</div>
                <div className="sub">Server-enforced.</div>
              </div>
            </div>
            <div className="what">
              <div className="ln">
                <Icon name="shield" size={14} />
                <span>Only staff assigned to this event may check participants in.</span>
              </div>
              <div className="ln">
                <Icon name="clock" size={14} />
                <span>Check-in opens two hours before the start and closes at the end.</span>
              </div>
              <div className="ln">
                <Icon name="qr" size={14} />
                <span>Each ticket token can be used once. A second scan is refused.</span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

export default function CheckinPage() {
  return (
    <PermissionGate
      any={["attendance:checkin"]}
      title="Check-in is not available to you"
      description="QR check-in needs attendance:checkin on an assigned event. Manual check-in is on the event attendance page."
    >
      <CheckinPageContent />
    </PermissionGate>
  );
}
