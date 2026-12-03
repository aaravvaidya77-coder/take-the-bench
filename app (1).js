/* ==========================================================================
   Take the Bench: app.js

   Stage 2: page structure and navigation.
   - Builds the bench and the docket lists from data.js
   - Hash routing between the home view and each case (#/case/{slug})
   - Case view shows the caption and loading placeholders; the question,
     argument audio, parties, and vote are wired to the Oyez API next.
   ========================================================================== */

"use strict";

const ALL_CASES = DOCKETS.flatMap((docket) =>
  docket.cases.map((item) => ({ ...item, docketId: docket.id, docketTitle: docket.title }))
);

const els = {
  main: document.querySelector("#main"),
  homeView: document.querySelector("#home-view"),
  caseView: document.querySelector("#case-view"),
  benchSeats: document.querySelector(".bench-seats"),
  docketList: document.querySelector("#docket-list"),
  dockets: document.querySelector("#dockets"),
  recordCount: document.querySelector("#record-count"),
  casePosition: document.querySelector("#case-position"),
  captionDocket: document.querySelector("#caption-docket"),
  caseName: document.querySelector("#case-name"),
  captionTerm: document.querySelector("#caption-term"),
  captionHook: document.querySelector("#caption-hook"),
  questionBody: document.querySelector("#question-body"),
  argumentBody: document.querySelector("#argument-body"),
  petitionerBody: document.querySelector("#petitioner-body"),
  respondentBody: document.querySelector("#respondent-body"),
  voteBody: document.querySelector("#vote-body"),
  pagerPrev: document.querySelector("#pager-prev"),
  pagerNext: document.querySelector("#pager-next"),
  skeletonTemplate: document.querySelector("#skeleton-template")
};

/* ---------- Helpers ---------- */

function escapeHTML(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function caseHref(item) {
  return `#/case/${item.slug}`;
}

function showSkeleton(container, note) {
  container.replaceChildren(els.skeletonTemplate.content.cloneNode(true));
  if (note) {
    const message = document.createElement("p");
    message.className = "placeholder-note";
    message.textContent = note;
    container.append(message);
  }
}

/* ---------- Home view ---------- */

function renderBench() {
  const justices = Array.from({ length: 9 }, () => '<li class="seat"></li>').join("");
  els.benchSeats.innerHTML = `${justices}<li class="seat seat-visitor">You</li>`;
}

function renderDockets() {
  els.docketList.innerHTML = DOCKETS.map(
    (docket) => `
      <section class="docket" aria-labelledby="docket-${docket.id}">
        <div class="docket-heading">
          <h3 class="docket-title" id="docket-${docket.id}">${escapeHTML(docket.title)}</h3>
          <p class="docket-prompt">${escapeHTML(docket.prompt)}</p>
        </div>
        <ul class="case-list">
          ${docket.cases
            .map(
              (item) => `
                <li>
                  <a class="case-link" href="${caseHref(item)}">
                    <span class="case-link-name">${escapeHTML(item.name)}</span>
                    <span class="case-link-year">${item.decided}</span>
                    <span class="case-link-hook">${escapeHTML(item.hook)}</span>
                  </a>
                </li>`
            )
            .join("")}
        </ul>
      </section>`
  ).join("");
}

function renderRecord() {
  // Votes are saved in a later stage; for now the record starts at zero.
  els.recordCount.textContent = `0 of ${ALL_CASES.length} decided`;
}

/* ---------- Case view ---------- */

function renderPagerLink(link, item, label) {
  if (!item) {
    link.hidden = true;
    return;
  }
  link.hidden = false;
  link.href = caseHref(item);
  link.innerHTML = `
    <span class="pager-label">${label}</span>
    <span class="pager-name">${escapeHTML(item.name)}</span>`;
}

function renderCase(item) {
  const docket = DOCKETS.find((entry) => entry.id === item.docketId);
  const index = docket.cases.findIndex((entry) => entry.slug === item.slug);

  els.casePosition.textContent = `${docket.title}, case ${index + 1} of ${docket.cases.length}`;
  els.captionDocket.textContent = `No. ${item.docket}`;
  els.caseName.textContent = item.name;
  els.captionTerm.textContent = `October Term ${item.term}, decided ${item.decided}`;
  els.captionHook.textContent = item.hook;

  showSkeleton(els.questionBody, "The question presented will load from the Oyez case record.");
  showSkeleton(els.argumentBody, "The oral argument recording and transcript will play here.");
  showSkeleton(els.petitionerBody);
  showSkeleton(els.respondentBody);

  els.voteBody.innerHTML = `
    <p>Once you have heard both sides, decide the case.</p>
    <p class="placeholder-note">Voting opens in the next update.</p>`;

  renderPagerLink(els.pagerPrev, docket.cases[index - 1], "Previous case");
  renderPagerLink(els.pagerNext, docket.cases[index + 1], "Next case");

  document.title = `${item.name} | Take the Bench`;
}

/* ---------- Routing ---------- */

function showView(view) {
  els.homeView.hidden = view !== "home";
  els.caseView.hidden = view !== "case";
}

function route() {
  const hash = window.location.hash;
  const caseMatch = hash.match(/^#\/case\/([\w-]+)$/);
  const item = caseMatch && ALL_CASES.find((entry) => entry.slug === caseMatch[1]);

  if (item) {
    showView("case");
    renderCase(item);
    window.scrollTo({ top: 0, behavior: "auto" });
    els.caseName.setAttribute("tabindex", "-1");
    els.caseName.focus({ preventScroll: true });
    return;
  }

  showView("home");
  document.title = "Take the Bench";

  if (hash === "#dockets") {
    els.dockets.scrollIntoView({ behavior: "auto" });
    els.dockets.focus({ preventScroll: true });
  } else if (hash === "#/" || hash === "") {
    window.scrollTo({ top: 0, behavior: "auto" });
  }
}

/* ---------- Start-up ---------- */

renderBench();
renderDockets();
renderRecord();
window.addEventListener("hashchange", route);
route();
