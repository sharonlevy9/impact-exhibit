/* Exhibit helper — loaded by every phone page.
 *
 *   <script src="../../lib/ably.min.js"></script>
 *   <script src="../../lib/config.js"></script>
 *   <script src="../../lib/exhibit.js"></script>
 *
 *   Exhibit.init({ project: "crack", onCommand(cmd) {...}, onStatus(s) {...}, onLost() {...} })
 *   await Exhibit.claim()   -> "ok" | "busy" | "error"   (phone is "in place" at the station)
 *   Exhibit.release()       frees the station
 *   Exhibit.exit()          frees the station and shows a "Thanks for visiting" screen
 *   Exhibit.send("CMD")     short message to the project's micro:bit (via the gateway)
 *   Exhibit.simulate("HIT") pretend the micro:bit sent a command (demo / testing)
 *   Exhibit.isDemo          true with ?demo in the address (no Ably, no hardware)
 */
(function () {
  "use strict";

  const params = new URLSearchParams(location.search);
  const isDemo = params.has("demo");

  let opts = null;
  let client = null;
  let channel = null;
  let phoneChannel = null;
  let claimed = false;
  let wakeLock = null;
  let status = "idle";

  function clientId() {
    let id = null;
    try { id = localStorage.getItem("exhibit-client-id"); } catch (e) {}
    if (!id) {
      id = "phone-" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
      try { localStorage.setItem("exhibit-client-id", id); } catch (e) {}
    }
    return id;
  }
  const myId = isDemo ? "demo" : clientId();

  function setStatus(s, detail) {
    status = s;
    if (opts && opts.onStatus) opts.onStatus(s, detail);
  }

  function init(o) {
    opts = o || {};
    if (!opts.project) throw new Error("Exhibit.init needs a project name");
    if (isDemo) { setStatus("demo"); return; }

    const key = (window.EXHIBIT_CONFIG || {}).ablyKey || "";
    if (!key || key.indexOf("PASTE_") === 0) {
      setStatus("error", "No Ably key in lib/config.js");
      return;
    }
    if (!window.AblyPubSub) {
      setStatus("error", "Ably library did not load");
      return;
    }
    setStatus("connecting");
    client = window.AblyPubSub.createClient({ key: key, clientId: myId, echoMessages: false });
    client.connection.on(function (change) {
      const s = change.current;
      if (s === "connected") setStatus("online");
      else if (s === "connecting" || s === "disconnected") setStatus("connecting");
      else if (s === "suspended" || s === "failed" || s === "closed")
        setStatus("offline", change.reason && change.reason.message);
    });
    channel = client.channels.get("exhibit:" + opts.project);
    phoneChannel = client.channels.get("phone");
    channel.subscribe(function (msg) {
      if (opts.onCommand) opts.onCommand(msg.name, msg.data);
    }).catch(function (e) { setStatus("offline", e && e.message); });

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", function () { if (claimed) release(); });
  }

  function onVisibility() {
    if (document.visibilityState === "hidden") {
      // Leaving the tab or locking the phone frees the station
      if (claimed) {
        release();
        if (opts.onLost) opts.onLost();
      }
    } else if (wakeLock === "wanted") {
      keepAwake();
    }
  }

  async function claim() {
    keepAwake();
    if (isDemo) { claimed = true; return "ok"; }
    if (!channel) return "error";
    try {
      await channel.presence.enter({ at: Date.now() });
      const members = await channel.presence.get();
      // The earliest phone keeps the station; anyone who arrived later backs out.
      members.sort(function (a, b) { return (a.timestamp - b.timestamp) || (a.clientId < b.clientId ? -1 : 1); });
      if (members.length && members[0].clientId !== myId) {
        await channel.presence.leave();
        return "busy";
      }
      claimed = true;
      return "ok";
    } catch (e) {
      console.warn("claim failed", e);
      return "error";
    }
  }

  function release() {
    claimed = false;
    releaseWake();
    if (!isDemo && channel) channel.presence.leave().catch(function () {});
  }

  function send(cmd) {
    if (isDemo || !phoneChannel) return;
    if (!/^[A-Z0-9_]{1,8}$/.test(cmd)) throw new Error("command must be 1–8 capitals/digits/_");
    phoneChannel.publish("send", { project: opts.project, cmd: cmd }).catch(function () {});
  }

  function simulate(cmd) {
    if (opts && opts.onCommand) opts.onCommand(cmd);
  }

  async function keepAwake() {
    wakeLock = "wanted";
    try {
      if ("wakeLock" in navigator) {
        const lock = await navigator.wakeLock.request("screen");
        if (wakeLock === "wanted" || typeof wakeLock === "object") wakeLock = lock;
        else lock.release();
      }
    } catch (e) { /* not supported or refused: fine */ }
  }
  function releaseWake() {
    if (wakeLock && typeof wakeLock === "object") wakeLock.release().catch(function () {});
    wakeLock = null;
  }

  function exit(message) {
    release();
    try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {}
    const el = document.createElement("div");
    el.setAttribute("style",
      "position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;align-items:center;" +
      "justify-content:center;gap:12px;background:#0b0b0f;color:#fff;font:600 22px/1.4 system-ui,sans-serif;" +
      "text-align:center;padding:24px");
    el.innerHTML = "<div style='font-size:44px'>👋</div><div>" + (message || "Thanks for visiting!") +
      "</div><div style='font-weight:400;font-size:16px;opacity:.7'>You can close this tab now.</div>";
    document.body.appendChild(el);
  }

  window.Exhibit = {
    init: init, claim: claim, release: release, exit: exit, send: send, simulate: simulate,
    keepAwake: keepAwake, isDemo: isDemo, clientId: myId,
    get claimed() { return claimed; }, get status() { return status; },
  };
})();
