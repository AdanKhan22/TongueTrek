// A small canvas globe: drag, zoom, light up, and unroll into a flat map.
import { geoOrthographic, geoNaturalEarth1, geoNaturalEarth1Raw, geoOrthographicRaw, geoProjection, geoPath, geoContains, geoBounds, geoDistance } from "d3-geo";
import { feature, mesh } from "topojson-client";
import atlas from "../data/map.json";
import { places } from "./engine.js";

export const land = feature(atlas, atlas.objects.countries).features;
export const borders = mesh(atlas, atlas.objects.countries, (a, b) => a !== b);
export const dots = places.filter((p) => p.dot);
const bounds = new Map(land.map((f) => [f, geoBounds(f)]));

export const COLORS = {
  ocean: "#1b4cb0",
  land: "#6ea3f5",
  tier: { 0: "#6ea3f5", 1: "#8fcbd2", 2: "#bfe08a", 3: "#ffd43d" },
  preview: "#ffffff",
};
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const easeOut = (t) => 1 - Math.pow(1 - t, 4);
const easeInOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - Math.pow(-2 * t + 2, 3) / 2);
const MAP_WIDTH = 5.5; // natural earth raw width, in radians of scale

export class Globe {
  constructor(canvas, { onFrame, onPick, onHover }) {
    Object.assign(this, { canvas, onFrame, onPick, onHover });
    this.ctx = canvas.getContext("2d");
    this.calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.rotation = [-20, -18];
    this.zoom = this.zoomGoal = 1;
    this.panY = 0; // flat map only: the globe tilts instead
    this.unroll = 0; // 0 globe, 1 flat map
    this.colors = new Map(places.map((p) => [p.id, { now: rgb(COLORS.land), from: rgb(COLORS.land), to: rgb(COLORS.land), hex: COLORS.land, at: 0 }]));
    this.idleAt = 0;
    this.pointers = new Map();
    this.listen();
    this.resizer = new ResizeObserver(() => this.resize());
    this.resizer.observe(canvas);
    this.resize();
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.resizer.disconnect();
    this.abort.abort();
  }

  resize() {
    const { width, height } = this.canvas.getBoundingClientRect();
    if (!width || !height) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    this.w = width; this.h = height; this.ratio = ratio;
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.wake();
  }

  wake() {
    if (!this.raf) this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  project() {
    const { w, h, zoom } = this;
    const t = easeInOut(this.unroll);
    const r0 = Math.min(w * 0.425, h * 0.42);
    const r1 = Math.min(w / MAP_WIDTH, h / 3);
    let p;
    if (t === 0) p = geoOrthographic().clipAngle(90);
    else if (t === 1) p = geoNaturalEarth1();
    else {
      p = geoProjection((x, y) => {
        const a = geoOrthographicRaw(x, y);
        const b = geoNaturalEarth1Raw(x, y);
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      }).clipAngle(90 + t * 89.5);
    }
    const phi = this.rotation[1] * (1 - t);
    return p.rotate([this.rotation[0], phi]).scale((r0 + (r1 - r0) * t) * zoom).translate([w / 2, h / 2 + this.panY * t]).precision(t > 0 && t < 1 ? 0 : 0.4);
  }

  frame(time) {
    this.raf = 0;
    // After a pause the gap is meaningless, so count it as one ordinary frame.
    const gap = time - (this.last ?? time);
    const dt = gap > 0 && gap < 250 ? Math.min(gap, 60) : 16;
    this.last = time;
    let busy = false;

    if (this.flight) {
      const f = this.flight;
      const t = clamp((time - f.start) / f.ms, 0, 1);
      const e = easeInOut(t);
      this.rotation = [f.from[0] + f.turn * e, f.from[1] + (f.to[1] - f.from[1]) * e];
      if (t === 1) this.flight = null;
      busy = true;
    } else if (this.drift && !this.pointers.size) {
      this.rotation[0] += this.drift[0] * dt;
      this.rotation[1] = clamp(this.rotation[1] + this.drift[1] * dt, -80, 80);
      this.drift = this.drift.map((v) => v * Math.pow(0.996, dt));
      if (Math.hypot(...this.drift) < 0.003) this.drift = null;
      busy = true;
    } else if (!this.calm && !this.hold && !this.pointers.size && this.view !== "map" && time > this.idleAt) {
      this.rotation[0] += dt * 0.0045;
      busy = true;
    }
    if (this.zoom !== this.zoomGoal) {
      const next = this.zoom + (this.zoomGoal - this.zoom) * (this.calm ? 1 : 1 - Math.exp(-dt / 70));
      this.zoomTo(Math.abs(next - this.zoomGoal) < 0.002 ? this.zoomGoal : next);
      busy = true;
    }
    const goal = this.view === "map" ? 1 : 0;
    if (this.unroll !== goal) {
      this.unroll = this.calm ? goal : clamp(this.unroll + (Math.sign(goal - this.unroll) * dt) / 900, 0, 1);
      busy = true;
    }
    for (const c of this.colors.values()) {
      if (!c.at) continue;
      const t = clamp((time - c.at) / 420, 0, 1);
      c.now = mix(c.from, c.to, easeOut(t));
      if (t === 1) c.at = 0;
      busy = true;
    }
    if (time < this.idleAt && !this.calm && !this.hold) busy = true;
    this.draw();
    if (busy) this.wake();
  }

  draw() {
    const { ctx, ratio, w, h } = this;
    const projection = (this.projection = this.project());
    const path = geoPath(projection, ctx);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (this.unroll < 1) {
      const r = projection.scale();
      ctx.fillStyle = `rgba(255,255,255,${0.07 * (1 - this.unroll)})`;
      for (const k of [1.07, 1.16]) { ctx.beginPath(); ctx.arc(w / 2, h / 2, r * k, 0, 7); ctx.fill(); }
    }
    ctx.beginPath(); path({ type: "Sphere" });
    ctx.fillStyle = COLORS.ocean; ctx.fill();
    const paint = (id) => { const c = this.colors.get(id); return c ? `rgb(${c.now.map(Math.round).join()})` : COLORS.land; };
    for (const f of land) { ctx.beginPath(); path(f); ctx.fillStyle = paint(f.id); ctx.fill(); }
    ctx.beginPath(); path(borders);
    ctx.strokeStyle = COLORS.ocean; ctx.lineWidth = 0.7; ctx.stroke();
    this.spots = [];
    for (const p of dots) {
      if (!this.visible(p.at, 0.05)) continue;
      const [x, y] = projection(p.at);
      const lit = this.colors.get(p.id).hex !== COLORS.land;
      this.spots.push([x, y, p.id]);
      ctx.beginPath(); ctx.arc(x, y, (lit ? 3 : 2) * Math.sqrt(this.zoom), 0, 7);
      ctx.fillStyle = paint(p.id); ctx.fill();
    }
    for (const [id, width] of [[this.hovered, 1.5], [this.selected, 3]]) {
      const f = id && land.find((x) => x.id === id);
      const spot = id && this.spots.find((s) => s[2] === id);
      ctx.strokeStyle = "#fff"; ctx.lineWidth = width; ctx.lineJoin = "round";
      if (f) { ctx.beginPath(); path(f); ctx.stroke(); }
      if (spot) { ctx.beginPath(); ctx.arc(spot[0], spot[1], 7, 0, 7); ctx.stroke(); }
    }
    this.onFrame?.(this);
  }

  visible(at, margin = 0) {
    if (this.unroll === 1) return true;
    const t = easeInOut(this.unroll);
    const centre = [-this.rotation[0], -this.rotation[1] * (1 - t)];
    return geoDistance(at, centre) < Math.acos(margin) + t * 1.56;
  }

  /** Colour every place; changes ripple outwards from the centre of the view. */
  light(colorOf) {
    const now = performance.now();
    const centre = [-this.rotation[0], -this.rotation[1]];
    for (const p of places) {
      const c = this.colors.get(p.id);
      const hex = colorOf(p.id);
      if (hex === c.hex) continue;
      Object.assign(c, { hex, from: c.now, to: rgb(hex) });
      if (this.calm) { c.now = c.to; c.at = 0; } else c.at = now + geoDistance(p.at, centre) * 260;
    }
    this.wake();
  }

  flyTo(at) {
    this.drift = null;
    const to = [-at[0], clamp(-at[1], -60, 60)];
    if (this.calm) { this.rotation = to; return this.wake(); }
    const turn = ((((to[0] - this.rotation[0]) % 360) + 540) % 360) - 180;
    this.flight = { from: [...this.rotation], to, turn, start: performance.now(), ms: 1000 };
    this.rest();
  }

  select(id) { this.selected = id; this.wake(); }
  setView(view) {
    this.view = view;
    this.zoom = this.zoomGoal = 1;
    this.panY = 0;
    if (view === "map") this.flyTo([10, 0]);
    this.wake();
  }
  setHold(hold) { this.hold = hold; this.rest(3500); }
  rest(ms = 5000) { this.idleAt = performance.now() + ms; this.wake(); }
  /** Zoom smoothly by a factor, keeping the spot at `anchor` (canvas pixels) in place. */
  zoomBy(k, anchor = null) {
    this.zoomGoal = clamp(this.zoomGoal * k, 1, 8);
    this.anchor = anchor;
    this.rest();
  }
  zoomTo(zoom) {
    const under = () => {
      const at = this.anchor && this.project().invert?.(this.anchor);
      return at && !at.some(Number.isNaN) ? at : null;
    };
    const before = under();
    const k = zoom / this.zoom;
    this.zoom = zoom;
    if (this.view === "map") {
      const y = (this.anchor?.[1] ?? this.h / 2) - this.h / 2;
      this.pan((this.panY - y) * k + y);
    }
    const after = before && under();
    if (!after || this.flight) return;
    const turn = ((after[0] - before[0] + 540) % 360) - 180;
    if (Math.abs(turn) < 25) this.rotation[0] += turn;
    if (this.view !== "map") this.rotation[1] = clamp(this.rotation[1] + after[1] - before[1], -80, 80);
  }
  pan(y) {
    const spare = Math.max(0, Math.min(this.w / MAP_WIDTH, this.h / 3) * this.zoom * 1.43 - this.h / 2 + 20);
    this.panY = clamp(y, -spare, spare);
  }

  pick(x, y) {
    const near = (this.spots ?? []).map((s) => [Math.hypot(s[0] - x, s[1] - y), s[2]]).sort((a, b) => a[0] - b[0])[0];
    if (near && near[0] < 9) return near[1];
    const at = this.projection?.invert?.([x, y]);
    if (!at || at.some(Number.isNaN)) return null;
    if (this.unroll === 0 && Math.hypot(x - this.w / 2, y - this.h / 2) > this.projection.scale()) return null;
    return land.find((f) => {
      const [[x0, y0], [x1, y1]] = bounds.get(f);
      if (at[1] < y0 || at[1] > y1 || (x0 <= x1 && (at[0] < x0 || at[0] > x1))) return false;
      return geoContains(f, at);
    })?.id ?? null;
  }

  listen() {
    this.abort = new AbortController();
    const on = (type, fn, extra) => this.canvas.addEventListener(type, fn, { signal: this.abort.signal, ...extra });
    const spot = (e) => { const b = this.canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    on("pointerdown", (e) => {
      this.canvas.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, spot(e));
      this.flight = this.drift = null;
      this.moved = this.pointers.size > 1 ? 99 : 0;
      this.wake();
    });
    on("pointermove", (e) => {
      const p = spot(e);
      const was = this.pointers.get(e.pointerId);
      if (!was) {
        if (e.pointerType !== "mouse") return;
        const id = this.pick(...p);
        if (id !== this.hovered) { this.hovered = id; this.canvas.style.cursor = id ? "pointer" : "grab"; this.wake(); }
        return this.onHover?.(id, p);
      }
      if (this.pointers.size === 2) {
        const other = [...this.pointers].find(([k]) => k !== e.pointerId)[1];
        const gap = (a) => Math.hypot(a[0] - other[0], a[1] - other[1]) || 1;
        this.zoomBy(gap(p) / gap(was), [(p[0] + other[0]) / 2, (p[1] + other[1]) / 2]);
      } else {
        const k = 57.3 / (this.projection ??= this.project()).scale();
        const dx = (p[0] - was[0]) * k;
        const dy = this.view === "map" ? 0 : (was[1] - p[1]) * k;
        if (this.view === "map") this.pan(this.panY + p[1] - was[1]);
        this.moved += Math.abs(p[0] - was[0]) + Math.abs(p[1] - was[1]);
        this.rotation = [this.rotation[0] + dx, clamp(this.rotation[1] + dy, -80, 80)];
        const dt = Math.max(e.timeStamp - (this.stamp ?? 0), 8);
        this.drift = this.calm ? null : [clamp(dx / dt, -0.3, 0.3), clamp(dy / dt, -0.3, 0.3)];
        this.stamp = e.timeStamp;
        this.onHover?.(null);
      }
      this.pointers.set(e.pointerId, p);
      this.wake();
    });
    const up = (e) => {
      if (!this.pointers.delete(e.pointerId)) return;
      if (e.type === "pointerup" && this.moved < 6) { this.drift = null; this.onPick?.(this.pick(...spot(e))); }
      if (e.timeStamp - (this.stamp ?? 0) > 80) this.drift = null;
      this.rest();
    };
    on("pointerup", up);
    on("pointercancel", up);
    on("pointerleave", () => { this.hovered = null; this.onHover?.(null); this.wake(); });
    // The wheel zooms towards the cursor. Once fully zoomed out, a fresh scroll moves the page again.
    on("wheel", (e) => {
      const done = this.zoomGoal === 1 && e.deltaY > 0;
      if (done && !e.ctrlKey && e.timeStamp - (this.wheeled ?? -1e4) > 350) return;
      e.preventDefault();
      this.wheeled = e.timeStamp;
      const lines = e.deltaMode === 1 ? 33 : 1;
      this.flight = this.drift = null;
      this.zoomBy(Math.exp(clamp(-e.deltaY * lines, -160, 160) / (e.ctrlKey ? 150 : 420)), spot(e));
    }, { passive: false });
  }
}
