import { api } from "../api";
import { listParams, unwrap, unwrapList } from "./helpers";

export async function listCategories(params = {}) {
  return unwrapList(await api.get("/event-categories", { params: listParams(params) }));
}

export async function createCategory(body) {
  return unwrap(await api.post("/event-categories", body));
}

export async function updateCategory(id, body) {
  return unwrap(await api.patch(`/event-categories/${id}`, body));
}
