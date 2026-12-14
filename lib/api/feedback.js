import { api } from "../api";
import { unwrap } from "./helpers";

export async function getFeedbackForm(eventId) {
  return unwrap(await api.get(`/events/${eventId}/feedback-form`));
}

export async function putFeedbackForm(eventId, body) {
  return unwrap(await api.put(`/events/${eventId}/feedback-form`, body));
}

export async function submitFeedback(eventId, body) {
  return unwrap(await api.post(`/events/${eventId}/feedback`, body));
}

export async function getFeedbackSummary(eventId) {
  return unwrap(await api.get(`/events/${eventId}/feedback/summary`));
}
