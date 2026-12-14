import { api } from "../api";
import { unwrap } from "./helpers";

export async function getTour(eventId) {
  return unwrap(await api.get(`/events/${eventId}/tour`));
}

export async function putTour(eventId, body) {
  return unwrap(await api.put(`/events/${eventId}/tour`, body));
}

export async function addItineraryItem(eventId, body) {
  return unwrap(await api.post(`/events/${eventId}/tour/itinerary`, body));
}

export async function deleteItineraryItem(eventId, itemId) {
  await api.delete(`/events/${eventId}/tour/itinerary/${itemId}`);
}

export async function addTourGroup(eventId, body) {
  return unwrap(await api.post(`/events/${eventId}/tour/groups`, body));
}

export async function deleteTourGroup(eventId, groupId) {
  await api.delete(`/events/${eventId}/tour/groups/${groupId}`);
}
