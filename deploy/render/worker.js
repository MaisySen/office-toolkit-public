// Cloudflare Worker in front of the app host: toolkit.example.test.
// TLS, the public hostname and edge rules live here; the host refuses
// anything without the shared header (deploy/render/wsgi.py).
// Secrets: PROXY_SECRET. Vars: ORIGIN (the host's own https URL).
// The sample health client waits four seconds. Bound headers and body
// together and leave time for the edge hop. Never retry a job or an upload.
async function health(target, init) {
  const controller = new AbortController();
  const reply = (status) => new Response(status === 200 ? "ok" : "unavailable", {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Strict-Transport-Security": "max-age=31536000",
    },
  });
  const probe = async () => {
    const res = await fetch(target, { ...init, signal: controller.signal });
    if (res.status !== 200) {
      const failure = reply(res.status >= 400 ? res.status : 502);
      for (const name of ["Retry-After", "X-Render-Routing"]) {
        const value = res.headers.get(name);
        if (value) failure.headers.set(name, value);
      }
      return failure;
    }
    // deploy/render/wsgi.py always answers with exactly two bytes. A
    // provider loading page can have status 200 but does not mean ready.
    if (!res.body) return reply(502);
    const reader = res.body.getReader();
    const expected = new TextEncoder().encode("ok");
    let pos = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) return reply(pos === expected.length ? 200 : 502);
      for (const byte of value) if (byte !== expected[pos++]) return reply(502);
    }
  };
  let timer;
  try {
    const deadline = new Promise((resolve) => {
      timer = setTimeout(() => resolve(reply(504)), 3500);
    });
    return await Promise.race([probe(), deadline]);
  } catch {
    return reply(502);
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const target = new URL(env.ORIGIN);
    target.pathname = url.pathname;
    target.search = url.search;
    const headers = new Headers(request.headers);
    headers.delete("host");
    headers.delete("cookie2");
    headers.set("X-Toolkit-Proxy", env.PROXY_SECRET);
    headers.set("X-Real-Client-IP", request.headers.get("CF-Connecting-IP") || "");
    const init = { method: request.method, headers, redirect: "manual" };
    if (request.method === "GET" && url.pathname === "/healthz") return health(target, init);
    if (!["GET", "HEAD"].includes(request.method)) init.body = request.body;
    const upstream = await fetch(target, init);
    const response = new Response(upstream.body, upstream);
    const location = response.headers.get("Location");
    if (location && location.startsWith(env.ORIGIN)) {
      response.headers.set("Location", "https://" + url.host + location.slice(env.ORIGIN.length));
    }
    response.headers.set("Strict-Transport-Security", "max-age=31536000");
    return response;
  },
};
