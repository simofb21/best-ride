import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import AdmZip from "adm-zip";
import { extractFitFromUpload } from "../server/utils/zipHandler.ts";
import { createError } from "h3";

const fit = Buffer.from("12345678.FIT");
const archive = new AdmZip();
archive.addFile("rides/ride.FIT", fit);
archive.addFile("__MACOSX/._ride.FIT", Buffer.from("metadata"));
archive.addFile("info.txt", Buffer.from("details"));

test("extracts a single nested FIT and rejects ambiguous archives", () => {
  Object.assign(globalThis, { createError });
  assert.deepEqual(extractFitFromUpload(archive.toBuffer(), "ride.ZIP"), fit);
  const two = new AdmZip(archive.toBuffer());
  two.addFile("second.fit", fit);
  assert.throws(() => extractFitFromUpload(two.toBuffer(), "two.zip"), /exactly one/);
});

for (const [extension, data] of [["zip", archive.toBuffer()], ["fit", fit]] as const) {
  test("receives shared " + extension + " without a file extension", async () => {
    const cache = new Map<string, Response>();
    let handler;
    const origin = "https://example.org";
    runInNewContext(readFileSync("public/share-worker.js", "utf8"), {
      self: { location: { origin }, addEventListener: (_, fn) => { handler = fn; } },
      caches: { open: () => ({ keys: () => [], put: (key, value) => cache.set(key, value) }) },
      URL, Response, File, crypto,
    });
    const body = new FormData();
    body.append("file", new File([data], "download"));
    const request = new Request(origin + "/share-upload", { method: "POST", body });
    const redirect = await new Promise<Response>(resolve => handler({ request, respondWith: resolve }));
    assert.equal(redirect.status, 303);
    const id = new URL(redirect.headers.get("location")!).searchParams.get("id");
    const [[key, response]] = [...cache];
    assert.ok(key.startsWith("/shared/" + id + "?expires="));
    assert.equal(response.headers.get("X-Filename"), "activity." + extension);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), data);
  });
}
