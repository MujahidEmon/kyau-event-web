import { api } from "../api";
import { listParams, unwrap, unwrapList } from "./helpers";

export async function listNotifications(params = {}) {
  return unwrapList(await api.get("/notifications", { params: listParams(params) }));
}

export async function markNotificationRead(id) {
  return unwrap(await api.patch(`/notifications/${id}/read`));
}

export async function markAllNotificationsRead() {
  await api.post("/notifications/read-all");
}

export async function listAnnouncements(eventId) {
  return unwrap(await api.get(`/events/${eventId}/announcements`));
}

export async function postAnnouncement(eventId, body) {
  return unwrap(await api.post(`/events/${eventId}/announcements`, body));
}
