import { api } from "../api";
import { listParams, unwrap, unwrapList } from "./helpers";

export async function getPaymentConfig(eventId) {
  return unwrap(await api.get(`/events/${eventId}/payment-config`));
}

export async function putPaymentConfig(eventId, body) {
  return unwrap(await api.put(`/events/${eventId}/payment-config`, body));
}

export async function upsertMethodAccount(eventId, body) {
  return unwrap(await api.post(`/events/${eventId}/payment-config/method-accounts`, body));
}

export async function deleteMethodAccount(configId, accountId) {
  await api.delete(`/payment-configs/${configId}/method-accounts/${accountId}`);
}

export async function listEventSubmissions(eventId, params = {}) {
  return unwrapList(
    await api.get(`/events/${eventId}/payment-submissions`, { params: listParams(params) }),
  );
}

export async function submitPayment(registrationId, body, idempotencyKey) {
  return unwrap(
    await api.post(`/registrations/${registrationId}/payments`, body, {
      headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
    }),
  );
}

export async function listRegistrationPayments(registrationId) {
  return unwrap(await api.get(`/registrations/${registrationId}/payments`));
}

export async function getSubmission(id) {
  return unwrap(await api.get(`/payment-submissions/${id}`));
}

export async function getProof(id) {
  return unwrap(await api.get(`/payment-submissions/${id}/proof`));
}

export async function verifySubmission(id, note, { approvePending = false } = {}) {
  const body = {};
  if (note) body.note = note;
  if (approvePending) body.approvePending = true;
  return unwrap(await api.post(`/payment-submissions/${id}/verify`, body));
}

export async function bulkVerifySubmissions(eventId, body) {
  return unwrap(await api.post(`/events/${eventId}/payment-submissions/bulk-verify`, body));
}

export async function rejectSubmission(id, reason) {
  return unwrap(await api.post(`/payment-submissions/${id}/reject`, { reason }));
}

export async function requestResubmission(id, reason) {
  return unwrap(await api.post(`/payment-submissions/${id}/request-resubmission`, { reason }));
}

export async function addSubmissionNote(id, note) {
  return unwrap(await api.post(`/payment-submissions/${id}/notes`, { note }));
}

export async function markUnderReview(id) {
  return unwrap(await api.post(`/payment-submissions/${id}/under-review`));
}

export async function listReviews(id) {
  return unwrap(await api.get(`/payment-submissions/${id}/reviews`));
}
