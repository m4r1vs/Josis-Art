import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  PUBLIC_CACHE_CONTROL,
  PUBLIC_CDN_CACHE_CONTROL,
  applyPublicCacheHeaders
} from "./cache-headers";

function makeEvent(method: string, routeId: string | null, url = "https://josis.art/") {
  return {
    request: new Request(url, { method }),
    route: { id: routeId }
  };
}

describe("applyPublicCacheHeaders", () => {
  for (const method of ["GET", "HEAD"]) {
    for (const routeId of ["/", "/demo"]) {
      it(`sets public CDN cache headers on ${method} 200 HTML for ${routeId}`, async () => {
        const body = method === "HEAD" ? null : '<!doctype html><html lang="en"></html>';
        const response = new Response(body, {
          status: 200,
          headers: { "content-type": "text/html; charset=utf-8" }
        });

        const result = applyPublicCacheHeaders(makeEvent(method, routeId), response);

        assert.equal(result.status, 200);
        assert.equal(result.headers.get("cache-control"), PUBLIC_CACHE_CONTROL);
        assert.equal(result.headers.get("cdn-cache-control"), PUBLIC_CDN_CACHE_CONTROL);
        assert.equal(result.headers.get("set-cookie"), null);
        if (method === "GET") {
          assert.equal(await result.text(), body);
        }
      });
    }

    it(`sets public CDN cache headers on ${method} 301 redirect for /work`, () => {
      const response = new Response(null, {
        status: 301,
        headers: { location: "/de#work" }
      });

      const result = applyPublicCacheHeaders(
        makeEvent(method, "/work", "https://josis.art/de/work"),
        response
      );

      assert.equal(result.status, 301);
      assert.equal(result.headers.get("location"), "/de#work");
      assert.equal(result.headers.get("cache-control"), PUBLIC_CACHE_CONTROL);
      assert.equal(result.headers.get("cdn-cache-control"), PUBLIC_CDN_CACHE_CONTROL);
      assert.equal(result.headers.get("set-cookie"), null);
    });
  }

  for (const status of [400, 404, 500, 503]) {
    it(`does not cache ${status} error responses`, () => {
      const response = new Response("error", {
        status,
        headers: { "content-type": "text/html; charset=utf-8" }
      });

      const result = applyPublicCacheHeaders(makeEvent("GET", "/"), response);

      assert.equal(result.headers.get("cache-control"), null);
      assert.equal(result.headers.get("cdn-cache-control"), null);
    });
  }

  for (const method of ["POST", "PUT", "PATCH", "DELETE", "OPTIONS"]) {
    it(`does not cache ${method} requests`, () => {
      const response = new Response("<html></html>", {
        status: 200,
        headers: { "content-type": "text/html; charset=utf-8" }
      });

      const result = applyPublicCacheHeaders(makeEvent(method, "/"), response);

      assert.equal(result.headers.get("cache-control"), null);
      assert.equal(result.headers.get("cdn-cache-control"), null);
    });
  }

  it("does not cache non-HTML 200 responses such as __data.json", () => {
    const response = new Response("{}", {
      status: 200,
      headers: { "content-type": "application/json" }
    });

    const result = applyPublicCacheHeaders(makeEvent("GET", "/"), response);

    assert.equal(result.headers.get("cache-control"), null);
    assert.equal(result.headers.get("cdn-cache-control"), null);
  });

  it("does not cache responses that emit Set-Cookie", () => {
    const response = new Response("<html></html>", {
      status: 200,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "set-cookie": "session=abc; Path=/; HttpOnly"
      }
    });

    const result = applyPublicCacheHeaders(makeEvent("GET", "/"), response);

    assert.equal(result.headers.get("cache-control"), null);
    assert.equal(result.headers.get("cdn-cache-control"), null);
  });

  it("preserves an existing Cache-Control header without overwriting it", () => {
    const response = new Response("<html></html>", {
      status: 200,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store"
      }
    });

    const result = applyPublicCacheHeaders(makeEvent("GET", "/"), response);

    assert.equal(result.headers.get("cache-control"), "no-store");
    assert.equal(result.headers.get("cdn-cache-control"), null);
  });

  it("does not cache unmapped or non-allowlisted routes", () => {
    const html = new Response("<html></html>", {
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8" }
    });

    assert.equal(
      applyPublicCacheHeaders(makeEvent("GET", null), html).headers.get("cache-control"),
      null
    );
    assert.equal(
      applyPublicCacheHeaders(makeEvent("GET", "/private"), html).headers.get("cache-control"),
      null
    );
  });
});
