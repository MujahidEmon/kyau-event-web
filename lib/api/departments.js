import { api } from "../api";
import { listParams, unwrap, unwrapList } from "./helpers";

export async function listDepartments(params = {}) {
  return unwrapList(await api.get("/departments", { params: listParams(params) }));
}

export async function getDepartment(id) {
  return unwrap(await api.get(`/departments/${id}`));
}

export async function createDepartment(body) {
  return unwrap(await api.post("/departments", body));
}

export async function updateDepartment(id, body) {
  return unwrap(await api.patch(`/departments/${id}`, body));
}

export async function setDepartmentStatus(id, status) {
  return unwrap(await api.patch(`/departments/${id}/status`, { status }));
}
