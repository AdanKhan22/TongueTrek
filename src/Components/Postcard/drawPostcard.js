import { geoNaturalEarth1, geoPath } from "d3-geo";
import { COLORS, borders, dots, land } from "../../lib/globe.js";
import { bigNumber } from "../../lib/engine.js";

const FACE = '"Be Vietnam Pro", sans-serif';

function wrap(ctx, text, width) {
  const lines = [""];
  for (const word of text.split(" ")) {
    const tryLine = `${lines.at(-1)} ${word}`.trim();
    if (ctx.measureText(tryLine).width > width && lines.at(-1)) lines.push(word);
    else lines[lines.length - 1] = tryLine;
  }
  return lines;
}

export function drawPostcard(canvas, { names, world }) {
  const ctx = canvas.getContext("2d");
  const { width: W, height: H } = canvas;
  ctx.fillStyle = "#2563d9";
  ctx.fillRect(0, 0, W, H);

  const projection = geoNaturalEarth1().rotate([-11, 0]).fitExtent([[330, 40], [W + 70, H - 10]], { type: "Sphere" });
  const path = geoPath(projection, ctx);
  ctx.beginPath(); path({ type: "Sphere" }); ctx.fillStyle = COLORS.ocean; ctx.fill();
  const color = (id) => COLORS.tier[world.scores.get(id)?.tier ?? 0];
  for (const f of land) { ctx.beginPath(); path(f); ctx.fillStyle = color(f.id); ctx.fill(); }
  ctx.beginPath(); path(borders); ctx.strokeStyle = COLORS.ocean; ctx.lineWidth = 0.8; ctx.stroke();
  for (const p of dots) {
    if (!world.scores.get(p.id).tier) continue;
    const [x, y] = projection(p.at);
    ctx.beginPath(); ctx.arc(x, y, 3.500, 0, 7); ctx.fillStyle = color(p.id); ctx.fill();
  }

  // The bubble
  const shown = names.length > 5 ? `${names.slice(0, 4).join(", ")} and ${names.length - 4} more` : names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];
  ctx.font = `600 30px ${FACE}`;
  const top = wrap(ctx, `I speak ${shown}.`, 400);
  ctx.font = `800 58px ${FACE}`;
  const big = wrap(ctx, `I can chat with ${bigNumber(world.people)} people.`, 410);
  const h = 48 + top.length * 40 + 18 + big.length * 62 + 34;
  const y0 = Math.max(40, (H - h) / 2 - 30);
  ctx.save();
  ctx.shadowColor = "rgba(13,34,92,.5)"; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18;
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.roundRect(48, y0, 500, h, 40);
  ctx.moveTo(100, y0 + h - 2); ctx.lineTo(154, y0 + h - 2);
  ctx.quadraticCurveTo(136, y0 + h + 34, 100, y0 + h + 46); ctx.closePath();
  ctx.fill(); ctx.restore();
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#4d5680"; ctx.font = `600 30px ${FACE}`;
  let y = y0 + 68;
  for (const l of top) { ctx.fillText(l, 90, y); y += 40; }
  ctx.fillStyle = "#1d2547"; ctx.font = `800 58px ${FACE}`;
  y += 34;
  for (const l of big) { ctx.fillText(l, 88, y); y += 62; }
  ctx.fillStyle = "#fff"; ctx.font = `800 28px ${FACE}`;
  ctx.fillText("TongueTrek", 190, Math.min(y0 + h + 48, H - 24));
}
