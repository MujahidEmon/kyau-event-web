import { api } from "../api";
import { listParams, unwrap, unwrapList } from "./helpers";

export async function listPublicEvents(params = {}) {
  return unwrapList(await api.get("/events", { params: listParams(params) }));
}

export async function listManagedEvents(params = {}) {
  return unwrapList(await api.get("/events/manage/list", { params: listParams(params) }));
}

export async function getEvent(id) {
  return unwrap(await api.get(`/events/${id}`));
}

export async function getStatusHistory(id, params = {}) {
  return unwrapList(await api.get(`/events/${id}/status-history`, { params: listParams(params) }));
}

export async function createEvent(body) {
  return unwrap(await api.post("/events", body));
}

export async function updateEvent(id, body) {
  return unwrap(await api.patch(`/events/${id}`, body));
}

export async function updateRegistrationWindow(id, body) {
  return unwrap(await api.patch(`/events/${id}/registration-window`, body));
}

export async function submitEvent(id) {
  return unwrap(await api.post(`/events/${id}/submit`));
}

export async function hodApproveEvent(id, note) {
  return unwrap(await api.post(`/events/${id}/hod-approve`, note ? { note } : {}));
}

export async function hodRejectEvent(id, reason) {
  return unwrap(await api.post(`/events/${id}/hod-reject`, { reason }));
}

export async function approveEvent(id, note) {
  return unwrap(await api.post(`/events/${id}/approve`, note ? { note } : {}));
}

export async function rejectEvent(id, reason) {
  return unwrap(await api.post(`/events/${id}/reject`, { reason }));
}

export async function publishEvent(id) {
  return unwrap(await api.post(`/events/${id}/publish`));
}

export async function cancelEvent(id, reason) {
  return unwrap(await api.post(`/events/${id}/cancel`, { reason }));
}

export async function completeEvent(id) {
  return unwrap(await api.post(`/events/${id}/complete`));
}

export async function archiveEvent(id) {
  return unwrap(await api.post(`/events/${id}/archive`));
}

export async function listSessions(eventId) {
  return unwrap(await api.get(`/events/${eventId}/sessions`));
}

export async function createSession(eventId, body) {
  return unwrap(await api.post(`/events/${eventId}/sessions`, body));
}

export async function updateSession(eventId, sessionId, body) {
  return unwrap(await api.patch(`/events/${eventId}/sessions/${sessionId}`, body));
}

export async function deleteSession(eventId, sessionId) {
  await api.delete(`/events/${eventId}/sessions/${sessionId}`);
}

export async function listSpeakers(eventId) {
  return unwrap(await api.get(`/events/${eventId}/speakers`));
}

export async function createSpeaker(eventId, body) {
  return unwrap(await api.post(`/events/${eventId}/speakers`, body));
}

export async function updateSpeaker(eventId, speakerId, body) {
  return unwrap(await api.patch(`/events/${eventId}/speakers/${speakerId}`, body));
}

export async function deleteSpeaker(eventId, speakerId) {
  await api.delete(`/events/${eventId}/speakers/${speakerId}`);
}

export async function listAssignments(eventId) {
  return unwrap(await api.get(`/events/${eventId}/assignments`));
}

export async function createAssignment(eventId, body) {
  return unwrap(await api.post(`/events/${eventId}/assignments`, body));
}

export async function deleteAssignment(eventId, assignmentId) {
  await api.delete(`/events/${eventId}/assignments/${assignmentId}`);
}

export async function listAssignableUsers(eventId, params = {}) {
  return unwrapList(
    await api.get(`/events/${eventId}/assignable-users`, { params: listParams(params) }),
  );
}
