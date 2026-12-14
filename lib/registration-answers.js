/**
 * Registration answers are keyed by form-field id. This module keeps the
 * create-registration payload (documented in the live OpenAPI:
 * `{ answers: [{ formFieldId, value, valueJson }], documentMediaIds }`) and the
 * required-field checks out of the component.
 */
export function isFieldAnswered(field, values) {
  const value = values[field.id];

  switch (field.fieldType) {
    case "MULTISELECT":
      return Array.isArray(value) && value.length > 0;
    case "CHECKBOX":
      return value === true;
    case "FILE":
      return Boolean(value);
    default:
      return typeof value === "string" && value.trim().length > 0;
  }
}

export function missingRequiredFields(fields, values) {
  return fields.filter((field) => field.isRequired && !isFieldAnswered(field, values));
}

export function buildRegistrationPayload(fields, values, documentMediaIds = []) {
  const answers = [];

  for (const field of fields) {
    const value = values[field.id];

    if (field.fieldType === "FILE") continue;

    if (field.fieldType === "MULTISELECT") {
      if (Array.isArray(value) && value.length) {
        answers.push({ formFieldId: field.id, valueJson: value });
      }
      continue;
    }

    if (field.fieldType === "CHECKBOX") {
      answers.push({ formFieldId: field.id, value: value ? "true" : "false" });
      continue;
    }

    if (value === null || value === undefined || value === "") continue;
    answers.push({ formFieldId: field.id, value: String(value).trim() });
  }

  return { answers, documentMediaIds };
}
