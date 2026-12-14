import { api } from "../api";
import { listParams, unwrap, unwrapList } from "./helpers";

export async function getTicket(registrationId) {
  return unwrap(await api.get(`/registrations/${registrationId}/ticket`));
}

export async function reissueTicket(ticketId) {
  return unwrap(await api.post(`/tickets/${ticketId}/reissue`));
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

export async function correctAttendance(attendanceId, body) {
  return unwrap(await api.post(`/attendance/${attendanceId}/corrections`, body));
}

export async function listMyAttendance() {
  return unwrap(await api.get("/attendance/me"));
}
