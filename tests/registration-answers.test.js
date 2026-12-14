import { describe, expect, it } from "vitest";
import {
  buildRegistrationPayload,
  isFieldAnswered,
  missingRequiredFields,
} from "@/lib/registration-answers";

const fields = [
  { id: "f-text", fieldType: "TEXT", isRequired: true },
  { id: "f-select", fieldType: "SELECT", isRequired: false },
  { id: "f-multi", fieldType: "MULTISELECT", isRequired: false },
  { id: "f-check", fieldType: "CHECKBOX", isRequired: true },
  { id: "f-file", fieldType: "FILE", isRequired: false },
];

describe("registration answers", () => {
  it("checks required answers by field type", () => {
    expect(isFieldAnswered(fields[0], { "f-text": "  " })).toBe(false);
    expect(isFieldAnswered(fields[0], { "f-text": "Ayesha" })).toBe(true);
    expect(isFieldAnswered(fields[2], { "f-multi": [] })).toBe(false);
    expect(isFieldAnswered(fields[2], { "f-multi": ["CSE"] })).toBe(true);
    expect(isFieldAnswered(fields[3], { "f-check": false })).toBe(false);
    expect(isFieldAnswered(fields[3], { "f-check": true })).toBe(true);
    expect(isFieldAnswered(fields[4], { "f-file": "media-id" })).toBe(true);
  });

  it("lists only missing required fields", () => {
    const missing = missingRequiredFields(fields, {
      "f-text": "Ayesha",
      "f-check": false,
    });
    expect(missing.map((field) => field.id)).toEqual(["f-check"]);
  });

  it("builds the documented payload", () => {
    const payload = buildRegistrationPayload(
      fields,
      {
        "f-text": " Ayesha ",
        "f-select": "",
        "f-multi": ["CSE", "EEE"],
        "f-check": true,
        "f-file": "media-id",
      },
      ["media-id"],
    );

    expect(payload).toEqual({
      answers: [
        { formFieldId: "f-text", value: "Ayesha" },
        { formFieldId: "f-multi", valueJson: ["CSE", "EEE"] },
        { formFieldId: "f-check", value: "true" },
      ],
      documentMediaIds: ["media-id"],
    });
  });

  it("omits blank optional values but keeps an unchecked checkbox", () => {
    const payload = buildRegistrationPayload(fields, {
      "f-text": "",
      "f-check": false,
    });
    expect(payload.answers).toEqual([{ formFieldId: "f-check", value: "false" }]);
  });
});
