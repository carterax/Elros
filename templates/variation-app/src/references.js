import "./style.css";
import data from "../data/references.json";

const { company, categories: CATS, references: SITES } = data;
const $ = (id) => document.getElementById(id);
const esc = (t = "") => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
// the founder's own screenshot when there is one, else a live capture of the site
const shotUrl = (s, w) => (s.shot ? `shots/${s.shot.replace(/^.*\//, "")}` : `https://image.thum.io/get/width/${w}/crop/900/${s.url}`);

$("company").textContent = company;
document.title = `${company} / References`;

const order = ["all", ...Object.keys(CATS)];
let active = "all";

function renderFilters() {
  $("filters").innerHTML = order.map((k) => {
    const n = k === "all" ? SITES.length : SITES.filter((s) => s.cat === k).length;
    const label = k === "all" ? "All" : CATS[k].name;
    return `<button data-k="${k}" class="${k === active ? "active" : ""}">${esc(label)}<span class="n">${n}</span></button>`;
  }).join("");
}

$("filters").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  active = b.dataset.k;
  renderFilters();
  renderMain();
});

function card(s) {
  const i = SITES.indexOf(s);
  return `<article class="card" data-i="${i}">
    <div class="shot"><div class="fallback">loading preview…</div>
      <img loading="lazy" src="${esc(shotUrl(s, 600))}" alt="${esc(s.name)} preview" onerror="this.remove()"></div>
    <div class="card-body">
      <div class="card-top"><h3>${esc(s.name)}</h3><span class="sub">${esc(s.sub)}</span></div>
      <div class="tags">${s.tags.slice(0, 3).map((t) => `<span class="chip">${esc(t)}</span>`).join("")}
        ${s.tags.length > 3 ? `<span class="more">+${s.tags.length - 3}</span>` : ""}</div>
      <div class="card-foot"><span>◆ ${esc(CATS[s.cat]?.name)}</span><span class="idx">${String(i + 1).padStart(2, "0")} / ${SITES.length}</span></div>
    </div></article>`;
}

function renderMain() {
  if (!SITES.length) {
    $("main").innerHTML = `<section class="cat"><div class="cat-head"><h2>No references yet</h2><p>Add the sites you love to data/references.json, each with a one-line note on what you like about it.</p></div></section>`;
    return;
  }
  const cats = active === "all" ? order.slice(1) : [active];
  $("main").innerHTML = cats.map((k) => {
    const sites = SITES.filter((s) => s.cat === k);
    if (!sites.length) return "";
    const c = CATS[k];
    return `<section class="cat">
      <div class="cat-head"><h2>${esc(c.name)}</h2><p>${esc(c.desc)}</p>
        <div class="cat-vocab">${c.vocab.map((v) => `<span class="chip">${esc(v)}</span>`).join("")}</div></div>
      <div class="grid">${sites.map(card).join("")}</div>
    </section>`;
  }).join("");
}

$("main").addEventListener("click", (e) => {
  const c = e.target.closest(".card");
  if (c) openModal(SITES[+c.dataset.i]);
});

let current = null;

function openModal(s) {
  current = s;
  $("mShot").innerHTML = `<img src="${esc(shotUrl(s, 1200))}" alt="${esc(s.name)} preview" onerror="this.remove()">`;
  $("mTitle").textContent = s.name;
  $("mSub").textContent = s.sub || "";
  $("mDesc").textContent = s.desc;
  $("mNote").style.display = s.note ? "" : "none";
  $("mNote").textContent = s.note ? "your note: " + s.note : "";
  $("mExtra").innerHTML = "";
  $("mTags").innerHTML = s.tags.map((t) => `<span class="chip">${esc(t)}</span>`).join("");
  $("mBrief").innerHTML = "<b>WEBSITE BRIEF</b>\n\n" + esc(s.brief);
  $("btnVisit").href = s.url;
  $("btnLive").textContent = "Load Live Preview";
  $("modal").showModal();
}

function copyBtn(btn, text) {
  navigator.clipboard.writeText(text).then(() => {
    const t = btn.textContent;
    btn.textContent = "Copied ✓";
    btn.classList.add("copied");
    setTimeout(() => { btn.textContent = t; btn.classList.remove("copied"); }, 1400);
  });
}

$("btnBrief").onclick = (e) => copyBtn(e.target,
  `Create a complete website for ${company}.\n\nREFERENCE: ${current.name} (${current.url})\nDESIGN LANGUAGE: ${CATS[current.cat].name}. ${CATS[current.cat].desc}\nVOCABULARY: ${current.tags.join(", ")}\n\n${current.brief}`);
$("btnPrompt").onclick = (e) => copyBtn(e.target, current.img);
$("btnLive").onclick = (e) => {
  $("mShot").innerHTML = `<iframe src="${esc(current.url)}" title="${esc(current.name)}"></iframe>`;
  e.target.textContent = "Live (some sites block this)";
};
$("btnClose").onclick = () => $("modal").close();
$("modal").addEventListener("click", (e) => { if (e.target === $("modal")) $("modal").close(); });

renderFilters();
renderMain();
