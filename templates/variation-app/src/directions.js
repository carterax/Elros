import "./style.css";
import refs from "../data/references.json";
import data from "../data/directions.json";

const { company } = refs;
const DIRS = data.directions;
const $ = (id) => document.getElementById(id);
const esc = (t = "") => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const rel = (f) => f.replace(/^\//, "");

$("company").textContent = company;
document.title = `${company} / Directions`;

function card(d, i) {
  const first = d.variants[0];
  return `<article class="card" data-i="${i}">
    <div class="shot sys-shot">${first
      ? `<iframe loading="lazy" src="${esc(rel(first.file))}" title="${esc(d.name)} preview" tabindex="-1" scrolling="no"></iframe>`
      : `<div class="fallback">no variants yet</div>`}</div>
    <div class="card-body">
      <div class="card-top"><h3>${esc(d.name)}</h3><span class="sub">${esc(d.sub)}${d.kept ? " · kept" : ""}</span></div>
      <div class="swatches">${d.palette.map((c) => `<span class="swatch" style="background:${esc(c)}"></span>`).join("")}</div>
      <div class="tags">${d.vocab.slice(0, 3).map((t) => `<span class="chip">${esc(t)}</span>`).join("")}
        ${d.vocab.length > 3 ? `<span class="more">+${d.vocab.length - 3}</span>` : ""}</div>
      <div class="card-foot"><span>◈ Direction</span><span class="idx">${String(i + 1).padStart(2, "0")} / ${DIRS.length}</span></div>
    </div></article>`;
}

$("main").innerHTML = DIRS.length
  ? `<section class="cat">
      <div class="cat-head"><p>Directions drawn from your references. Click one to compare its variants side by side, copy its brief, or grab its image prompt.</p></div>
      <div class="grid">${DIRS.map(card).join("")}</div>
    </section>`
  : `<section class="cat"><div class="cat-head"><h2>No directions yet</h2><p>Directions are written to data/directions.json once the taste library is ready.</p></div></section>`;

let current = null;

function renderVariant(d, idx) {
  if (!d.variants.length) {
    $("mShot").innerHTML = `<div class="fallback">no variants yet</div>`;
    return;
  }
  const v = d.variants[idx];
  $("mShot").innerHTML = `
    <div class="vtabs">${d.variants.map((x, i) =>
      `<button class="${i === idx ? "on" : ""}" data-v="${i}">${esc(x.label)}</button>`).join("")}
      <a href="${esc(rel(v.file))}" target="_blank" rel="noopener">Open full ↗</a></div>
    <iframe src="${esc(rel(v.file))}" title="${esc(d.name)} ${esc(v.label)}"></iframe>`;
}

function openModal(d) {
  current = d;
  renderVariant(d, 0);
  $("mTitle").textContent = d.name;
  $("mSub").textContent = d.sub || "";
  $("mDesc").textContent = d.desc || "";
  $("mNote").style.display = "none";
  $("mExtra").innerHTML = `
    ${d.reasoning ? `<div class="sys-block"><b>Why this direction</b><p>${esc(d.reasoning)}</p></div>` : ""}
    ${d.inspirations?.length ? `<div class="sys-block"><b>Pulled from</b><ul>${d.inspirations.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
    ${d.details ? `<div class="sys-block"><b>Ingredients</b><p>${esc(d.details)}</p></div>` : ""}
    <div class="sys-block"><b>Palette</b><div class="swatches">${d.palette.map((c) => `<span class="swatch big" style="background:${esc(c)}" title="${esc(c)}"></span><code>${esc(c)}</code>`).join("")}</div></div>`;
  $("mTags").innerHTML = d.vocab.map((t) => `<span class="chip">${esc(t)}</span>`).join("");
  $("mBrief").innerHTML = "<b>DIRECTION BRIEF</b>\n\n" + esc(d.brief);
  $("modal").showModal();
}

$("main").addEventListener("click", (e) => {
  const c = e.target.closest(".card");
  if (c) openModal(DIRS[+c.dataset.i]);
});

$("mShot").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-v]");
  if (b && current) renderVariant(current, +b.dataset.v);
});

function copyBtn(btn, text) {
  navigator.clipboard.writeText(text).then(() => {
    const t = btn.textContent;
    btn.textContent = "Copied ✓";
    btn.classList.add("copied");
    setTimeout(() => { btn.textContent = t; btn.classList.remove("copied"); }, 1400);
  });
}

$("btnBrief").onclick = (e) => copyBtn(e.target,
  `Create a complete website for ${company} using this design direction.\n\nDIRECTION: ${current.name}\n${current.desc || ""}\nVOCABULARY: ${current.vocab.join(", ")}\nPALETTE: ${current.palette.join(", ")}\n\n${current.brief}`);
$("btnPrompt").onclick = (e) => copyBtn(e.target, current.img);
$("btnClose").onclick = () => $("modal").close();
$("modal").addEventListener("click", (e) => { if (e.target === $("modal")) $("modal").close(); });
