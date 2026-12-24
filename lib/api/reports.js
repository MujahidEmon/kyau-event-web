import { api } from "../api";
import { listParams, unwrap, unwrapList } from "./helpers";

export async function getInstitutionDashboard() {
  return unwrap(await api.get("/dashboard/institution"));
}

export async function getDepartmentDashboard(departmentId) {
  return unwrap(await api.get(`/dashboard/departments/${departmentId}`));
}

export async function getDepartmentSummary(departmentId) {
  return unwrap(await api.get(`/reports/departments/${departmentId}/summary`));
}

export async function getInstitutionSummary() {
  return unwrap(await api.get("/reports/institution/summary"));
}

export async function getEventReport(eventId, kind) {
  return unwrap(await api.get(`/events/${eventId}/reports/${kind}`));
}

export async function listParticipants(eventId, params = {}) {
  return unwrapList(
    await api.get(`/events/${eventId}/reports/participants`, {
      params: listParams(params),
    }),
  );
}

export async function downloadReportPdf(eventId, kind) {
  const response = await api.get(`/events/${eventId}/reports/${kind}.pdf`, { responseType: "blob" });
  return response.data;
}

export async function exportParticipants(eventId, params = {}) {
  const response = await api.get(`/events/${eventId}/reports/participants.csv`, {
    params: listParams(params),
    responseType: "blob",
  });
  return {
    blob: response.data,
    truncated: response.headers["x-export-truncated"] === "true",
  };
}
