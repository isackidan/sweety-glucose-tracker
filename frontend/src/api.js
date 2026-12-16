let pendingRefresh;
async function refreshSession() {
  if (!pendingRefresh) {
    pendingRefresh = fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    })
      .then((response) => response.ok)
      .finally(() => {
        pendingRefresh = null;
      });
  }
  return pendingRefresh;
}
export async function apiFetch(path, options = {}) {
  const request = () =>
    fetch(`/api${path}`, {
      ...options,
      credentials: "include",
      headers: { "Content-Type": "application/json", ...options.headers },
    });
  let response = await request();
  if (
    response.status === 401 &&
    !["/auth/login", "/auth/register", "/auth/refresh"].includes(path)
  ) {
    if (await refreshSession()) response = await request();
  }
  return response;
}
