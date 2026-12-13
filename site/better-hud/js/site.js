/* Better HUD site: animated recreations of the mod's real UI.
   Every .stage[data-demo] gets a Demo. Its markup is rebuilt from a template on each loop, a scripted cursor acts the
   scene out, and the numbered steps beside it light up in sync. Demos run only while on screen, the Pause button stops
   them (WCAG 2.2.2), and with reduced motion each one shows its final frame, with Play to step through it once.
   Settings and dialogs follow the released mod. The animations use sample players and values. */
(() => {
  "use strict";

  const root = document.documentElement;
  const BH = (window.BH = { demos: [], version: root.dataset.betterHudVersion });
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const ABORT = Symbol("abort");
  const REVEAL_REVISIT_SPEED = 3;
  const VER = BH.version;

  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const easeIO = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const r2 = n => Math.round(n * 100) / 100;
  const rng = seed => () => { // mulberry32: the same "random" numbers on every loop
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  /* ───────── Icons (the MODS sidebar's own, 13a-settings-pages) ───────── */
  const I = {
    history: "<path d='M3 10a9 9 0 1 1 2 8M3 5v5h5M12 7v5l3 2'/>",
    hud: "<path d='M4 9V6a2 2 0 0 1 2-2h3M15 4h3a2 2 0 0 1 2 2v3M20 15v3a2 2 0 0 1-2 2h-3M9 20H6a2 2 0 0 1-2-2v-3'/><path d='M9 12h6'/>",
    chat: "<path d='M21 11.5a8.4 8.4 0 0 1-12.2 7.5L3 21l2-5.8A8.4 8.4 0 1 1 21 11.5z'/>",
    fps: "<path d='M4.5 18a8.5 8.5 0 1 1 15 0'/><path d='M12 14.5l3.5-4.5'/><circle cx='12' cy='14.5' r='1.3'/>",
    menus: "<path d='M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01'/>",
    stats: "<path d='M4 20h16'/><path d='M7 16v-5M12 16V6M17 16v-8'/>",
    manage: "<path d='M4 7h9M17 7h3M4 17h3M11 17h9'/><circle cx='15' cy='7' r='2'/><circle cx='9' cy='17' r='2'/>",
    search: "<circle cx='11' cy='11' r='6.5'/><path d='M20 20l-4.3-4.3'/>",
    chart: "<path d='M4 19h16'/><path d='M5 15l4.5-4.5 3.5 3.5L19 7.5'/>",
    list: "<path d='M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01'/>",
    dl: "<path d='M12 4v11M7 10l5 5 5-5M5 20h14'/>",
    ul: "<path d='M12 16V5M7 10l5-5 5 5M5 20h14'/>",
    trash: "<path d='M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3'/>",
    x: "<path d='M6 6l12 12M18 6L6 18'/>",
    layers: "<path d='m12 3 9 5-9 5-9-5zm-9 9 9 5 9-5M3 16l9 5 9-5'/>",
    archive: "<rect x='3' y='4' width='18' height='5' rx='1'/><path d='M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4'/>",
    support: "<circle cx='12' cy='12' r='9'/><circle cx='12' cy='12' r='4'/><path d='M5.6 5.6l3.6 3.6m5.6 5.6 3.6 3.6m0-12.8-3.6 3.6m-5.6 5.6-3.6 3.6'/>",
    compass: "<circle cx='12' cy='12' r='9'/><path d='m15.5 8.5-2.1 4.9-4.9 2.1 2.1-4.9z'/>",
    copytext: "<rect x='8' y='8' width='12' height='12' rx='2'/><path d='M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3'/><path d='M11 12h6M11 16h4'/>",
    image: "<rect x='3.5' y='5' width='17' height='14' rx='2'/><circle cx='9' cy='10' r='1.6'/><path d='M20.5 16l-5-5-8 8'/>",
    save: "<path d='M5 4h11l3 3v13H5z'/><path d='M8 4v5h7V4M8 20v-6h8v6'/>",
    dup: "<rect x='8' y='8' width='12' height='12' rx='2'/><path d='M4 16V5a1 1 0 0 1 1-1h11'/><path d='M14 11v6M11 14h6'/>",
    cal: "<rect x='3.5' y='5' width='17' height='15' rx='2'/><path d='M3.5 10h17M8 3v4M16 3v4'/>",
    chev: "<path d='M6 9l6 6 6-6'/>",
    grid: "<rect x='4' y='4' width='6.5' height='6.5' rx='1.3'/><rect x='13.5' y='4' width='6.5' height='6.5' rx='1.3'/><rect x='4' y='13.5' width='6.5' height='6.5' rx='1.3'/><rect x='13.5' y='13.5' width='6.5' height='6.5' rx='1.3'/>",
    speaker: "<path d='M4 9.5h3.5L12 6v12l-4.5-3.5H4z'/><path d='M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11'/>",
    effects: "<path d='M12 3l1.8 4.9L19 9.5l-5.2 1.6L12 16l-1.8-4.9L5 9.5l5.2-1.6z'/><path d='M19 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z'/>",
    gameplay: "<path d='M7 8h10a5 5 0 0 1 4.8 6.3l-.6 2.2a2.3 2.3 0 0 1-4 .8L15.5 15h-7l-1.7 2.3a2.3 2.3 0 0 1-4-.8l-.6-2.2A5 5 0 0 1 7 8z'/><path d='M8 10.5v3M6.5 12h3M15.5 11.5h.01M17.5 13h.01'/>",
    others: "<rect x='3.5' y='3.5' width='7' height='7' rx='1.5'/><rect x='13.5' y='3.5' width='7' height='7' rx='1.5'/><rect x='3.5' y='13.5' width='7' height='7' rx='1.5'/><path d='M17 13.5v7M13.5 17h7'/>",
    update: "<path d='M20 11a8 8 0 0 0-14.3-4.9L4 8M4 3v5h5M4 13a8 8 0 0 0 14.3 4.9L20 16M20 21v-5h-5'/>",
    gear: "<circle cx='12' cy='12' r='3.2'/><path d='M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.9 1.9M16.6 16.6l1.9 1.9M5.5 18.5l1.9-1.9M16.6 7.4l1.9-1.9'/>",
    pause: "<rect x='6.5' y='5' width='3.6' height='14' rx='1' fill='currentColor' stroke='none'/><rect x='13.9' y='5' width='3.6' height='14' rx='1' fill='currentColor' stroke='none'/>",
    play: "<path d='M8 5.5v13l10.5-6.5z' fill='currentColor'/>",
    replay: "<path d='M4 12a8 8 0 1 0 2.3-5.6L4 8.7'/><path d='M4 3.5v5.2h5.2'/>",
  };
  const ico = n => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
  const CURSOR = '<div class="cursor"><svg viewBox="0 0 30 30" aria-hidden="true"><path d="M3 3l0 21 5.6-5.4 3.7 8.4 3.6-1.6-3.6-8.2 7.9-.2z" fill="#fff" stroke="#0c2f3b" stroke-width="1.8" stroke-linejoin="round"/></svg></div>';

  /* ───────── The demo engine ───────── */
  class Demo {
    constructor(stage, def) {
      this.stage = stage;
      this.def = def;
      this.inner = stage.querySelector(".stage-inner");
      this.w = parseFloat(stage.style.getPropertyValue("--w")) || 800;
      this.h = parseFloat(stage.style.getPropertyValue("--h")) || 500;
      this.inner.innerHTML = def.html() + CURSOR + '<div class="toasts"></div>';
      this.tpl = this.inner.innerHTML;
      this.steps = [...document.querySelectorAll(`ol.steps[data-for="${stage.id}"] > li`)];
      this.capEl = document.querySelector(`[data-cap-for="${stage.id}"]`);
      this.capTpl = this.capEl ? this.capEl.innerHTML : "";
      const bar = stage.nextElementSibling;
      this.bar = bar && bar.classList.contains("stage-bar") ? bar : null;
      this.btn = this.bar && this.bar.querySelector(".replay");
      this.live = this.bar && this.bar.querySelector(".live > span");
      this.ctl = null;
      this.mode = "";
      this.state = "";
      this.visible = false;
      this.userPaused = false;
      this.shownStatic = false;
      if (this.btn) this.btn.addEventListener("click", () => this.toggle());
      this.fit();
      if ("ResizeObserver" in window) new ResizeObserver(() => this.fit()).observe(stage);
      else addEventListener("resize", () => this.fit());
      this.setState(reduce.matches ? "static" : "playing");
      stage._demo = this;
    }

    fit() {
      const k = this.stage.clientWidth / this.w;
      if (k > 0) this.inner.style.setProperty("--k", k);
    }

    reset() {
      this.inner.innerHTML = this.tpl;
      this.stage.classList.remove("fading");
      this.steps.forEach(li => li.classList.remove("on", "done"));
      if (this.capEl) this.capEl.innerHTML = this.capTpl;
      this.cur = this.inner.querySelector(".cursor");
      this.toastBox = this.inner.querySelector(".toasts");
      const [x, y] = this.def.rest || [this.w * 0.62, this.h * 0.82];
      this.cx = x;
      this.cy = y;
      this.cur.style.setProperty("--x", x - 3 + "px");
      this.cur.style.setProperty("--y", y - 3 + "px");
    }

    async run(mode) {
      if (this.ctl) this.ctl.abort();
      const ctl = (this.ctl = new AbortController());
      this.mode = mode;
      this.setState(mode === "instant" ? "static" : "playing");
      try {
        for (;;) {
          this.reset();
          const c = this.ctx(ctl.signal, mode === "instant");
          await this.def.run(c);
          if (mode !== "loop") break;
          this.steps.forEach(li => { li.classList.remove("on"); li.classList.add("done"); });
          await c.wait(this.def.hold || 2600);
          this.stage.classList.add("fading");
          await c.wait(420);
        }
        if (this.ctl !== ctl) return;
        this.ctl = null;
        this.steps.forEach(li => li.classList.remove("on", "done"));
        if (this.cur) this.cur.classList.remove("show");
        this.shownStatic = true;
        this.setState("static");
      } catch (e) {
        if (e === ABORT) return;
        console.error(e);
        if (this.ctl === ctl) this.ctl = null;
      }
    }

    start() {
      if (this.ctl || this.userPaused || !this.visible || document.hidden) return;
      if (reduce.matches) {
        if (!this.shownStatic) this.run("instant");
        return;
      }
      this.run("loop");
    }

    stop() {
      if (!this.ctl) return;
      const once = this.mode === "once";
      this.ctl.abort();
      this.ctl = null;
      if (once) this.run("instant");
    }

    toggle() {
      if (this.state === "playing") {
        if (this.mode === "once" || reduce.matches) return this.stop();
        this.userPaused = true;
        if (this.ctl) { this.ctl.abort(); this.ctl = null; }
        this.stage.classList.remove("fading");
        this.setState("paused");
      } else if (this.state === "paused") {
        this.userPaused = false;
        if (this.visible && !document.hidden) this.run("loop");
        else this.setState("playing");
      } else {
        this.userPaused = false;
        this.run("once");
      }
    }

    setState(s) {
      this.state = s;
      if (!this.btn) return;
      const [icon, label, live] =
        s === "playing" ? ["pause", "Pause", "Animated demo"] :
        s === "paused" ? ["replay", "Replay", "Paused"] : ["play", "Play", "Final step shown"];
      this.btn.innerHTML = ico(icon) + `<span>${label}</span>`;
      this.btn.setAttribute("aria-label", `${label} the ${this.def.name} demo`);
      this.bar.classList.toggle("paused", s !== "playing");
      if (this.live) this.live.textContent = live;
    }

    /* What a scene script gets. Every helper checks for an abort first, so a paused or hidden demo stops at once. */
    ctx(signal, instant) {
      const D = this;
      const inner = this.inner;
      const chk = () => { if (signal.aborted) throw ABORT; };
      const wait = ms => {
        chk();
        if (instant) return Promise.resolve();
        return new Promise((res, rej) => {
          const ab = () => { clearTimeout(t); rej(ABORT); };
          const t = setTimeout(() => { signal.removeEventListener("abort", ab); res(); }, ms);
          signal.addEventListener("abort", ab, { once: true });
        });
      };
      const $ = s => inner.querySelector(s);
      const $$ = s => [...inner.querySelectorAll(s)];
      const pos = (el, fx = 0.5, fy = 0.5) => { // a point of el, in the stage's own unscaled pixels
        const ir = inner.getBoundingClientRect();
        const k = ir.width / D.w || 1;
        const r = el.getBoundingClientRect();
        return [(r.left - ir.left + r.width * fx) / k, (r.top - ir.top + r.height * fy) / k];
      };
      const hoverOff = () => $$(".mi.hover,.chip.hover,.hr.hover,.gbtn.hover").forEach(e => e.classList.remove("hover"));
      const place = (x, y, dur) => {
        D.cur.style.setProperty("--dur", dur + "ms");
        D.cur.style.setProperty("--x", x - 3 + "px");
        D.cur.style.setProperty("--y", y - 3 + "px");
        D.cx = x;
        D.cy = y;
      };
      const move = async (t, o = {}) => {
        chk();
        const el = Array.isArray(t) ? null : t;
        const [x, y] = el ? pos(el, o.fx ?? 0.5, o.fy ?? 0.5) : t;
        hoverOff();
        const dur = instant ? 0 : o.dur ?? clamp(Math.hypot(x - D.cx, y - D.cy) * 1.1 + 260, 320, 900);
        D.cur.classList.add("show");
        place(x, y, dur);
        await wait(dur);
        if (el && o.hover !== false) {
          const h = el.closest(".mi,.chip,.hr,.gbtn");
          if (h) h.classList.add("hover");
        }
      };
      const click = async (el, o = {}) => {
        const [x, y] = pos(el, o.fx ?? 0.5, o.fy ?? 0.5);
        if (Math.hypot(x - D.cx, y - D.cy) > 4 || !D.cur.classList.contains("show")) await move(el, o);
        else chk();
        if (!instant) {
          D.cur.classList.add("press");
          const ring = document.createElement("i");
          ring.className = "ring";
          ring.style.left = x + "px";
          ring.style.top = y + "px";
          inner.appendChild(ring);
          setTimeout(() => ring.remove(), 560);
          const hb = el.closest(".mbtn,.sb2,.ib,.gbtn");
          if (hb) { hb.classList.add("hit"); setTimeout(() => hb.classList.remove("hit"), 180); }
          await wait(130);
          D.cur.classList.remove("press");
        }
        if (o.then) o.then();
        await wait(o.after ?? 220);
      };
      const type = async (el, text, o = {}) => {
        const q = el.matches(".q") ? el : el.querySelector(".q") || el;
        if (instant) {
          chk();
          q.textContent += text;
          if (o.each) o.each(q.textContent);
          return;
        }
        for (const ch of text) {
          chk();
          q.textContent += ch;
          if (o.each) o.each(q.textContent);
          await wait((o.speed ?? 95) + Math.random() * (o.jitter ?? 60));
        }
      };
      const key = async (label, at, o = {}) => { // a key badge over the field it's pressed in
        chk();
        if (instant) return;
        const [x, y] = Array.isArray(at) ? at : pos(at, o.fx ?? 0.5, 0);
        const k = document.createElement("div");
        k.className = "keycap";
        k.textContent = label;
        k.style.left = x + "px";
        k.style.top = y - (o.dy ?? 44) + "px";
        inner.appendChild(k);
        setTimeout(() => k.remove(), 1050);
        await wait(o.after ?? 420);
      };
      const drag = async (sl, to, o) => {
        const { min, max, from = min, num, fmt = v => v.toFixed(2), onv, dur = 900 } = o;
        const p = v => clamp((v - min) / (max - min), 0, 1);
        const set = v => {
          sl.style.setProperty("--p", r2(p(v) * 1000) / 1000);
          if (num) num.textContent = fmt(v);
          if (onv) onv(v);
        };
        if (instant) { chk(); set(to); return; }
        await move(sl.querySelector(".sl-knob"));
        D.cur.classList.add("press");
        await wait(140);
        const track = sl.querySelector(".sl-track");
        const [tx, ty] = pos(track, 0, 0.5);
        const tw = track.getBoundingClientRect().width / (inner.getBoundingClientRect().width / D.w || 1);
        D.cur.classList.add("drag");
        sl.classList.add("drag");
        const N = 24;
        const dt = dur / N;
        for (let i = 1; i <= N; i++) {
          const v = from + (to - from) * easeIO(i / N);
          set(v);
          place(tx + tw * p(v), ty, dt);
          await wait(dt);
        }
        set(to);
        D.cur.classList.remove("drag", "press");
        sl.classList.remove("drag");
        await wait(160);
      };
      const step = i => {
        chk();
        D.steps.forEach((li, j) => { li.classList.toggle("on", j === i); li.classList.toggle("done", j < i); });
      };
      const cap = (label, text) => {
        chk();
        if (D.capEl) D.capEl.innerHTML = `<b>${esc(label)}</b><span class="t swap">${esc(text)}</span>`;
      };
      const toast = (text, o = {}) => {
        chk();
        const box = D.toastBox;
        if (instant) box.textContent = "";
        const t = document.createElement("div");
        t.className = "toast" + (o.ok ? " ok" : "");
        t.textContent = text;
        box.appendChild(t);
        if (!instant) setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 320); }, o.ms ?? 2800);
      };
      const toastsOut = () => [...D.toastBox.children].forEach(t => {
        if (instant) return t.remove();
        t.classList.add("out");
        setTimeout(() => t.remove(), 320);
      });
      const cursorOff = () => { hoverOff(); D.cur.classList.remove("show"); };
      return { $, $$, wait, pos, move, click, type, key, drag, step, cap, toast, toastsOut, cursorOff, hoverOff, chk, instant, w: D.w, h: D.h };
    }
  }

  /* ───────── Shared pieces of the game's UI ───────── */
  const symbol = (id, cls = "") => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
  const tabsHTML = on =>
    `<div class="gtabs"><span class="gtab native">${symbol("settings-keyboard-mouse", "mode-icon")}</span>` +
    `<span class="gtab native">${symbol("settings-controller", "mode-icon")}</span>` +
    `<span class="gtab native remembered">${symbol("settings-display-audio", "mode-icon")}</span>` +
    `<span class="gtab${on === "mods" ? " on" : ""}">Mods</span><span class="gtab${on === "xh" ? " on" : ""}">Crosshair</span></div>`;

  const footHTML =
    `<div class="gfoot"><i class="gf-egg"></i><span>Better HUD v${esc(VER)}</span>` +
    `<span class="gf-ico"><span class="gf-st">Up to date</span><i>${ico("update")}</i>` +
    `<i>${symbol("discord-logo")}</i><i>${symbol("youtube-logo")}</i><i>${symbol("github-logo")}</i></span>` +
    '<span class="gf-by">Created by Virojet</span></div>' +
    '<div class="gbtns"><span class="gbtn red">Cancel</span><span class="gbtn">Reset to Defaults</span><span class="gbtn blue">Confirm</span></div>';

  const dlg = (id, title, text, ph, ok, o = {}) => {
    const field = ph
      ? `<div class="dlg-in${o.code ? " code" : ""}"><span class="q" data-ph="${esc(ph)}">${esc(o.value || "")}</span><i class="caret"></i></div>`
      : "";
    return `<div class="dlg-ov" data-dlg="${id}" hidden><div class="dlg"><p class="dlg-t">${esc(title)}</p><p class="dlg-p">${esc(text)}</p>${field}` +
      `<div class="dlg-foot"><span class="gbtn blue">${esc(o.cancel || "Cancel")}</span><span class="gbtn ok">${esc(ok)}</span></div></div></div>`;
  };

  /* A crosshair: four arms at a gap, an optional center dot, a black outline under the fill. */
  const xhSVG = p => {
    const { c = "#fff", L = 19.5, W = 3.6, G = 8, dot = 0, ol = true, op = 1, arms = true } = p;
    const R = arms && L > 0 && W > 0 ? [[-G - L, -W / 2, L, W], [G, -W / 2, L, W], [-W / 2, -G - L, W, L], [-W / 2, G, W, L]] : [];
    if (dot) R.push([-dot / 2, -dot / 2, dot, dot]);
    const rect = ([x, y, w, h], e, fill) => `<rect x="${r2(x - e)}" y="${r2(y - e)}" width="${r2(w + 2 * e)}" height="${r2(h + 2 * e)}" fill="${fill}"/>`;
    return `<g opacity="${op}">${ol ? R.map(q => rect(q, 1.6, "#000")).join("") : ""}${R.map(q => rect(q, 0, c)).join("")}</g>`;
  };
  const GAME_XH = { c: "#fff", L: 9, W: 2.4, G: 5, ol: true };
  const WORLD =
    '<div class="gs-world"><i class="gs-sky"></i><i class="gs-hill gs-h1"></i><i class="gs-hill gs-h2"></i><i class="gs-tower"></i>' +
    '<i class="gs-tower2"></i><i class="gs-ground"></i><i class="gs-crate"></i></div><i class="gs-vig"></i>' +
    `<svg class="gs-xh" viewBox="-30 -30 60 60" aria-hidden="true">${xhSVG(GAME_XH)}</svg>`;

  /* ───────── 1. MODS tab and Advanced Settings ───────── */
  const SECTIONS = [
    ["hud", "HUD"], ["chat", "Chat"], ["effects", "Effects"], ["fps", "FPS & Ping"], ["menus", "Menus"],
    ["stats", "Stats"], ["gameplay", "Gameplay"], ["others", "Other Mods"], ["manage", "Manage"],
  ];
  const ADVANCED_PAGES = ["effects", "gameplay"];
  const PAGES = {
    hud: ["Choose which parts of the in-game HUD you see.", [
      ["Hide HP", "Hides the green health bar at the bottom center."],
      ["Hide Ammo & Grenades", "Hides the bullet ammo counter and the grenade inventory."],
      ["Hide Egg Count", "Hides your current egg count in the main account display."],
      ["Hide Best Streak", "Hides the shell streak notifications and counters."],
      ["Hide Game Stats", "Hides match headers, team scores and capture status widgets."],
      ["Hide Scoreboard", "Hides the player list in the top-left corner."],
      ["Hide Kill Feed", "Hides the kill feed in the top-right corner."],
      ["Hide Challenges", "Hides the Challenges list on the respawn screen."],
    ]],
    menus: ["Extras for the home screen, pause menu and inventory.", [
      ["Server Picker", "Adds a server region picker with live ping readouts to the home screen, beside Game Mode.", "", true],
      ["Match History Button", "Shows a Match History button beside the Server selector on the home screen.", "", true],
      ["Rejoin Button", "For 5 minutes after you leave a match, offers a Rejoin button on the home screen.", "", true],
      ["Auto-Accept Friend Requests", "Accepts every friend request you get, like Accept in the Friends window."],
      ["Auto-pick Best Server", "Waits for the region pings and switches to a substantially faster server.", "", true],
      ["Pause-Menu Volume Slider", "Adds an extra master volume slider directly under the pause weapon selection.", "", true],
      ["Pause-Menu FOV Slider", "Adds a Field of View slider with a Reset FOV button to the pause menu.", "", true],
      ["Favorite Stars", "Adds a star button to each inventory item so you can favorite it."],
      ["Only Show Favorites", "Filters the inventory to starred items."],
      ["Favorites First", "Sorts starred items to the front of the inventory."],
      ["Show Changed Tab", "Adds a Changed tab listing settings that differ from their defaults."],
      ["Advanced Settings", "Shows Effects and Gameplay in the sidebar and adds descriptions under Manage buttons."],
      ["Disable Toasts", "Hides Better HUD’s short pop-up messages at the top of the screen."],
      ["Quick Quit", "Leaves the match immediately when you click Quit in the pause menu."],
      ["Quick Team Switch", "Switches teams directly from the pause menu."],
    ]],
    effects: ["Choose which effects show during a match.", [
      ["Hide Explosion Fire", "Hides the fire from grenade and rocket explosions."],
      ["Hide Yolk Burst", "Hides the yolk burst when players crack."],
      ["Hide Damage Splats", "Hides the yolk and splat effects when players take damage."],
      ["Hide Bullet Splats", "Hides the marks from bullets hitting surfaces."],
      ["Hide Shell Burst", "Hides the shell fragments when players crack."],
      ["Hide Bullets", "Hides visible bullet projectiles."],
      ["Disable All Particles", "Hides the effects on this page together. Smoke stays visible."],
    ]],
    gameplay: ["Classic sounds, keys, fullscreen and fixes for bugs in the game.", [
      ["Legacy Sounds", "Restores the classic weapon and game sound effects."],
      ["Auto Fullscreen", "Goes fullscreen when you click into a match."],
      ["Tab Out Key", "", "key:Tab"],
      ["Game Fixes", "Workarounds for bugs in the game itself. The gear opens each fix.", "gear", true],
      ["Chick'n Winner Fix", "Brings back the Chick'n Winner panel if it opens blank.", "fix", true],
      ["Early Respawn Guard", "Keeps an early Play click from restarting the respawn countdown.", "fix", true],
      ["Blank Egg Fix", "Ignores an extra Leave Game confirmation click and redraws a blank egg.", "fix", true],
      ["Chat While Dead", "Pressing Enter right after you die opens chat without pressing Esc first.", "fix", true],
    ]],
    fps: ["Raise your frame rate and set up the FPS and ping readout.", [
      ["Uncap FPS", "Runs the game’s frames back to back while you’re spawned in.", "gear"],
      ["Target FPS", "", "limit:1000"],
      ["Menu FPS", "", "limit:1000"],
      ["Disable Anti-Aliasing", "Turns off edge smoothing. Reload to apply."],
      ["Hide FPS", "Hides the FPS display."],
      ["Hide Ping", "Hides the ping display."],
      ["Show Frametime (ms)", "Shows milliseconds per frame instead of FPS."],
      ["Show Session Time", "Shows how long you’ve been playing in this session."],
      ["Hide Box Background", "Removes the backdrop behind the FPS and ping readout."],
      ["Render Scale", "", "scale:0.25:4"],
      ["FPS Check", "", "btn:Run Check"],
    ]],
  };
  const MANAGE = [
    ["Copy Settings Code", "Copy all your MODS settings as a short code you can share or keep as a backup.", "copytext"],
    ["Import Settings Code", "Paste a settings code to load those MODS settings.", "dl"],
    ["Presets", "Load a ready set of settings (Performance, Clean HUD, Default) or one you saved.", "layers"],
    ["Save Settings as Preset", "Save your current MODS settings under a name, to load them again from Presets.", "save"],
    ["Save Backup File", "Save your settings, crosshairs and match history to a file.", "archive"],
    ["Load Backup File", "Restore data from a Better HUD backup.", "ul"],
    ["Copy Support Info", "Copy version, graphics and settings details for a bug report.", "support"],
    ["Welcome Guide", "Open the three-step setup again with quick switches, a starter crosshair and where everything is.", "compass"],
    ["Reset All Mod Settings", "Restore every MODS setting to its default.", "", true],
    ["Remove All Mod Data", "Delete everything Better HUD saved in this browser and start fresh.", "trash", true],
  ];

  const manageHTML = () => (
    '<div class="manage-language"><b>Language</b><span>English ' + ico("chev") + '</span></div>' +
    '<div class="manage-storage"><b>Local Storage</b><p>Better HUD: 186 B · History: 0 B · Crosshairs: 32 B<br>' +
    'This site: 238 B. Approximate sizes; browser limits vary. Save a backup before clearing data.</p>' +
    '<span class="manage-refresh">Refresh Usage</span></div>' +
    MANAGE.map(([title, tip, icon, danger]) => `<div class="manage-tile${danger ? " danger" : ""}">${icon ? ico(icon) : ""}<b>${esc(title)}</b><small>${esc(tip)}</small></div>`).join("")
  );

  const card = ([name, description, type = "", enabled = false]) => {
    const head = `data-k="${esc(name)}"><b>${esc(name)}</b>`;
    if (type.startsWith("btn:")) return `<div class="mi" ${head}<span class="mbtn">${esc(type.slice(4))}</span></div>`;
    if (type.startsWith("key:")) return `<div class="mi key-row" ${head}<span class="key-controls"><span class="num">${esc(type.slice(4))}</span><span class="key-clear">Clear</span></span></div>`;
    if (type.startsWith("limit:")) {
      return `<div class="mi sld" ${head}<div class="sl" style="--p:0"><span class="sl-min">Off</span>` +
        `<span class="sl-track"><i class="sl-fill"></i><i class="sl-knob"></i></span><span class="sl-max">${esc(type.slice(6))}</span></div><span class="num">Off</span></div>`;
    }
    if (type.startsWith("scale:")) {
      const [, min, max] = type.split(":").map(Number);
      return `<div class="mi sld" ${head}<div class="sl" style="--p:${(1 - min) / (max - min)}"><span class="sl-min">${min}</span>` +
        `<span class="sl-track"><i class="sl-fill"></i><i class="sl-knob"></i></span><span class="sl-max">${max}</span></div><span class="num">1.00</span></div>`;
    }
    const toggle = '<i class="tg"></i>';
    const control = type === "gear" ? `<span class="mi-ctl"><i class="gearb">${ico("gear")}</i>${toggle}</span>` : toggle;
    const fix = type.endsWith("fix");
    const classes = "mi" + (enabled ? " on" : "") + (fix ? " game-fix" : "") + (type === "unavailable-fix" ? " unavailable" : "");
    return `<div class="${classes}" ${fix ? "hidden " : ""}${head}<small>${esc(description)}</small>${control}</div>`;
  };

  function settingsHTML(active, shown) {
    const sidebar = SECTIONS.map(([id, name]) =>
      `<span class="chip${id === active ? " on" : ""}" data-p="${id}"${ADVANCED_PAGES.includes(id) ? " hidden" : ""}>${ico(id)}${esc(name)}</span>`).join("");
    const pages = SECTIONS.filter(([id]) => shown.includes(id)).map(([id, name]) => {
      const [description, items] = PAGES[id] || ["Back up, share or reset your MODS settings, or everything at once with a backup file.", []];
      const grid = id === "manage" ? manageHTML() : items.map(card).join("");
      return `<div class="pg" data-p="${id}"${id === active ? "" : " hidden"}><div class="sec-h"><b>${esc(name)}</b><small>${esc(description)}</small></div><div class="grid">${grid}</div></div>`;
    }).join("");
    return `<div class="gw modw"><i class="gw-x"></i><p class="gw-title">Settings</p>${tabsHTML("mods")}<div class="mods">` +
      `<div class="sb"><div class="sb-search">${ico("search")}<span class="q" data-ph="Search settings…"></span></div>${sidebar}</div>` +
      `<div class="mods-main">${pages}</div></div>${footHTML}</div>`;
  }

  const TOUR = {
    name: "Advanced Settings",
    hold: 2800,
    rest: [540, 570],
    html: () => settingsHTML("hud", ["hud", "menus", "effects", "gameplay", "manage"]),
    async run(c) {
      const tab = id => c.$(`.chip[data-p="${id}"]`);
      const pane = c.$(".mods-main");
      const open = id => c.click(tab(id), {
        then: () => {
          c.$$(".pg").forEach(page => (page.hidden = page.dataset.p !== id));
          c.$$(".chip").forEach(chip => chip.classList.toggle("on", chip.dataset.p === id));
          pane.scrollTop = 0;
        },
      });

      await c.wait(650);
      c.cap("Menus", "Open Menus in the MODS sidebar.");
      await open("menus");
      await c.wait(1000);
      const setting = c.$('.mi[data-k="Advanced Settings"]');
      pane.scrollTop = Math.max(0, setting.offsetTop - pane.clientHeight / 2);
      await c.wait(350);
      await c.click(setting.querySelector(".tg"), {
        then: () => {
          setting.classList.add("on");
          c.$(".mods").classList.add("advanced");
          ADVANCED_PAGES.forEach(id => (tab(id).hidden = false));
          c.cap("Advanced Settings", "Effects and Gameplay now appear in the sidebar.");
        },
      });
      await c.wait(1300);

      c.cap("Effects", "Find the particle and visual effect controls.");
      await open("effects");
      await c.wait(1450);
      c.cap("Gameplay", "Find Legacy Sounds, Auto Fullscreen, Tab Out Key and Game Fixes.");
      await open("gameplay");
      await c.wait(1000);
      const gear = c.$('.mi[data-k="Game Fixes"] .gearb');
      await c.click(gear, { then: () => {
        gear.classList.add("expanded");
        c.$$(".game-fix").forEach(row => (row.hidden = false));
      } });
      if (!c.instant) pane.scrollTop = pane.scrollHeight;
      await c.wait(1550);

      c.cap("Manage", "With Advanced Settings on, each Manage button shows its description.");
      await open("manage");
      await c.wait(1400);
      if (!c.instant) {
        const bottom = pane.scrollHeight - pane.clientHeight;
        for (const offset of [Math.max(0, bottom - pane.clientHeight + 36), bottom]) {
          pane.scrollTop = offset;
          await c.wait(1250);
        }
      }
    },
  };

  /* ───────── 2. Crosshair tab ───────── */
  const PF = [ // the profiles a player might have saved
    { c: "#ffffff", L: 19.5, W: 3.6, G: 8, ol: true },
    { c: "#ff3b30", arms: false, dot: 9, ol: true },
    { c: "#7886ff", L: 16, W: 5, G: 0, ol: true },
    { c: "#00e5ff", L: 30, W: 2.5, G: 12, ol: false },
    { c: "#ffe100", L: 14, W: 4, G: 5, dot: 4, ol: true },
  ];
  const PAL = ["#ffffff", "#000000", "#ff3b30", "#ff9a22", "#ffe100", "#7886ff", "#00e5ff", "#ff00ff"];
  const VALO_CODE = "0;P;c;6;h;0;d;1;z;3;0l;8;0o;3;0a;1;1b;0";
  const VALO = { c: "#ff00ff", L: 20, W: 5, G: 7.5, dot: 7.5, ol: false };
  const thumb = p => `<svg viewBox="-48 -48 96 96" aria-hidden="true">${xhSVG(p)}</svg>`;

  const CROSSHAIR = {
    name: "Crosshair tab",
    hold: 3000,
    rest: [600, 470],
    html() {
      const sw = ["sky", "gray", "black", "white"].map(b => `<i class="sw${b === "white" ? " on" : ""}" data-bg="${b}"></i>`).join("");
      const pfs = PF.map((p, i) => `<span class="pf${i ? "" : " on"}">${thumb(p)}</span>`).join("");
      const xr = (k, min, max, v) =>
        `<div class="xr" data-k="${k}"><b>${k}</b><div class="sl" style="--p:${r2((v - min) / (max - min))}"><span class="sl-min">${min}</span>` +
        `<span class="sl-track"><i class="sl-fill"></i><i class="sl-knob"></i></span><span class="sl-max">${max}</span><span class="num">${v.toFixed(2)}</span></div></div>`;
      return `<div class="gw xhw"><i class="gw-x"></i><p class="gw-title">Settings</p>${tabsHTML("xh")}<div class="xh">` +
        `<div class="xh-l"><span class="xh-lbl">Preview</span><div class="xh-prev" data-bg="white"><svg class="xh-svg" viewBox="-60 -60 120 120" aria-hidden="true">${xhSVG(PF[0])}</svg></div>` +
        `<div class="xh-row"><b>Background</b><span class="sw-pill">${sw}<span class="xh-hex">#ffffff</span></span></div>` +
        `<div class="xh-ph"><span class="xh-lbl">Profiles</span><span class="gal">${ico("grid")}Gallery<i>5</i></span></div>` +
        `<div class="xh-pfs">${pfs}</div>` +
        `<div class="xh-bar"><span class="xh-sel"><span>Default</span>${ico("chev")}</span><i class="ib">${ico("save")}</i><i class="ib">${ico("dup")}</i>` +
        `<i class="ib">${ico("ul")}</i><i class="ib imp">${ico("dl")}</i><i class="ib del">${ico("trash")}</i></div>` +
        '<div class="xh-undo"><span>Undo</span><span>Redo</span><span>Revert</span></div></div>' +
        '<div class="xh-r"><div class="mi on"><b>Enable Crosshair Customizer</b><small>Replace the game\'s crosshair with your own design.</small><i class="tg"></i></div>' +
        '<div class="sec-h"><b>Arms</b><small>Color, size and angle of the four arms.</small></div>' +
        '<div class="xh-list"><div class="xr"><b>Hide Arms</b><i class="tg"></i></div>' +
        `<div class="xr"><b>Color</b><span class="clr"><i style="background:#ffffff"></i><span>#ffffff</span></span>` +
        `<div class="pal" hidden>${PAL.map(h => `<i data-c="${h}" style="background:${h}"></i>`).join("")}</div></div>` +
        '<div class="xr on" data-k="Outline"><b>Outline</b><i class="tg"></i></div>' +
        `${xr("Length", 0, 3, 0.75)}${xr("Width", 0.05, 2, 0.3)}${xr("Opacity", 0, 1, 1)}</div></div></div></div>` +
        dlg("imp", "Import Crosshair", "Paste a crosshair code. It starts with X- or SSB-. Valorant codes (0;) and CS2 codes (CSGO-…) work too.", "X-…", "Next", { code: true }) +
        dlg("name", "Name Profile", "Give this crosshair profile a name.", "Profile name", "Save", { value: "Valorant_482" });
    },
    async run(c) {
      const P = { ...PF[0] };
      const svg = c.$(".xh-svg");
      const draw = () => (svg.innerHTML = xhSVG(P));
      const row = k => c.$(`.xr[data-k="${k}"]`);
      const clr = c.$(".clr");
      const pal = c.$(".pal");
      const setColor = hex => {
        clr.querySelector("i").style.background = hex;
        clr.querySelector("span").textContent = hex;
        P.c = hex;
        draw();
      };
      const setSlider = (k, v, min, max) => {
        const r = row(k);
        r.querySelector(".sl").style.setProperty("--p", r2((v - min) / (max - min)));
        r.querySelector(".num").textContent = v.toFixed(2);
      };

      c.step(0);
      await c.wait(700);
      const sky = c.$('.sw[data-bg="sky"]');
      await c.click(sky, {
        then: () => {
          c.$(".xh-prev").dataset.bg = "sky";
          c.$$(".sw").forEach(s => s.classList.toggle("on", s === sky));
          c.$(".xh-hex").textContent = "#8fd3ea";
        },
      });
      await c.wait(1000);

      c.step(1);
      const len = row("Length");
      const wid = row("Width");
      await c.drag(len.querySelector(".sl"), 1.45, { from: 0.75, min: 0, max: 3, num: len.querySelector(".num"), onv: v => { P.L = v * 26; draw(); } });
      await c.wait(350);
      await c.drag(wid.querySelector(".sl"), 0.6, { from: 0.3, min: 0.05, max: 2, num: wid.querySelector(".num"), onv: v => { P.W = v * 12; draw(); } });
      await c.wait(900);

      c.step(2);
      await c.click(clr, { then: () => (pal.hidden = false) });
      await c.wait(450);
      const yel = c.$('.pal i[data-c="#ffe100"]');
      await c.click(yel, { then: () => { yel.classList.add("on"); setColor("#ffe100"); } });
      await c.wait(250);
      pal.hidden = true;
      await c.wait(1000);

      c.step(3);
      const imp = c.$('[data-dlg="imp"]');
      const nm = c.$('[data-dlg="name"]');
      await c.click(c.$(".ib.imp"), { then: () => (imp.hidden = false) });
      await c.wait(500);
      const inp = imp.querySelector(".dlg-in");
      await c.click(inp, { then: () => inp.classList.add("focus") });
      await c.key("Ctrl + V", inp);
      inp.querySelector(".q").textContent = VALO_CODE;
      await c.wait(900);
      await c.click(imp.querySelector(".gbtn.ok"), {
        then: () => { imp.hidden = true; nm.hidden = false; nm.querySelector(".dlg-in").classList.add("focus"); },
      });
      await c.wait(1100);
      await c.click(nm.querySelector(".gbtn.ok"), {
        then: () => {
          nm.hidden = true;
          Object.assign(P, VALO);
          setColor(VALO.c);
          c.$$(".pf").forEach(p => p.classList.remove("on"));
          c.$(".xh-pfs").insertAdjacentHTML("beforeend", `<span class="pf on new">${thumb(VALO)}</span>`);
          c.$(".gal i").textContent = "6";
          c.$(".xh-sel > span").textContent = "Valorant_482";
          yel.classList.remove("on");
          row("Outline").classList.remove("on");
          setSlider("Length", 0.77, 0, 3);
          setSlider("Width", 0.42, 0.05, 2);
          c.toast('Imported profile "Valorant_482".', { ok: true });
        },
      });
      await c.move([640, 492]);
    },
  };

  /* ───────── 3. In-game chat ───────── */
  const CHAT_PLAYER = "YolkLord2";
  const CHAT_PLAYERS = ["EggPro64", "HardBoiled", "MapleEgg", "SunnySide7"];
  const CHAT_XH = { c: "#00e5ff", L: 31.2, W: 5.4, G: 8, ol: true };
  const CHAT_CODES = {
    crosshair: "X-Sc19fjSl3cSw19",
    friend: "ABC-123-DEF",
    link: "https://example.com/guide",
    join: "cask-zips-vent",
  };

  const message = (name, time, text, kind) => {
    const code = kind ? ` <span class="chat-code" data-code="${kind}">${esc(CHAT_CODES[kind])}</span>` : "";
    return `<div class="cm"><span class="ts">${time}</span><b class="cn">${esc(name)}:</b> ${esc(text)}${code}</div>`;
  };

  const CHAT = {
    name: "chat",
    hold: 1900,
    rest: [555, 315],
    html() {
      return `<div class="gscene chat-scene">${WORLD}<div class="chat"><div class="chat-log">` +
        message("SunnySide7", "19:38", "gg last round") + message("EggPro64", "19:39", "nice shot") +
        '</div><div class="sugg" hidden></div><div class="chat-in"><span class="q" data-ph="Press ENTER to chat"></span><i class="caret"></i></div></div>' +
        '<div class="chat-joining" hidden>Joining Game</div></div>' +
        `<div class="xtip" hidden>${thumb(CHAT_XH)}</div>` +
        dlg("save", "Save Crosshair", "Save the crosshair from chat as a profile. You can pick it in the Crosshair tab afterwards.", "Profile name", "Save", { value: "Chat_1" }) +
        dlg("friend", "Add Friend", `Send a friend request to ${CHAT_CODES.friend}?`, "", "Send") +
        dlg("link", "Open Link", `Open this link from chat in a new tab?\n\n${CHAT_CODES.link}\n\nOnly open links from people you trust.`, "", "Open") +
        dlg("join", "Join Game", `Leave this match and join ${CHAT_CODES.join}?`, "", "Join", { cancel: "Stay" });
    },
    async run(c) {
      const scene = c.$(".gscene");
      const log = c.$(".chat-log");
      const input = c.$(".chat-in");
      const q = input.querySelector(".q");
      const suggestions = c.$(".sugg");
      const keyAt = [c.w * 0.62, c.h * 0.89];
      const say = (...line) => {
        log.insertAdjacentHTML("beforeend", message(...line));
        log.scrollTop = log.scrollHeight;
      };
      const suggest = prefix => {
        const names = CHAT_PLAYERS.filter(name => name.toLowerCase().startsWith(prefix));
        suggestions.innerHTML = names.map((name, i) => `<div class="sg${i === 0 ? " on" : ""}">${esc(name)}</div>`).join("");
        suggestions.hidden = names.length === 0;
      };
      const code = kind => c.$(`.chat-code[data-code="${kind}"]`);
      const confirm = async (kind, dialogId = kind) => {
        const dialog = c.$(`[data-dlg="${dialogId}"]`);
        await c.click(code(kind), { then: () => {
          c.$(".xtip").hidden = true;
          dialog.hidden = false;
        } });
        await c.wait(1100);
        await c.click(dialog.querySelector(".ok"), { then: () => (dialog.hidden = true) });
      };

      await c.wait(850);
      say("MapleEgg", "19:40", `@${CHAT_PLAYER} nice shot`);
      c.step(0);
      // The active step represents the local chime. The game does not add a notification to the chat.
      await c.wait(950);
      await c.key("Enter", keyAt);
      input.classList.add("focus");
      await c.type(q, "@", { speed: 125 });
      suggest("");
      await c.wait(650);
      await c.type(q, "m", { speed: 125 });
      suggest("m");
      await c.wait(550);
      await c.key("Tab", keyAt);
      q.textContent = "@MapleEgg ";
      suggestions.hidden = true;
      await c.type(q, "gg", { speed: 90 });
      await c.key("Enter", keyAt);
      say(CHAT_PLAYER, "19:41", "@MapleEgg gg");
      q.textContent = "";
      input.classList.remove("focus");

      c.step(1);
      say("MapleEgg", "19:41", "try this", "crosshair");
      await c.wait(800);
      await c.key("Esc", keyAt);
      scene.classList.add("paused");
      log.scrollTop = log.scrollHeight;
      await c.wait(450);
      const crosshair = code("crosshair");
      await c.move(crosshair);
      const tip = c.$(".xtip");
      const [x, y] = c.pos(crosshair, 0.5, 0);
      tip.hidden = false;
      const tipTop = y - tip.offsetHeight - 8;
      tip.style.left = clamp(x - tip.offsetWidth / 2, 4, c.w - tip.offsetWidth - 4) + "px";
      tip.style.top = (tipTop < 4 ? y + 24 : tipTop) + "px";
      await c.wait(1000);
      await confirm("crosshair", "save");
      c.toast('Saved the crosshair as "Chat_1". Pick it in Settings ▸ CROSSHAIR.', { ok: true });
      await c.wait(1250);

      c.step(2);
      say("MapleEgg", "19:42", "add me", "friend");
      await c.wait(800);
      await confirm("friend");
      c.toast("Request sent!", { ok: true });
      await c.wait(1100);

      c.step(3);
      await c.key("Enter", keyAt);
      input.classList.add("focus");
      await c.type(q, CHAT_CODES.link, {
        speed: 45, jitter: 15, each: () => (input.scrollLeft = input.scrollWidth),
      });
      await c.key("Enter", keyAt);
      say(CHAT_PLAYER, "19:42", "", "link");
      q.textContent = "";
      input.classList.remove("focus");
      await c.wait(600);
      await confirm("link");
      await c.wait(700);

      c.step(4);
      say("MapleEgg", "19:42", "join this game", "join");
      await c.wait(800);
      if (c.instant) {
        c.toastsOut();
        return;
      }
      await confirm("join");
      const joining = c.$(".chat-joining");
      joining.hidden = false;
      await c.wait(1050);
      joining.hidden = true;
    },
  };

  function setupPingPreview() {
    const button = document.querySelector(".ping-preview");
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!button || !Audio) return;
    button.hidden = false;
    button.innerHTML = ico("speaker") + "<span>Hear ping</span>";

    let audio;
    let chime;
    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        audio ??= new Audio();
        await audio.resume();
        if (!chime) {
          // The released mod's two-note mention sound at its default ping volume.
          const rate = audio.sampleRate;
          chime = audio.createBuffer(1, Math.round(rate * 0.42), rate);
          const samples = chime.getChannelData(0);
          const fade = Math.round(rate * 0.03);
          for (const [start, hz] of [[0, 1046.5], [0.085, 1568]]) {
            for (let i = Math.ceil(start * rate); i < samples.length; i++) {
              const time = i / rate - start;
              const phase = time * 2 * Math.PI * hz;
              const envelope = Math.min(1, time / 0.004) * Math.exp(-11 * time);
              samples[i] += (Math.sin(phase) + 0.25 * Math.sin(2 * phase)) * envelope * 0.24;
            }
          }
          for (let i = 0; i < fade; i++) samples[samples.length - 1 - i] *= i / fade;
        }
        const source = audio.createBufferSource();
        source.buffer = chime;
        source.connect(audio.destination);
        source.onended = () => {
          source.disconnect();
          button.disabled = false;
        };
        source.start();
      } catch {
        button.disabled = false;
      }
    });
  }
  setupPingPreview();

  /* ───────── 4. Match History and Progress ───────── */
  // [name, map · mode · server, played, length, K, D, other players (search only)]
  const NEW_MATCH = ["plum-dock-wave", "Castle · Teams · US East", "Nov 21 · 19:42", "5m 5s", 14, 6, "masterchick79 eggpro64 birdnoob1 shellshock99 sunnyside7 hardboiled poachedpro"];
  const MATCHES = [
    ["Scrim vs Yolk Squad", "fern-gale-coin · Dirt · Capture the Spatula · US East", "Nov 21 · 18:57", "9m 12s", 9, 7, "masterchick79 sunnyside7 eggpro64"],
    ["lime-rust-hawk", "Shipyard · Free for All · US Central", "Nov 20 · 21:16", "6m 40s", 21, 11, "crackedjack sizzlepan omeletdu"],
    ["pine-sock-volt", "Castle · King of the Coop · US East", "Nov 20 · 20:31", "8m 2s", 6, 8, "henhouse scrambler eggward"],
    ["dawn-mint-grit", "Moonbase · Teams · Germany", "Nov 19 · 22:05", "5m 48s", 12, 5, "masterchick79 birdnoob1 yolkster"],
    ["reef-tusk-glow", "Castle · Teams · US East", "Nov 19 · 21:12", "5m 31s", 17, 9, "benedict shellby fryday"],
    ["jade-fork-loom", "Dirt · Free for All · US West", "Nov 18 · 19:03", "7m 15s", 10, 10, "frypan kluckers"],
  ];
  const hrow = (m, cls = "") =>
    `<div class="hr${cls}" data-s="${esc(`${m[0]} ${m[1]} ${m[6]}`.toLowerCase())}"><div><div class="hr-name">${esc(m[0])}</div><div class="hr-sub">${esc(m[1])}</div></div>` +
    `<div class="hr-when"><b>${m[2]}</b><small>${m[3]}</small></div><div class="hr-kd"><b>${m[4]} / ${m[5]}</b><small>KDR ${(m[4] / Math.max(1, m[5])).toFixed(2)}</small></div></div>`;

  const progressHTML = (range = "50") => {
    const R = rng(57);
    const allM = [];
    for (let i = 0; i < 56; i++) { // KDR climbing from about 1.4 to 2.5, with match-to-match noise
      const kdr = Math.max(0.35, 1.4 + 1.1 * (i / 55) + (R() - 0.5) * 1.5);
      const d = 3 + Math.floor(R() * 8);
      allM.push({ k: Math.round(kdr * d), d });
    }
    allM.push({ k: 14, d: 6 }); // the match just played (57th)
    const lim = range === "all" ? 0 : +range || 50;
    const M = lim ? allM.slice(-lim) : allM;
    const W = 660, H = 144, L = 40, RM = 14, T = 10, B = 24, pw = W - L - RM, ph = H - T - B;
    const kd = m => m.k / Math.max(1, m.d);
    const top = Math.max(4, Math.ceil(Math.max(...M.map(kd))));
    const X = i => r2(L + (i / Math.max(1, M.length - 1)) * pw);
    const Y = v => r2(T + ph - (Math.min(v, top) / top) * ph);
    const win = M.length <= 50 ? 5 : Math.max(10, Math.round(M.length / 50) * 5);
    let s = "";
    [0, top / 2, top].forEach(v => { s += `<line class="grid-l" x1="${L}" x2="${W - RM}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 9}" y="${Y(v) + 3.5}" text-anchor="end">${v}</text>`; });
    s += `<line class="even" x1="${L}" x2="${W - RM}" y1="${Y(1)}" y2="${Y(1)}"/><text x="${W - RM}" y="${Y(1) - 5}" text-anchor="end">Even</text>`;
    const avg = M.map((_, i) => {
      const w = M.slice(Math.max(0, i - (win - 1)), i + 1);
      return w.reduce((a, m) => a + m.k, 0) / Math.max(1, w.reduce((a, m) => a + m.d, 0));
    });
    s += M.slice(0, -1).map((m, i) => `<circle class="dot" cx="${X(i)}" cy="${Y(kd(m))}" r="4" style="--i:${i}"/>`).join("");
    s += `<path class="avg" pathLength="1" d="M${avg.map((v, i) => `${X(i)},${Y(v)}`).join("L")}"/>`;
    s += `<circle class="dot hi" cx="${X(M.length - 1)}" cy="${Y(kd(M[M.length - 1]))}" r="5.5" style="--i:${M.length - 1}"/>`;
    s += `<text x="${L}" y="${H - 6}">Older</text><text x="${W - RM}" y="${H - 6}" text-anchor="end">Latest</text>`;
    const sum = a => a.reduce((x, m) => [x[0] + m.k, x[1] + m.d], [0, 0]);
    const [k1, d1] = sum(allM.slice(-10));
    const prior = allM.length >= 20 ? allM.slice(-20, -10) : allM.slice(0, -10);
    const [k0, d0] = sum(prior);
    const rangePills = [["50", "50"], ["100", "100"], ["250", "250"], ["all", "All"]]
      .map(([v, lbl]) => `<span${range === v ? ' class="on"' : ""} data-prog-range="${v}">${lbl}</span>`).join("");
    const spanTxt = M.length < allM.length ? `last ${M.length} of ${allM.length} matches` : `${allM.length} matches`;
    const table = (title, col, rows, extraCls, info) =>
      `<div class="pcard${extraCls ? " " + extraCls : ""}"><div class="team-hdr"><span class="team-name">${title}</span>${info ? `<span class="team-info">${info}</span>` : ""}</div><table class="pt"><thead><tr><th>${col}</th><th>Matches</th><th>KDR</th></tr></thead>` +
      `<tbody>${rows.map(([n, g, k]) => `<tr><td>${n}</td><td>${g}</td><td>${k}</td></tr>`).join("")}</tbody></table></div>`;
    return `<div class="prog" hidden><div class="pcard"><div class="team-hdr"><span class="team-name">KDR by match</span><span class="team-info">${spanTxt}</span>` +
      `<span class="prog-ctrls"><span class="seg seg-range" role="group" aria-label="Range">${rangePills}</span>` +
      '<span class="seg" role="group" aria-label="Show"><span class="on">KDR</span><span>Kills</span></span></span></div>' +
      `<svg class="chart" viewBox="0 0 ${W} ${H}" aria-hidden="true">${s}</svg>` +
      `<div class="prog-foot"><span>Dots: each match with 2+ kills or 3+ deaths · line: average of the last ${win}</span><span class="trend">Last 10: KDR ${(k1 / d1).toFixed(2)} · ${allM.length >= 20 ? "prior 10" : "before them"}: ${(k0 / d0).toFixed(2)}</span></div></div>` +
      '<div class="ptbls">' +
      table("By map", "Map", [["Castle", 21, "2.31"], ["Shipyard", 11, "1.84"], ["Moonbase", 9, "2.12"]]) +
      table("By mode", "Mode", [["Teams", 27, "2.24"], ["Free for All", 12, "1.71"], ["Capture the Spatula", 7, "2.05"]]) +
      "</div>" +
      table("By session", "Session", [["Today · 19:20", 6, "2.41"], ["Yesterday · 21:05", 9, "2.08"], ["Nov 25 · 18:40", 5, "1.86"]], "psess", "30 min gap") +
      "</div>";
  };

  const HISTORY = {
    name: "Match History",
    hold: 2800,
    rest: [560, 470],
    html() {
      return `<div class="sp"><div class="sp-head"><span class="sp-name">Match History</span><span class="spc">` +
        '<span class="c strong" data-c="games">56 games · last 100 saved</span><span class="c" data-c="kd">598 / 295</span><span class="c strong">KDR 2.03</span></span>' +
        `<span class="sp-acts"><i class="sb2" data-a="prog">${ico("chart")}</i><i class="sb2">${ico("dl")}</i><i class="sb2 danger">${ico("trash")}</i><i class="sb2 danger">${ico("x")}</i></span></div>` +
        `<div class="hist"><div class="sp-filters"><span class="sp-search">${ico("search")}<span class="q" data-ph="Search matches, players, maps…"></span><i class="caret"></i></span>` +
        `<span class="dd">All modes${ico("chev")}</span><span class="dd">All maps${ico("chev")}</span><span class="dd">${ico("cal")}</span></div>` +
        '<div class="sp-colhd"><span>Match</span><span>Played</span><span>K / D</span></div>' +
        `<div class="sp-list">${MATCHES.map(m => hrow(m)).join("")}</div></div>${progressHTML()}</div>`;
    },
    async run(c) {
      const list = c.$(".sp-list");
      const games = c.$('[data-c="games"]');
      const ALL = "57 games · last 100 saved";
      const filter = q => {
        q = q.trim().toLowerCase();
        let n = 0;
        c.$$(".hr").forEach(r => { const ok = !q || r.dataset.s.includes(q); r.hidden = !ok; n += ok; });
        games.textContent = q ? `${n} of 57 games` : ALL;
      };

      c.step(0);
      await c.wait(1100);
      list.insertAdjacentHTML("afterbegin", hrow(NEW_MATCH, " new"));
      games.textContent = ALL;
      c.$('[data-c="kd"]').textContent = "612 / 301";
      await c.wait(1900);

      c.step(1);
      const sr = c.$(".sp-search");
      await c.click(sr, { fx: 0.3, then: () => sr.classList.add("focus") });
      await c.type(sr, "master", { speed: 120, each: filter });
      await c.wait(1900);

      c.step(2);
      await c.key("Esc", sr, { fx: 0.3 });
      sr.querySelector(".q").textContent = "";
      sr.classList.remove("focus");
      filter("");
      await c.wait(600);
      await c.click(c.$('[data-a="prog"]'), {
        then: () => {
          c.$(".sp-name").textContent = "Progress";
          c.$(".hist").hidden = true;
          c.$(".prog").hidden = false;
          c.$(".sp-acts").innerHTML = `<i class="sb2">${ico("list")}</i><i class="sb2 danger">${ico("x")}</i>`;
        },
      });
      await c.wait(2200);
      // All: every saved match in the chart (drawn again), then down to By session. Instant / reduced motion ends here.
      await c.click(c.$('[data-prog-range="all"]'), {
        then: () => {
          const old = c.$(".prog");
          old.insertAdjacentHTML("afterend", progressHTML("all"));
          old.remove();
          c.$(".prog").hidden = false;
        },
      });
      await c.wait(2400);
      const prog = c.$(".prog");
      await c.move(prog, { fx: 0.62, fy: 0.6 });
      const end = prog.scrollHeight - prog.clientHeight;
      for (let i = 1; end > 0 && i <= 20; i++) { // scroll down to By session, like a mouse wheel
        prog.scrollTop = Math.round(end * easeIO(i / 20));
        await c.wait(40);
      }
      if (c.instant) prog.scrollTop = end;
      c.cursorOff();
      await c.wait(3200);
    },
  };

  /* ───────── 5. Share: Copy as Text into a group chat ───────── */
  const TEAMS = [
    { name: "Blue Team", cls: "blue", p: [{ n: "YolkLord2", k: 14, d: 6, me: true }, { n: "EggPro64", k: 11, d: 7 }, { n: "BirdNoob1", k: 7, d: 9 }, { n: "ShellShock99", k: 4, d: 10 }] },
    { name: "Red Team", cls: "red", p: [{ n: "MasterChick79", k: 12, d: 8 }, { n: "SunnySide7", k: 9, d: 10 }, { n: "HardBoiled", k: 8, d: 9 }, { n: "PoachedPro", k: 3, d: 9 }] },
  ];
  const kdr = p => (p.k / Math.max(1, p.d)).toFixed(2);
  /* 09-stats-ui _stMatchText: per team a line, then #, Player, K, D, KDR in columns two spaces apart. */
  const matchText = () => TEAMS.map(t => {
    const rows = [...t.p].sort((a, b) => b.k - a.k || a.d - b.d)
      .map((p, i) => [String(i + 1), (p.n.length > 20 ? p.n.slice(0, 19) + "…" : p.n) + (p.me ? " (me)" : ""), String(p.k), String(p.d), kdr(p)]);
    const all = [["#", "Player", "K", "D", "KDR"], ...rows];
    const wd = all[0].map((_, j) => Math.max(...all.map(r => r[j].length)));
    const line = r => r.map((v, j) => (j === 1 ? v.padEnd(wd[j]) : v.padStart(wd[j]))).join("  ").trimEnd();
    return [`${t.name} · ${t.p.length} players`, ...all.map(line)].join("\n");
  }).join("\n\n");
  const teamHTML = t =>
    `<div class="team ${t.cls}"><div class="team-hdr"><span class="team-name">${t.name}</span><span class="team-info">${t.p.length} players</span></div>` +
    '<table><thead><tr><th>#</th><th>Player</th><th>K</th><th>D</th><th>KDR</th></tr></thead><tbody>' +
    t.p.map((p, i) => `<tr${p.me ? ' class="me"' : ""}><td class="rk">${i + 1}</td><td>${p.n}</td><td>${p.k}</td><td>${p.d}</td><td>${kdr(p)}</td></tr>`).join("") +
    "</tbody></table></div>";

  const SHARE = {
    name: "Copy as Text",
    hold: 3400,
    rest: [300, 420],
    html() {
      const chips = ["Castle", "US East", "Teams", "Nov 21 · 19:42", "5m 5s"].map(t => `<span class="c">${t}</span>`).join("");
      return `<div class="gscene paused">${WORLD}</div><div class="sp fit"><div class="sp-head"><span class="spc"><span class="c strong">plum-dock-wave</span>${chips}</span>` +
        `<span class="sp-acts"><i class="sb2" data-a="text">${ico("copytext")}</i><i class="sb2">${ico("image")}</i><i class="sb2">${ico("dl")}</i><i class="sb2 danger">${ico("x")}</i></span></div>` +
        `<div class="teams">${TEAMS.map(teamHTML).join("")}</div></div>` +
        '<div class="dc"><div class="dc-head"><span>#</span>scrim-results</div><div class="dc-msgs">' +
        '<div class="dc-msg"><span class="dc-av">E</span><div><div class="dc-name">EggPro64<small>Today at 19:46</small></div><div class="dc-text">who won the scrim?</div></div></div>' +
        '</div><div class="dc-input">Message #scrim-results</div></div>';
    },
    async run(c) {
      c.step(0);
      await c.wait(1600);

      c.step(1);
      await c.click(c.$('[data-a="text"]'), { then: () => c.toast("Match copied as text.", { ok: true }) });
      await c.wait(1300);

      c.step(2);
      c.toastsOut();
      c.$(".sp").classList.add("back");
      c.$(".dc").classList.add("in");
      await c.wait(800);
      const inp = c.$(".dc-input");
      await c.click(inp, { fx: 0.3, then: () => inp.classList.add("focus") });
      await c.key("Ctrl + V", inp, { fx: 0.3 });
      c.$(".dc-msgs").insertAdjacentHTML("beforeend",
        '<div class="dc-msg"><span class="dc-av egg"><svg aria-hidden="true"><use href="#egg"/></svg></span><div><div class="dc-name">YolkLord2<small>Today at 19:48</small></div>' +
        '<div class="dc-text"><b>plum-dock-wave</b> · Castle · US East · Teams · Nov 21 · 19:42 · 5m 5s</div>' +
        `<pre class="dc-code">${esc(matchText())}</pre></div></div>`);
      inp.classList.remove("focus");
      await c.wait(700);
      c.cursorOff();
      await c.wait(600);
    },
  };

  /* ───────── 6. FPS Check and Render Scale ───────── */
  const FC_DLG =
    '<div class="dlg-ov" data-dlg="fc" hidden><div class="dlg fc"><p class="dlg-t">FPS Check</p><p class="dlg-p">Found one thing holding your FPS back.</p><div class="fc-body">' +
    '<p class="fc-sub">Worth fixing</p><div class="fc-item"><b>Your faster graphics card isn\'t being used</b>The game runs on Intel UHD Graphics 620, but this PC also has an NVIDIA graphics card.</div>' +
    '<p class="fc-sub">Might help</p><div class="fc-item"><b>Raise Render Scale</b>At 1.5 the game draws two-thirds of the width and height.</div>' +
    '<p class="fc-sub">Details</p><dl class="fc-facts"><dt>Graphics</dt><dd>Intel UHD Graphics 620</dd><dt>Frame rate in the menu</dt><dd>36 FPS</dd>' +
    '<dt>Last match</dt><dd>41 FPS average</dd><dt>Render Scale</dt><dd>1</dd><dt>Anti-aliasing</dt><dd>On</dd></dl></div>' +
    '<div class="dlg-foot"><span class="gbtn">Copy</span><span class="gbtn blue fc-close">Close</span></div></div></div>';

  const FPS = {
    name: "FPS Check",
    hold: 2700,
    rest: [640, 490],
    html: () => settingsHTML("fps", ["fps"]) + FC_DLG,
    async run(c) {
      const check = c.$('.mi[data-k="FPS Check"] .mbtn');
      const scale = c.$('.mi[data-k="Render Scale"]');
      const dialog = c.$('[data-dlg="fc"]');
      const page = c.$(".mods-main");

      c.step(0);
      await c.wait(850);
      page.scrollTop = page.scrollHeight;
      await c.wait(450);
      await c.click(check, { then: () => (check.textContent = "Checking…") });
      await c.wait(850);
      check.textContent = "Run Check";

      c.step(1);
      dialog.hidden = false;
      await c.wait(2200);
      await c.click(dialog.querySelector(".fc-close"), { then: () => (dialog.hidden = true) });

      c.step(2);
      await c.drag(scale.querySelector(".sl"), 1.5, {
        from: 1, min: 0.25, max: 4, num: scale.querySelector(".num"),
        fmt: v => (Math.round(v * 20) / 20).toFixed(2),
      });
      await c.wait(700);
    },
  };

  /* ───────── 7. Server Picker beside Game Mode ───────── */
  const REGIONS = [["Singapore", 112], ["US West", 92], ["Sydney", 212], ["US East", 38], ["Germany", 284], ["Chile", 330]];
  const START_REGION = "Singapore";

  const SERVERS = {
    name: "Server Picker",
    hold: 2800,
    rest: [500, 245],
    html() {
      return '<div class="home"><div class="home-btns"><span class="gbtn blue home-play"><span>Play with<br>Friends!</span></span>' +
        `<span class="gbtn home-play">${ico("play")}Play</span><div class="gm"><b>Game Mode</b><span>Captula the Spatula</span></div>` +
        `<div class="gm srv"><b>Server</b><span class="cur">${START_REGION}</span><ul class="gm-list" hidden>` +
        REGIONS.map(([region]) => `<li class="gm-opt${region === START_REGION ? " sel" : ""}" data-region="${esc(region)}"><span class="ck">✓</span>${esc(region)}<span class="ping">-</span></li>`).join("") +
        `</ul></div><span class="home-history">${ico("history")}</span></div></div>`;
    },
    async run(c) {
      const server = c.$(".gm.srv");
      const list = c.$(".gm-list");
      const options = c.$$(".gm-opt");

      c.step(0);
      await c.wait(650);
      await c.click(server, { then: () => {
        server.classList.add("open");
        list.hidden = false;
      } });
      for (const [index, [, ms]] of REGIONS.entries()) {
        const ping = options[index].querySelector(".ping");
        ping.textContent = ms + "ms";
        ping.classList.add(ms < 100 ? "good" : ms < 150 ? "fair" : "high");
        await c.wait(170);
      }
      await c.wait(1000);

      c.step(1);
      const [best, ms] = REGIONS.reduce((fastest, region) => (region[1] < fastest[1] ? region : fastest));
      server.querySelector(".cur").textContent = best;
      options.forEach(option => option.classList.toggle("sel", option.dataset.region === best));
      c.toast(`Switched to ${best} (${ms} ms), the region with the lowest ping.`);
      await c.move([180, 245]);
    },
  };

  const DEFS = { tour: TOUR, crosshair: CROSSHAIR, chat: CHAT, history: HISTORY, share: SHARE, fps: FPS, servers: SERVERS };

  /* ───────── Start the demos: only while at least 30% on screen ───────── */
  document.querySelectorAll(".stage[data-demo]").forEach(stage => {
    const def = DEFS[stage.dataset.demo];
    if (!def) return;
    try { BH.demos.push(new Demo(stage, def)); } catch (e) { console.error(e); }
  });
  const sio = new IntersectionObserver(entries => {
    for (const e of entries) {
      const d = e.target._demo;
      if (!d) continue;
      if (e.intersectionRatio >= 0.3) { d.visible = true; d.start(); }
      else if (e.intersectionRatio < 0.08) { d.visible = false; d.stop(); }
    }
  }, { threshold: [0, 0.08, 0.3] });
  BH.demos.forEach(d => sio.observe(d.stage));
  document.addEventListener("visibilitychange", () => BH.demos.forEach(d => (document.hidden ? d.stop() : d.start())));
  const onReduce = () => BH.demos.forEach(d => {
    if (d.ctl) { d.ctl.abort(); d.ctl = null; }
    d.userPaused = false;
    d.shownStatic = false;
    d.mode = "";
    d.setState(reduce.matches ? "static" : "playing");
    d.start();
  });
  if (reduce.addEventListener) reduce.addEventListener("change", onReduce);

  /* ───────── Page: nav, active section, reveal on scroll, logo entrance ───────── */
  const nav = document.getElementById("nav");
  const onScroll = () => nav && nav.classList.toggle("solid", scrollY > 30);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  const links = [...document.querySelectorAll(".nav-links a")];
  const alias = { share: "stats" };
  const nio = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const id = alias[e.target.id] || e.target.id;
      links.forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + id));
    }
  }, { rootMargin: "-45% 0px -54% 0px" });
  document.querySelectorAll("main > section[id]").forEach(s => nio.observe(s));

  // Titles come in word by word: each word, with any tag or punctuation stuck to it, gets a .wd span and its place in
  // --w. Real spaces stay between the words, so the text reads the same to screen readers, find and copy.
  const splitWords = el => {
    const words = [];
    let cur = null;
    for (const node of [...el.childNodes]) {
      if (node.nodeType !== 3) { (cur = cur || []).push(node); continue; }
      for (const part of node.textContent.split(/(\s+)/)) {
        if (!part) continue;
        if (/^\s+$/.test(part)) { if (cur) words.push(cur); cur = null; }
        else (cur = cur || []).push(document.createTextNode(part));
      }
    }
    if (cur) words.push(cur);
    el.textContent = "";
    words.forEach((nodes, i) => {
      if (i) el.append(" ");
      const w = document.createElement("span");
      w.className = "wd";
      w.style.setProperty("--w", i);
      w.append(...nodes);
      el.append(w);
    });
  };
  try {
    document.querySelectorAll(".hero-title, .scene-copy h2, h2.rvg").forEach(splitWords);
    // Steps, buttons and facts come in one after another (--i).
    document.querySelectorAll(".steps, .ctas, .facts").forEach(list => [...list.children].forEach((el, i) => el.style.setProperty("--i", i)));
  } catch (e) { console.error(e); }

  // Reveal: what comes on screen together comes in together, top to bottom and left to right, one beat apart (--d);
  // a big batch is squeezed so its last item still starts within about 0.6 s.
  const seenReveals = new WeakSet();
  const reveal = (el, index = 0) => {
    if (el.classList.contains("in")) return;
    el.style.setProperty("--d", index);
    el.style.setProperty("--reveal-rate", seenReveals.has(el) ? REVEAL_REVISIT_SPEED : 1);
    seenReveals.add(el);
    el.classList.add("in");
  };
  const rio = new IntersectionObserver(entries => {
    const batch = entries.filter(e => e.isIntersecting && !e.target.classList.contains("in")).map(e => {
      const r = e.target.getBoundingClientRect();
      return { el: e.target, row: Math.round(r.top / 12), left: r.left };
    });
    batch.sort((a, b) => a.row - b.row || a.left - b.left);
    const f = batch.length > 8 ? 7 / (batch.length - 1) : 1;
    batch.forEach(({ el }, k) => reveal(el, r2(k * f)));
  }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
  // Replay: a reveal rearms only once it has left the screen completely (threshold 0, no margin), so it plays again
  // when it comes back from either direction, and hovering near the reveal line never makes it flicker.
  const xio = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting && !reduce.matches && !e.target.contains(document.activeElement)) e.target.classList.remove("in");
  }), { threshold: 0 });
  // Keyboard: whatever gets focus is shown at once, even before its reveal line.
  document.addEventListener("focusin", e => {
    const el = e.target.closest && e.target.closest(".rv, .rvg");
    if (el) reveal(el);
  });
  // At the very end of the page nothing can scroll past the line 8% above the bottom: show whatever is left.
  addEventListener("scroll", () => {
    if (innerHeight + scrollY < document.documentElement.scrollHeight - 4) return;
    document.querySelectorAll(".rv:not(.in), .rvg:not(.in)").forEach(el => {
      if (el.getBoundingClientRect().bottom > 0) reveal(el);
    });
  }, { passive: true });
  BH.page = true; // the head script keeps html.motion only once this is set
  if (reduce.addEventListener) reduce.addEventListener("change", () => root.classList.toggle("motion", !reduce.matches));

  // The hero comes in once its fonts are in (at most 1.5 s), and the reveals start with it.
  const ready = () => {
    root.classList.add("ready");
    document.querySelectorAll(".rv, .rvg").forEach(el => { rio.observe(el); xio.observe(el); });
  };
  const fontLoad = document.fonts && document.fonts.load
    ? Promise.all([document.fonts.load('400 100px "Luckiest Guy"', "BETTER HUD"), document.fonts.ready]) : Promise.resolve();
  Promise.race([fontLoad, new Promise(r => setTimeout(r, 1500))]).then(ready, ready);
})();
