import { api } from "../api";
import { unwrap } from "./helpers";

export async function uploadMedia(file, purpose) {
  const form = new FormData();
  form.append("file", file);
  form.append("purpose", purpose);
  return unwrap(await api.post("/media/uploads", form, { timeout: 60000 }));
}

export async function getMedia(id) {
  return unwrap(await api.get(`/media/${id}`));
}

export async function getMediaContent(id) {
  const response = await api.get(`/media/${id}/content`, { responseType: "blob" });
  return response.data;
}
