// Keep the file on this device until the rider chooses to upload it.
self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.method === "POST" && url.origin === self.location.origin &&
      url.pathname === "/share-upload") {
    event.respondWith(receiveRide(event.request));
  }
});

async function receiveRide(request) {
  const redirect = id => Response.redirect(new URL("/share-upload?id=" + id, self.location.origin), 303);
  try {
    const files = (await request.formData()).getAll("file");
    const file = files[0];
    if (files.length !== 1 || !(file instanceof File)) return redirect("invalid");
    if (file.size > 25 * 1024 * 1024) return redirect("large");
    const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const ext = bytes[0] === 80 && bytes[1] === 75 ? ".zip" :
      String.fromCharCode(...bytes.slice(8)) === ".FIT" ? ".fit" : "";
    if (!ext) return redirect("invalid");

    const cache = await caches.open("ride-shares");
    const now = Date.now();
    for (const key of await cache.keys()) {
      if (Number(new URL(key.url).searchParams.get("expires")) <= now) await cache.delete(key);
    }
    const id = crypto.randomUUID();
    const name = file.name.toLowerCase().endsWith(ext) ? file.name : "activity" + ext;
    await cache.put("/shared/" + id + "?expires=" + (now + 900000),
      new Response(file, { headers: { "X-Filename": encodeURIComponent(name) } }));
    return redirect(id);
  } catch {
    return redirect("failed");
  }
}
