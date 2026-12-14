export function unwrap(response) {
  return response?.data?.data;
}

export function unwrapList(response) {
  const body = response?.data ?? {};
  return {
    items: Array.isArray(body.data) ? body.data : [],
    meta: body.meta ?? null,
  };
}

export function listParams({ page = 1, limit = 20, sort, ...rest } = {}) {
  const params = { page, limit };
  if (sort) params.sort = sort;
  for (const [key, value] of Object.entries(rest)) {
    if (value !== undefined && value !== null && value !== "") params[key] = value;
  }
  return params;
}
