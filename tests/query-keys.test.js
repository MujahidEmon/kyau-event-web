import { describe, expect, it } from "vitest";
import { queryKeys } from "@/lib/query-keys";

describe("queryKeys", () => {
  it("keeps every factory returning an array key", () => {
    const keys = [
      queryKeys.me,
      queryKeys.dashboard,
      queryKeys.departments({ page: 1 }),
      queryKeys.department("d1"),
      queryKeys.categories({ isActive: true }),
      queryKeys.users({ q: "a" }),
      queryKeys.user("u1"),
      queryKeys.userRoles("u1"),
      queryKeys.events("manage", { page: 2 }),
      queryKeys.event("e1"),
      queryKeys.eventHistory("e1", 2),
      queryKeys.sessions("e1"),
      queryKeys.speakers("e1"),
      queryKeys.assignments("e1"),
      queryKeys.registrations("e1", { status: "PENDING" }),
      queryKeys.myRegistrations({ page: 1 }),
      queryKeys.registration("r1"),
      queryKeys.registrationHistory("r1"),
      queryKeys.registrationCertificate("r1"),
      queryKeys.formFields("e1"),
      queryKeys.tour("e1"),
      queryKeys.paymentConfig("e1"),
      queryKeys.submissions("e1", {}),
      queryKeys.submission("s1"),
      queryKeys.submissionProof("s1"),
      queryKeys.submissionReviews("s1"),
      queryKeys.refunds("r1"),
      queryKeys.venues({}),
      queryKeys.venue("v1"),
      queryKeys.venueSchedule("v1"),
      queryKeys.allocations({}),
      queryKeys.eventAllocations("e1"),
      queryKeys.attendance("e1", {}),
      queryKeys.ticket("r1"),
      queryKeys.committees("e1"),
      queryKeys.committee("c1"),
      queryKeys.tasks("c1", {}),
      queryKeys.myCommittees,
      queryKeys.notifications({}),
      queryKeys.announcements("e1"),
      queryKeys.feedbackForm("e1"),
      queryKeys.feedbackSummary("e1"),
      queryKeys.certificateConfig("e1"),
      queryKeys.certificates("e1", {}),
      queryKeys.eventReport("e1", "summary"),
      queryKeys.participants("e1", {}),
      queryKeys.institutionSummary,
      queryKeys.departmentSummary("d1"),
    ];

    for (const key of keys) {
      expect(Array.isArray(key)).toBe(true);
      expect(key.length).toBeGreaterThan(0);
    }
  });

  it("nests event-scoped resources under one prefix", () => {
    expect(queryKeys.event("e1")[0]).toBe("event");
    expect(queryKeys.sessions("e1").slice(0, 2)).toEqual(["event", "e1"]);
    expect(queryKeys.speakers("e1").slice(0, 2)).toEqual(["event", "e1"]);
    expect(queryKeys.assignments("e1").slice(0, 2)).toEqual(["event", "e1"]);
    expect(queryKeys.formFields("e1").slice(0, 2)).toEqual(["event", "e1"]);
    expect(queryKeys.tour("e1").slice(0, 2)).toEqual(["event", "e1"]);
    expect(queryKeys.paymentConfig("e1").slice(0, 2)).toEqual(["event", "e1"]);
    expect(queryKeys.feedbackForm("e1").slice(0, 2)).toEqual(["event", "e1"]);
    expect(queryKeys.eventReport("e1", "summary").slice(0, 2)).toEqual(["event", "e1"]);
  });

  it("nests registration resources under one prefix", () => {
    expect(queryKeys.registration("r1")[0]).toBe("registration");
    expect(queryKeys.registrationHistory("r1").slice(0, 2)).toEqual(["registration", "r1"]);
    expect(queryKeys.registrationCertificate("r1").slice(0, 2)).toEqual(["registration", "r1"]);
    expect(queryKeys.refunds("r1").slice(0, 2)).toEqual(["registration", "r1"]);
  });

  it("carries server filters in the key", () => {
    expect(queryKeys.registrations("e1", { status: "PENDING" })).toEqual([
      "registrations",
      "e1",
      { status: "PENDING" },
    ]);
    expect(queryKeys.events("manage", { page: 2 })).toEqual(["events", "manage", { page: 2 }]);
    expect(queryKeys.attendance("e1", { page: 3 })).toEqual(["attendance", "e1", { page: 3 }]);
  });
});
