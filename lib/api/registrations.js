import { api } from "../api";
import { listParams, unwrap, unwrapList } from "./helpers";

export async function listEventRegistrations(eventId, params = {}) {
  return unwrapList(
    await api.get(`/events/${eventId}/registrations`, { params: listParams(params) }),
  );
}

export async function listMyRegistrations(params = {}) {
  return unwrapList(await api.get("/registrations/me", { params: listParams(params) }));
}

export async function getRegistration(id) {
  return unwrap(await api.get(`/registrations/${id}`));
}

export async function getRegistrationHistory(id, params = {}) {
  return unwrapList(
    await api.get(`/registrations/${id}/status-history`, { params: listParams(params) }),
  );
}

export async function createRegistration(eventId, body, idempotencyKey) {
  return unwrap(
    await api.post(`/events/${eventId}/registrations`, body, {
      headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
    }),
  );
}

export async function cancelRegistration(id, reason) {
  return unwrap(await api.post(`/registrations/${id}/cancel`, reason ? { reason } : {}));
}

export async function approveRegistration(id) {
  return unwrap(await api.post(`/registrations/${id}/approve`));
}

export async function rejectRegistration(id, reason) {
  return unwrap(await api.post(`/registrations/${id}/reject`, { reason }));
}

export async function waitlistRegistration(id) {
  return unwrap(await api.post(`/registrations/${id}/waitlist`));
}

export async function listFormFields(eventId) {
  return unwrap(await api.get(`/events/${eventId}/registration-form-fields`));
}

export async function createFormField(eventId, body) {
  return unwrap(await api.post(`/events/${eventId}/registration-form-fields`, body));
}

export async function updateFormField(eventId, fieldId, body) {
  return unwrap(
    await api.patch(`/events/${eventId}/registration-form-fields/${fieldId}`, body),
  );
}

export async function deleteFormField(eventId, fieldId) {
  await api.delete(`/events/${eventId}/registration-form-fields/${fieldId}`);
}

export async function downloadParticipantsCsv(eventId, filters = {}) {
  const response = await api.get(`/events/${eventId}/reports/participants.csv`, {
    params: listParams({ limit: 100, ...filters }),
    responseType: "blob",
  });
  return {
    blob: response.data,
    truncated: response.headers["x-export-truncated"] === "true",
  };
}
