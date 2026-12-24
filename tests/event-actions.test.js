import { describe, expect, it } from "vitest";
import {
  EVENT_ACTION_DENIED,
  EVENT_ARCHIVABLE_STATUSES,
  EVENT_CANCELLABLE_STATUSES,
  EVENT_EDITABLE_STATUSES,
  eventActions,
} from "@/lib/event-actions";

const allow = () => true;
const deny = () => false;
const only = (...keys) => (key) => keys.includes(key);

const NOW = Date.parse("2026-12-14T12:00:00Z");

function event(status, endAt = "2026-12-01T12:00:00Z") {
  return { status, endAt };
}

describe("eventActions", () => {
  it("denies everything without an event or a checker", () => {
    expect(eventActions(null, allow)).toEqual(EVENT_ACTION_DENIED);
    expect(eventActions(event("DRAFT"), null)).toEqual(EVENT_ACTION_DENIED);
  });

  it("requires the exact permission for each transition", () => {
    const draft = eventActions(event("DRAFT"), only("event:update"));
    expect(draft.edit).toBe(true);
    expect(draft.submit).toBe(false);

    const submitted = eventActions(event("SUBMITTED"), only("event:submit"));
    expect(submitted.submit).toBe(false);
    expect(submitted.approve).toBe(false);
    expect(submitted.reject).toBe(false);
    expect(submitted.cancel).toBe(false);

    const cancellable = eventActions(event("SUBMITTED"), only("event:cancel"));
    expect(cancellable.submit).toBe(false);
    expect(cancellable.cancel).toBe(true);

    const rejected = eventActions(event("REJECTED"), only("event:submit"));
    expect(rejected.submit).toBe(true);
    expect(rejected.edit).toBe(false);
  });

  it("only offers editing while the API accepts PATCH", () => {
    for (const status of EVENT_EDITABLE_STATUSES) {
      expect(eventActions(event(status), only("event:update")).edit).toBe(true);
    }
    for (const status of ["SUBMITTED", "COMPLETED", "CANCELLED", "ARCHIVED"]) {
      expect(eventActions(event(status), only("event:update")).edit).toBe(false);
    }
  });

  it("only offers cancellation from the documented statuses", () => {
    for (const status of EVENT_CANCELLABLE_STATUSES) {
      expect(eventActions(event(status), only("event:cancel")).cancel).toBe(true);
    }
    for (const status of ["COMPLETED", "ARCHIVED", "REJECTED"]) {
      expect(eventActions(event(status), only("event:cancel")).cancel).toBe(false);
    }
  });

  it("only offers archiving from COMPLETED or CANCELLED", () => {
    for (const status of EVENT_ARCHIVABLE_STATUSES) {
      expect(eventActions(event(status), only("event:archive")).archive).toBe(true);
    }
    expect(eventActions(event("PUBLISHED"), only("event:archive")).archive).toBe(false);
  });

  it("does not offer completion before the event ends", () => {
    const before = eventActions(event("PUBLISHED", "2026-12-20T00:00:00Z"), allow, NOW);
    expect(before.complete).toBe(false);

    const during = eventActions(event("PUBLISHED", "2026-12-14T11:59:59Z"), allow, NOW);
    expect(during.complete).toBe(true);

    const missingEnd = eventActions({ status: "PUBLISHED" }, allow, NOW);
    expect(missingEnd.complete).toBe(false);
  });

  it("offers publish only for legacy APPROVED events with event:publish", () => {
    expect(eventActions(event("APPROVED"), only("event:publish")).publish).toBe(true);
    expect(eventActions(event("APPROVED"), deny).publish).toBe(false);
    expect(eventActions(event("SUBMITTED"), allow).publish).toBe(false);
    expect(eventActions(event("PENDING_SUPER_ADMIN_APPROVAL"), allow).publish).toBe(false);
  });

  it("offers the registration window only while PUBLISHED", () => {
    expect(eventActions(event("PUBLISHED"), only("event:update")).registrationWindow).toBe(true);
    expect(eventActions(event("DRAFT"), only("event:update")).registrationWindow).toBe(false);
  });

  it("splits HOD and final approval stages", () => {
    const hodPending = event("PENDING_HOD_APPROVAL");
    const hod = eventActions(hodPending, only("event:hod_approve", "event:hod_reject"));
    expect(hod.hodApprove).toBe(true);
    expect(hod.hodReject).toBe(true);
    expect(hod.approve).toBe(false);

    const finalPending = event("PENDING_SUPER_ADMIN_APPROVAL");
    const final = eventActions(finalPending, only("event:approve", "event:reject"));
    expect(final.approve).toBe(true);
    expect(final.reject).toBe(true);
    expect(final.hodApprove).toBe(false);
  });

  it("hides approval actions from the event creator", () => {
    const pending = {
      status: "PENDING_SUPER_ADMIN_APPROVAL",
      endAt: "2026-12-01T12:00:00Z",
      createdById: "creator-1",
    };
    const own = eventActions(pending, only("event:approve", "event:reject"), NOW, "creator-1");
    expect(own.approve).toBe(false);
    expect(own.reject).toBe(false);

    const other = eventActions(pending, only("event:approve"), NOW, "reviewer-1");
    expect(other.approve).toBe(true);
  });
});
