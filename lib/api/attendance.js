import { api } from "../api";
import { listParams, unwrap, unwrapList } from "./helpers";

export async function getTicket(registrationId) {
  return unwrap(await api.get(`/registrations/${registrationId}/ticket`));
}

export async function reissueTicket(ticketId) {
  return unwrap(await api.post(`/tickets/${ticketId}/reissue`));
}

export async function sendTicketEmail(registrationId) {
  return unwrap(await api.post(`/registrations/${registrationId}/ticket/email`));
}

export async function previewTicketEmail(registrationId) {
  return unwrap(await api.get(`/registrations/${registrationId}/ticket/email/preview`));
}

export async function checkIn(eventId, token) {
  return unwrap(await api.post(`/events/${eventId}/attendance/check-in`, { token }));
}

export async function manualCheckIn(eventId, body) {
  return unwrap(await api.post(`/events/${eventId}/attendance/manual`, body));
}

export async function listAttendance(eventId, params = {}) {
  return unwrapList(
    await api.get(`/events/${eventId}/attendance`, { params: listParams(params) }),
  );
}

export async function lookupAttendanceParticipants(eventId, params = {}) {
  return unwrap(await api.get(`/events/${eventId}/attendance/lookup`, { params }));
}

export async function correctAttendance(attendanceId, body) {
  return unwrap(await api.post(`/attendance/${attendanceId}/corrections`, body));
}
