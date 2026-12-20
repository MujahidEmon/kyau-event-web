import { api } from "../api";
import { listParams, unwrap, unwrapList } from "./helpers";

export async function listUsers(params = {}) {
  return unwrapList(await api.get("/users", { params: listParams(params) }));
}

export async function getUser(id) {
  return unwrap(await api.get(`/users/${id}`));
}

export async function createUser(body) {
  return unwrap(await api.post("/users", body));
}

export async function updateUser(id, body) {
  return unwrap(await api.patch(`/users/${id}`, body));
}

export async function setUserStatus(id, status) {
  return unwrap(await api.patch(`/users/${id}/status`, { status }));
}

export async function listUserRoles(id) {
  return unwrap(await api.get(`/users/${id}/roles`));
}

export async function assignUserRole(id, body) {
  return unwrap(await api.post(`/users/${id}/roles`, body));
}

export async function revokeUserRole(id, roleId) {
  await api.delete(`/users/${id}/roles/${roleId}`);
}

export async function requestPasswordReset(id) {
  return unwrap(await api.post(`/users/${id}/password-reset`));
}

export async function updateMe(body) {
  return unwrap(await api.patch("/users/me", body));
}

export async function listMyAssignments() {
  return unwrap(await api.get("/users/me/assignments"));
}

export async function listRolesCatalog() {
  return unwrap(await api.get("/roles"));
}
