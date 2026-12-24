import { api } from "../api";
import { listParams, unwrap, unwrapList } from "./helpers";

export async function listVenues(params = {}) {
  return unwrapList(await api.get("/venues", { params: listParams(params) }));
}

export async function getVenue(id) {
  return unwrap(await api.get(`/venues/${id}`));
}

export async function getVenueSchedule(id, params) {
  return unwrap(await api.get(`/venues/${id}/schedule`, { params }));
}

export async function checkAvailability(params) {
  return unwrap(await api.get("/venues/availability", { params }));
}

export async function createVenue(body) {
  return unwrap(await api.post("/venues", body));
}

export async function updateVenue(id, body) {
  return unwrap(await api.patch(`/venues/${id}`, body));
}

export async function deleteVenue(id) {
  await api.delete(`/venues/${id}`);
}

export async function listEventAllocations(eventId) {
  return unwrap(await api.get(`/events/${eventId}/allocations`));
}

export async function requestAllocation(eventId, body) {
  return unwrap(await api.post(`/events/${eventId}/allocations`, body));
}

export async function listAllocations(params = {}) {
  return unwrapList(await api.get("/venue-allocations", { params: listParams(params) }));
}

export async function approveAllocation(id, note) {
  return unwrap(await api.post(`/venue-allocations/${id}/approve`, note ? { note } : {}));
}

export async function rejectAllocation(id, note) {
  return unwrap(await api.post(`/venue-allocations/${id}/reject`, { note }));
}

export async function cancelAllocation(id, reason) {
  return unwrap(await api.post(`/venue-allocations/${id}/cancel`, reason ? { reason } : {}));
}
