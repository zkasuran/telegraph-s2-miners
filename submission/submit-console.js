/*
 * Runs on https://anjoman.ai/dashboard/submit AFTER you have signed in with the wallet (0x8b22...5287).
 * It does what the form does, with the same endpoints and the same payload, for every item in the packet.
 * It sends nothing until you say so: the first run is a dry run. It reads only the page's own sign-in token.
 *
 * Start (Chrome asks you to type  allow pasting  once before it accepts a paste):
 *   fetch("https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/main/submission/submit-console.js?t="+Date.now()).then(r=>r.text()).then(t=>(0,eval)(t))
 *   or paste this whole file. The packet loads from the same repository; if that fails a file picker opens: choose submit-bundle.json.
 *
 * Steps
 *   1. The dry run prints what would be sent and checks every item against /api/registrations/me. The consent choices saved in the packet are shown in ONE dialog when the entry is first saved.
 *   2. Type  go({dry:false, only:1, tracks:['WASM']})  to send ONE scorer first (track 2, the main track). Check it under "Your submissions".
 *   3. Type  go({dry:false})  to send the rest: the scorers, then the app, then the miners in batches of 20. It stops at the first failure and prints the server's message.
 *      Items the site already holds are skipped, so go() can be run again after any stop.
 *   4. A scorer the site does not list under this sign-in is skipped and named. go({dry:false, tracks:['WASM'], force:true}) sends it anyway and lets the server decide.
 *   5. Withdraw a submission with  withdraw(id)  (ids are printed, and listed by  mine()).
 *   6. Eval material (the form's optional last section) is a different sign-in: the site lists eval rows by the wallet that signed the uploads, which is not the registration wallet.
 *      Sign in with that wallet (the packet names it) and save the entry step. go() then sends only the EVAL items the site lists for it.
 *      Nothing else is sent from a sign-in that holds no registered miners or scorers: go({dry:false, tracks:['APP']}) is the explicit way.
 */
(async () => {
  const TOKEN_KEY = "tg_terminal_jwt";
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) { console.error("Not signed in. Sign in with the wallet first, then run this again."); return; }
  const H = { "Content-Type": "application/json", Authorization: "Bearer " + token };
  const api = (path, opt = {}) => fetch("/api" + path, { ...opt, headers: { ...H, ...(opt.headers || {}) } });
  const say = (...a) => console.log("%c[submit]", "color:#5b3cf0;font-weight:bold", ...a);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // 1. read the packet: from the repository first, from a file when that fails
  const BUNDLE_URL = "https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/main/submission/submit-bundle.json";
  let packet = null;
  try {
    const r = await fetch(BUNDLE_URL + "?t=" + Date.now());
    if (r.ok) packet = await r.json();
  } catch (e) { /* fall back to the file picker */ }
  if (!packet) {
    const file = await new Promise((resolve) => {
      const input = document.createElement("input");
      input.type = "file"; input.accept = ".json";
      input.onchange = () => resolve(input.files[0]);
      input.click();
    });
    if (!file) { console.error("No file chosen."); return; }
    packet = JSON.parse(await file.text());
  }
  say("packet:", { miners: packet.miners.length, apps: packet.app.length, wasm: packet.wasm.length, owner: packet.owner });

  // 2. what the site says is registered under this wallet
  const meRes = await api("/registrations/me");
  if (!meRes.ok) { console.error("Could not load your registrations (HTTP " + meRes.status + "). Is this the wallet that registered the miners?"); return; }
  const me = await meRes.json();
  const bySlug = new Map((me.miners || []).map((m) => [m.Slug, m.RegistrationID]));
  const wasmById = new Map((me.wasm || []).map((w) => [Number(w.RegistrationID), w]));
  say("the site lists", (me.miners || []).length, "miners and", (me.wasm || []).length, "WASM modules for this sign-in");

  // eval rows the site lists for this sign-in (the form's own source for its Eval material section)
  let evalRows = [];
  try {
    const er = await api("/registrations/evalpool/mine");
    const eb = er.ok ? await er.json().catch(() => null) : null;
    evalRows = Array.isArray(eb) ? eb : [];
  } catch (e) { /* the section stays empty */ }
  const evalHashes = new Set(evalRows.map((r) => String(r.row_hash).toLowerCase()));
  const evalAll = (packet.eval || []).map((x) => ({ ...x, itemKey: String(x.itemKey).toLowerCase() }));
  const evalListed = evalAll.filter((x) => evalHashes.has(x.itemKey));
  if (evalAll.length) say("the site lists", evalRows.length, "eval rows for this sign-in;", evalListed.length, "of the", evalAll.length, "eval items are anchored on one of them");
  if (evalAll.length && !evalListed.length) say("NOTE: none of the eval rows is listed under this sign-in. The rows were signed with", packet.evalWallet || "another wallet", "so the Eval material is sent from a sign-in with that wallet.");

  const resolve = (it) => (bySlug.has(it.slug) ? { ...it, itemId: bySlug.get(it.slug) } : null);
  const miners = packet.miners.map(resolve);
  const missing = packet.miners.filter((_, i) => !miners[i]).map((x) => x.slug);
  if (missing.length) say("WARNING: not registered under this sign-in:", missing.length, missing.slice(0, 10));
  const sendable = miners.filter(Boolean);
  const wasmAll = packet.wasm.map((w) => ({ ...w, itemId: Number(w.nodeId) }));
  const wasmListed = wasmAll.filter((w) => wasmById.has(w.itemId));
  const wasmMissing = wasmAll.filter((w) => !wasmById.has(w.itemId));
  if (wasmMissing.length) say("NOTE: the site does not list these scorers under this sign-in:", wasmMissing.map((w) => w.itemId).join(", "), "(they are skipped unless you pass force:true)");
  say("ready to send:", sendable.length, "miners,", packet.app.length, "app,", wasmListed.length, "WASM listed (" + wasmAll.length + " in the packet)");

  const payload = (it) => ({ ...(it.itemId !== undefined ? { itemId: it.itemId } : {}), ...it.values });
  const evalPayload = (it) => ({ ...it.values, itemKey: it.itemKey });   // the form's own body: {items:[{...values, itemKey}]}
  const post = async (track, items) => {
    const r = track === "EVAL"
      ? await api("/hackathon/eval-submissions", { method: "POST", body: JSON.stringify({ items: items.map(evalPayload) }) })
      : await api("/hackathon/submissions", { method: "POST", body: JSON.stringify({ track, items: items.map(payload) }) });
    const body = await r.json().catch(() => null);
    return { ok: r.ok, status: r.status, body };
  };

  // 3. step 1 of the form: the shared entry
  const putEntry = async (entry) => {
    const r = await api("/hackathon/entry", { method: "PUT", body: JSON.stringify(entry) });
    return { ok: r.ok, status: r.status, body: await r.json().catch(() => null) };
  };
  const askConsent = () => {
    const q = (t) => confirm(t + "\n\nOK = yes, Cancel = no. This only sets the choice on your entry.");
    return {
      showcase: {
        text: q("Showcase: may Telegraph share your TEXT publicly?"),
        images: q("Showcase: may Telegraph share your IMAGES publicly?"),
        recordings: q("Showcase: may Telegraph share your RECORDINGS publicly?"),
        tutorials: q("Showcase: may Telegraph share your TUTORIALS publicly?"),
        anjoman: q("Showcase: may Telegraph feature your work in Anjoman experiences?"),
      },
      buyerIntros: q("May Telegraph introduce you to buyers?"),
    };
  };

  window.go = async (opt = {}) => {
    const dry = opt.dry !== false;
    const only = opt.only;
    // scorers (track 2) first, then the app, then the miners, then the eval material. A sign-in that holds no registrations sends only what it holds.
    const hasReg = sendable.length > 0 || wasmListed.length > 0;
    const tracks = opt.tracks || [...(hasReg ? ["WASM", "APP", "MINER"] : []), ...(evalListed.length ? ["EVAL"] : [])];
    const wasm = opt.force ? wasmAll : wasmListed;
    const evalItems = opt.force ? evalAll : evalListed;
    if (!tracks.length) { say("Nothing to send for this sign-in: it holds no registered miners or scorers and no eval rows of this packet. Sign in with the registration wallet for tracks 1 to 3 or with the wallet that signed the eval rows for the Eval material."); return; }
    if (!opt.tracks && !hasReg) say("NOTE: this sign-in holds no registered miners or scorers, so the default run sends only the eval material.");
    say(dry ? "DRY RUN: nothing is sent" : "SENDING");
    if (!dry) {
      const cur = await api("/hackathon/entry");
      const have = cur.ok ? await cur.json().catch(() => null) : null;
      let entry = { ...packet.entry };
      if (!have) {
        // The owner's saved choices travel in the packet. One dialog shows them all: OK uses them, Cancel asks one by one.
        const sc = packet.entry && packet.entry.showcase;
        const saved = sc && typeof packet.entry.buyerIntros === "boolean" ? { showcase: sc, buyerIntros: packet.entry.buyerIntros } : null;
        const yn = (v) => (v ? "yes" : "no");
        const text = saved && ["Showcase text", sc.text, "Showcase images", sc.images, "Showcase recordings", sc.recordings, "Showcase tutorials", sc.tutorials, "Anjoman experiences", sc.anjoman]
          .reduce((a, x, i, arr) => (i % 2 ? a : a + x + ": " + yn(arr[i + 1]) + "\n"), "") + "Buyer introductions: " + yn(packet.entry.buyerIntros);
        if (saved && confirm("Use the consent choices saved in the packet?\n\n" + text + "\n\nOK = use them. Cancel = answer one by one.")) Object.assign(entry, saved);
        else Object.assign(entry, askConsent());
      } else {
        entry.showcase = have.showcase; entry.buyerIntros = have.buyerIntros;
        say("keeping the entry you already saved (showcase and buyer introductions unchanged)");
      }
      const e = await putEntry(entry);
      say("entry saved:", e.status, e.ok ? "" : JSON.stringify(e.body));
      if (!e.ok) return;
      if (e.body && e.body.bountiesStarred === false) say("NOTE: GitHub does not show", entry.githubUsername, "as having starred telegraphprotocol/bounties. Star it, then save the entry again.");
    }
    // items the site already holds are skipped, so go() can be run again after any stop
    let already = new Set();
    try {
      const mr = await api("/hackathon/submissions/me");
      const mb = mr.ok ? await mr.json().catch(() => null) : null;
      const rows = Array.isArray(mb) ? mb : (mb && mb.items) || [];
      already = new Set(rows.map((x) => x.track + ":" + (x.itemId ?? (x.itemKey ? String(x.itemKey).toLowerCase() : x.projectName))));
      if (already.size) say(already.size, "item(s) already submitted will be skipped");
    } catch (e) { say("could not read your existing submissions, continuing without the skip list"); }
    const key = (track, x) => track + ":" + (x.itemId ?? x.itemKey ?? x.values.projectName);
    const run = async (track, list) => {
      list = list.filter((x) => !already.has(key(track, x)));
      list = only ? list.slice(0, only) : list;
      if (!list.length) return true;
      const size = track === "MINER" ? 20 : 5;
      for (let i = 0; i < list.length; i += size) {
        const chunk = list.slice(i, i + size);
        if (dry) { say(track, "would send", chunk.length, "items:", chunk.map((x) => x.slug).join(", ").slice(0, 160)); continue; }
        const r = await post(track, chunk);
        say(track, "batch", i / size + 1, "->", r.status, r.ok ? "sent " + (Array.isArray(r.body) ? r.body.length : "") : JSON.stringify(r.body));
        if (!r.ok) { console.error("Stopped at the first failure. Fix it, then run go() again: items already sent are skipped by the server or listed by mine()."); return false; }
        await sleep(1200);
      }
      return true;
    };
    for (const t of tracks) {
      if (t === "EVAL" && !evalItems.length) { say("EVAL: no eval item is anchored on a row this sign-in lists, so nothing is sent. Sign in with", packet.evalWallet || "the wallet that signed the rows", "(or pass force:true to let the server decide)."); continue; }
      const list = t === "MINER" ? sendable : t === "APP" ? packet.app : t === "EVAL" ? evalItems : wasm;
      if (!(await run(t, list))) return;
    }
    say(dry ? "dry run finished" : "done. Open the page and check Your submissions.");
  };
  window.mine = async () => {
    const r = await api("/hackathon/submissions/me"); const b = await r.json().catch(() => null);
    const rows = Array.isArray(b) ? b : (b && b.items) || [];
    console.table(rows.map((x) => ({ id: x.id, track: x.track, item: x.itemId ?? x.itemKey, project: x.projectName })));
    return rows;
  };
  window.withdraw = async (id) => { const r = await api("/hackathon/submissions/" + encodeURIComponent(id), { method: "DELETE" }); say("withdraw", id, "->", r.status); };

  say("loaded. Run  go()  for the dry run. Then  go({dry:false, only:1, tracks:['MINER']})  to send one miner. Eval material: sign in with the wallet that signed the rows, then  go({dry:false, only:1, tracks:['EVAL']}).");
  await window.go({ dry: true });
})();
