import { api } from "../api";
import { listParams, unwrap, unwrapList } from "./helpers";

export async function listEventCommittees(eventId) {
  return unwrap(await api.get(`/events/${eventId}/committees`));
}

export async function createCommittee(eventId, body) {
  return unwrap(await api.post(`/events/${eventId}/committees`, body));
}

export async function getCommittee(id) {
  return unwrap(await api.get(`/committees/${id}`));
}

export async function updateCommittee(id, body) {
  return unwrap(await api.patch(`/committees/${id}`, body));
}

export async function deleteCommittee(id) {
  await api.delete(`/committees/${id}`);
}

export async function addCommitteeMember(id, body) {
  return unwrap(await api.post(`/committees/${id}/members`, body));
}

export async function removeCommitteeMember(id, userId) {
  await api.delete(`/committees/${id}/members/${userId}`);
}

export async function listTasks(committeeId, params = {}) {
  return unwrapList(
    await api.get(`/committees/${committeeId}/tasks`, { params: listParams(params) }),
  );
}

export async function createTask(committeeId, body) {
  return unwrap(await api.post(`/committees/${committeeId}/tasks`, body));
}

export async function updateTask(taskId, body) {
  return unwrap(await api.patch(`/tasks/${taskId}`, body));
}

export async function deleteTask(taskId) {
  await api.delete(`/tasks/${taskId}`);
}

export async function listMyCommittees() {
  return unwrap(await api.get("/committees/me"));
}
