import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("../deploy/render/worker.js", import.meta.url));
const { default: worker } = await import("data:text/javascript;base64," + source.toString("base64"));
const env = { ORIGIN: "https://engine.test", PROXY_SECRET: "test-only" };
const health = () => worker.fetch(new Request("https://public.test/healthz"), env);

test("health requires the WSGI sentinel, even across chunks", async (t) => {
  const body = new ReadableStream({
    start(controller) {
      for (const c of "ok") controller.enqueue(new TextEncoder().encode(c));
      controller.close();
    },
  });
  const upstream = t.mock.method(globalThis, "fetch", async (target, init) => {
    assert.equal(target.href, env.ORIGIN + "/healthz");
    assert.equal(init.redirect, "manual");
    assert.equal(init.headers.get("X-Toolkit-Proxy"), env.PROXY_SECRET);
    return new Response(body);
  });
  const response = await health();
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "ok");
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.ok(response.headers.has("Strict-Transport-Security"));
  assert.equal(upstream.mock.callCount(), 1);
});

for (const body of ["", "o", "ok!", "<html>Waking up</html>"]) {
  test("unexpected health body fails closed: " + JSON.stringify(body), async (t) => {
    t.mock.method(globalThis, "fetch", async () => new Response(body));
    assert.equal((await health()).status, 502);
  });
}

test("preserves upstream health failure status and routing hints", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response("provider error page", {
    status: 503, headers: { "X-Render-Routing": "suspend", "Retry-After": "60" },
  }));
  const response = await health();
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("X-Render-Routing"), "suspend");
  assert.equal(response.headers.get("Retry-After"), "60");
  assert.equal(await response.text(), "unavailable");
});

test("health never follows or forwards a redirect", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.redirect("https://other.test"));
  const response = await health();
  assert.equal(response.status, 502);
  assert.equal(response.headers.get("Location"), null);
});

test("a failed health fetch is not retried", async (t) => {
  const upstream = t.mock.method(globalThis, "fetch", async () => { throw new Error("offline"); });
  assert.equal((await health()).status, 502);
  assert.equal(upstream.mock.callCount(), 1);
});

test("both delayed headers and a stalled health body are bounded", { timeout: 10000 }, async (t) => {
  const signals = [];
  const upstream = t.mock.method(globalThis, "fetch", async (_, init) => {
    signals.push(init.signal);
    return signals.length === 1 ? new Promise(() => {}) : new Response(new ReadableStream());
  });
  const responses = await Promise.all([health(), health()]);
  assert.deepEqual(responses.map(r => r.status), [504, 504]);
  assert.equal(upstream.mock.callCount(), 2);
  assert.ok(signals.every(signal => signal.aborted));
});

test("job uploads stay streaming, single-attempt and independent of the health deadline", async (t) => {
  const upstream = t.mock.method(globalThis, "fetch", async (target, init) => {
    assert.equal(target.href, env.ORIGIN + "/internal/v1/jobs?op=merge");
    assert.equal(init.signal, undefined);
    assert.equal(init.method, "POST");
    assert.equal(await new Response(init.body).text(), "synthetic");
    return new Response("accepted", { status: 202 });
  });
  const response = await worker.fetch(new Request("https://public.test/internal/v1/jobs?op=merge", {
    method: "POST", body: "synthetic",
  }), env);
  assert.equal(response.status, 202);
  assert.equal(await response.text(), "accepted");
  assert.equal(upstream.mock.callCount(), 1);
});
