import { api } from "../api";

export async function login({ email, studentId, password }) {
  const response = await api.post(
    "/auth/login",
    { email, studentId, password },
    { skipAuthRefresh: true },
  );
  return response.data.data;
}

export async function logout(refreshToken) {
  await api.post(
    "/auth/logout",
    refreshToken ? { refreshToken } : {},
    { skipAuthRefresh: true },
  );
}

export async function getMe() {
  const response = await api.get("/auth/me");
  return response.data.data;
}

export async function changePassword({ currentPassword, newPassword }) {
  await api.post("/auth/password/change", { currentPassword, newPassword });
}

export async function resetPassword({ token, newPassword }) {
  await api.post("/auth/password/reset", { token, newPassword }, { skipAuthRefresh: true });
}
