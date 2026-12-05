// Shared demo state between pages (ticket status, antibodies created in the demo).
// Uses localStorage when the browser allows it; otherwise the state lives in memory
// for the current page only. Never stores personal data.
window.SynesisStore = (function () {
  "use strict";
  const KEY = "synesis-demo-v1";
  let memory = null;

  function initial() {
    const d = window.SYNESIS_DATA;
    const status = {};
    d.tickets.forEach(function (t) { status[t.id] = t.status; });
    return { status: status, created: [] };
  }

  function load() {
    if (memory) return memory;
    try {
      const raw = window.localStorage.getItem(KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && parsed.status && Array.isArray(parsed.created)) {
        memory = parsed;
        return memory;
      }
    } catch (e) { /* storage blocked: fall back to memory */ }
    memory = initial();
    return memory;
  }

  function save() {
    try { window.localStorage.setItem(KEY, JSON.stringify(memory)); } catch (e) { /* ignore */ }
  }

  return {
    status: function (id) { return load().status[id]; },
    setStatus: function (id, value) { load().status[id] = value; save(); },
    created: function () { return load().created.slice(); },
    addAntibody: function (ab) {
      const s = load();
      if (!s.created.some(function (x) { return x.id === ab.id; })) s.created.push(ab);
      save();
    },
    reset: function () {
      memory = initial();
      try { window.localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    }
  };
})();
