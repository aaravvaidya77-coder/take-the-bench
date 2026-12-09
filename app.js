

"use strict";

const OYEZ_BASE = "https://api.oyez.org/cases";

const ALL_CASES = DOCKETS.flatMap((docket) =>
  docket.cases.map((item) => ({ ...item, docketId: docket.id, docketTitle: docket.title }))
);

const state = {
  current: null,
  requestId: 0,
  records: new Map(),
  player: null,
  verdict: null
};

const els = {
  homeView: document.querySelector("#home-view"),
  hero: document.querySelector("#hero"),
  caption: document.querySelector("#caption"),
  caseView: document.querySelector("#case-view"),
  benchArt: document.querySelector("#bench-art"),
  docketList: document.querySelector("#docket-list"),
  dockets: document.querySelector("#dockets"),
  recordCount: document.querySelector("#record-count"),
  recordPanel: document.querySelector("#record"),
  recordBody: document.querySelector("#record-body"),
  casePosition: document.querySelector("#case-position"),
  captionDocket: document.querySelector("#caption-docket"),
  captionTerm: document.querySelector("#caption-term"),
  caseName: document.querySelector("#case-name"),
  captionParties: document.querySelector("#caption-parties"),
  captionWrit: document.querySelector("#caption-writ"),
  captionHook: document.querySelector("#caption-hook"),
  questionBody: document.querySelector("#question-body"),
  argumentBody: document.querySelector("#argument-body"),
  petitionerKind: document.querySelector("#petitioner-kind"),
  petitionerTitle: document.querySelector("#petitioner-title"),
  petitionerBody: document.querySelector("#petitioner-body"),
  respondentKind: document.querySelector("#respondent-kind"),
  respondentTitle: document.querySelector("#respondent-title"),
  respondentBody: document.querySelector("#respondent-body"),
  voteBody: document.querySelector("#vote-body"),
  pagerPrev: document.querySelector("#pager-prev"),
  pagerNext: document.querySelector("#pager-next"),
  skeletonTemplate: document.querySelector("#skeleton-template")
};

/* ==========================================================================
   Helpers
   ========================================================================== */

function escapeHTML(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Fetch JSON with a timeout. Throws an Error with a readable message. */
async function fetchJSON(url, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`Oyez answered with status ${response.status}.`);
    }
    return await response.json();
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error("Oyez took too long to answer.");
    }
    if (error instanceof TypeError) {
      throw new Error("The request to Oyez didn't go through. Check your connection.");
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Oyez returns some fields as HTML. Rather than inserting that HTML directly,
 * read it as plain text paragraphs and rebuild them safely.
 */
function oyezParagraphs(html) {
  if (!html) return [];
  const doc = new DOMParser().parseFromString(html, "text/html");
  const blocks = [...doc.body.querySelectorAll("p, li")];
  const texts = blocks.length ? blocks.map((block) => block.textContent) : [doc.body.textContent];
  return texts.map((text) => text.replace(/\s+/g, " ").trim()).filter(Boolean);
}

function paragraphsHTML(paragraphs) {
  return paragraphs.map((text) => `<p>${escapeHTML(text)}</p>`).join("");
}

function formatDate(unixSeconds) {
  return new Date(unixSeconds * 1000).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC"
  });
}

function timelineDate(record, eventName) {
  const entry = (record.timeline || []).find((item) => item?.event === eventName);
  return entry?.dates?.[0] ?? null;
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

function showError(container, message, retry) {
  container.innerHTML = `
    <div class="notice notice-error" role="alert">
      <p>${escapeHTML(message)}</p>
      <button type="button" class="button" data-action="retry">Try again</button>
    </div>`;
  container.querySelector('[data-action="retry"]').addEventListener("click", retry);
}

function isStale(requestId) {
  return requestId !== state.requestId;
}

/* ==========================================================================
   Home view
   ========================================================================== */

/* The home page bench: nine anonymous chairs and the visitor's empty one. */
const HOME_CHAIR_HEIGHTS = [96, 110, 90, 104, 122, 100, 114, 92, 106];

function renderBench() {
  els.benchArt.innerHTML = Bench.svg({
    seats: HOME_CHAIR_HEIGHTS.map((height) => ({ height })),
    title: "The Supreme Court bench, with nine justices’ chairs of different heights and one empty chair for you",
    titleId: "home-bench-title"
  });
}

/* ---------- Dockets ----------
   Each docket is a case file: a header with its span and progress, and its
   cases drawn as small brief covers. Decided cases carry a stamp in the color
   of the side the visitor chose. */

/** A small chair silhouette for docket progress; filled yellow once decided. */
function progressChair(decided) {
  return `
    <svg class="progress-chair${decided ? " is-decided" : ""}" viewBox="0 0 18 24" aria-hidden="true">
      <path d="M3.5 23 L2 7 Q2 1 8 1 H10 Q16 1 16 7 L14.5 23 Z"></path>
    </svg>`;
}

function renderDockets() {
  els.docketList.innerHTML = DOCKETS.map((docket) => {
    const years = docket.cases.map((item) => item.decided);
    const decidedCount = docket.cases.filter((item) => Verdict.getVote(item.slug)).length;
    const progressText = decidedCount === docket.cases.length ? "All decided" : `${decidedCount} of ${docket.cases.length} decided`;

    return `
      <section class="docket" aria-labelledby="docket-${docket.id}">
        <div class="docket-heading">
          <h3 class="docket-title" id="docket-${docket.id}">${escapeHTML(docket.title)}</h3>
          <p class="docket-prompt">${escapeHTML(docket.prompt)}</p>
          <p class="docket-span">${docket.cases.length} cases, decided ${Math.min(...years)}–${Math.max(...years)}</p>
          <p class="docket-progress">
            <span class="progress-chairs">${docket.cases.map((item) => progressChair(Boolean(Verdict.getVote(item.slug)))).join("")}</span>
            <span class="progress-text">${progressText}</span>
          </p>
        </div>
        <ul class="case-grid">
          ${docket.cases
            .map(
              (item) => `
                <li>
                  <a class="case-card${Verdict.getVote(item.slug) ? " is-decided" : ""}" href="${caseHref(item)}">
                    <span class="case-card-docket">No. ${escapeHTML(item.docket)}</span>
                    <span class="case-card-name">${escapeHTML(item.name)}</span>
                    <span class="case-card-year">October Term ${item.term}</span>
                    <span class="case-card-hook">${escapeHTML(item.hook)}</span>
                    ${caseStampHTML(item)}
                  </a>
                </li>`
            )
            .join("")}
        </ul>
      </section>`;
  }).join("");
}

/** The small stamp on a decided case's card. */
function caseStampHTML(item) {
  const vote = Verdict.getVote(item.slug);
  if (!vote) return "";
  let verdict = "";
  if (vote.winner) verdict = vote.side === vote.winner ? "With the Court" : "Against the Court";
  return `
    <span class="mini-stamp mini-stamp-${vote.side}">
      <span class="mini-stamp-word">Decided</span>
      ${verdict ? `<span class="mini-stamp-line">${verdict}</span>` : ""}
    </span>`;
}

/** The masthead count and the "Your record" panel on the home page. */
function renderRecord() {
  const summary = Verdict.summarize();
  els.recordCount.textContent = `${summary.decided} of ${ALL_CASES.length} decided`;

  if (summary.decided === 0) {
    els.recordPanel.hidden = true;
    els.recordBody.replaceChildren();
    return;
  }
  els.recordPanel.hidden = false;

  const top = summary.justices[0];
  const rate = (row) => row.agreed / row.shared;
  const closest = summary.justices.filter((row) => rate(row) === rate(top) && row.shared === top.shared);
  const closestNames = closest.map((row) => row.lastName);
  const closestText =
    closestNames.length === 1
      ? `Justice ${closestNames[0]}`
      : `Justices ${closestNames.slice(0, -1).join(", ")} and ${closestNames[closestNames.length - 1]}`;

  let match;
  if (summary.decided < 2) {
    match = '<p class="record-match-note">Decide one more case to see which justice you vote like.</p>';
  } else if (closest.length > 3) {
    match = `<p class="record-match">No single justice matches you yet.</p>
      <p class="record-match-note">${closest.length} justices are tied. A few more cases will separate them.</p>`;
  } else {
    match = `<p class="record-match">You vote most like <strong>${escapeHTML(closestText)}</strong>.</p>
      <p class="record-match-note">You agreed in ${top.agreed} of the ${top.shared} cases you have both decided.</p>`;
  }

  const rows = summary.justices.slice(0, 8);

  els.recordBody.innerHTML = `
    <div class="record-intro">
      <p class="record-summary">
        You’ve decided <strong>${summary.decided}</strong> of ${ALL_CASES.length} cases
        and sided with the Court in <strong>${summary.withCourt}</strong>.
      </p>
      ${match}
    </div>
    <figure class="agreement">
      <figcaption class="agreement-caption">How often you agreed with each justice</figcaption>
      <ol class="agreement-list">
        ${rows
          .map(
            (row) => `
              <li class="agreement-row">
                <span class="agreement-name">${escapeHTML(row.lastName)}</span>
                <span class="agreement-track"><span class="agreement-fill" data-share="${Math.round(rate(row) * 100)}"></span></span>
                <span class="agreement-value">${row.agreed} of ${row.shared}</span>
              </li>`
          )
          .join("")}
      </ol>
    </figure>
    <button type="button" class="button button-quiet" data-action="clear-votes">Clear my votes</button>`;

  els.recordBody.querySelectorAll(".agreement-fill").forEach((fill) => {
    fill.style.setProperty("--share", `${fill.dataset.share}%`);
  });

  // Clearing takes two clicks, so a stray click can't erase the visitor's record.
  const clearButton = els.recordBody.querySelector('[data-action="clear-votes"]');
  let armed = false;
  clearButton.addEventListener("click", () => {
    if (!armed) {
      armed = true;
      clearButton.textContent = "Click again to clear every vote";
      setTimeout(() => {
        armed = false;
        if (clearButton.isConnected) clearButton.textContent = "Clear my votes";
      }, 4000);
      return;
    }
    Verdict.clearAll();
    renderRecord();
    renderDockets();
  });
}

/* ==========================================================================
   Case view: the parts that come from data.js
   ========================================================================== */

/**
 * The cases before and after this one, across all dockets in order. At the end
 * of a docket, the next case is the first case of the following docket, and
 * newDocket says so (the previous case works the same way going backward).
 */
function neighbors(item) {
  const index = ALL_CASES.findIndex((entry) => entry.slug === item.slug);
  const describe = (other) => (other ? { item: other, newDocket: other.docketId !== item.docketId } : null);
  return { prev: describe(ALL_CASES[index - 1]), next: describe(ALL_CASES[index + 1]) };
}

function renderPagerLink(link, neighbor, direction) {
  if (!neighbor) {
    link.hidden = true;
    link.replaceChildren();
    return;
  }
  const word = direction === "next" ? "Next" : "Previous";
  const label = neighbor.newDocket ? `${word} docket: ${neighbor.item.docketTitle}` : `${word} case`;
  link.hidden = false;
  link.href = caseHref(neighbor.item);
  link.innerHTML = `
    <span class="pager-label">${escapeHTML(label)}</span>
    <span class="pager-name">${escapeHTML(neighbor.item.name)}</span>`;
}

function renderCaseShell(item) {
  const docket = DOCKETS.find((entry) => entry.id === item.docketId);
  const index = docket.cases.findIndex((entry) => entry.slug === item.slug);

  els.casePosition.textContent = `${docket.title}, case ${index + 1} of ${docket.cases.length}`;
  els.captionDocket.textContent = `No. ${item.docket}`;
  els.captionTerm.textContent = `October Term ${item.term}`;
  els.caseName.textContent = item.name;
  els.captionHook.textContent = item.hook;
  els.captionParties.replaceChildren();
  els.captionWrit.textContent = "";
  els.caption.querySelector(".stamp")?.remove();
  els.caption.classList.remove("is-stamped");

  els.petitionerKind.textContent = "Brief for the petitioner";
  els.petitionerTitle.textContent = "Petitioner";
  els.respondentKind.textContent = "Brief for the respondent";
  els.respondentTitle.textContent = "Respondent";

  showSkeleton(els.questionBody);
  showSkeleton(els.argumentBody);
  renderBriefPoints(els.petitionerBody, item.petitionerPoints);
  renderBriefPoints(els.respondentBody, item.respondentPoints);

  showSkeleton(els.voteBody);

  const { prev, next } = neighbors(item);
  renderPagerLink(els.pagerPrev, prev, "previous");
  renderPagerLink(els.pagerNext, next, "next");

  document.title = `${item.name} | Take the Bench`;
}

/**
 * Argument summaries are written for this site and stored in data.js as
 * petitionerPoints / respondentPoints arrays. Until a case has them,
 * the brief shows a placeholder.
 */
function renderBriefPoints(container, points) {
  // Empty slots in data.js are skipped, so a half-written case still looks finished.
  const written = (Array.isArray(points) ? points : []).filter((point) => typeof point === "string" && point.trim());
  if (written.length > 0) {
    container.innerHTML = `
      <ol class="brief-points">
        ${written.map((point) => `<li>${escapeHTML(point)}</li>`).join("")}
      </ol>`;
    return;
  }
  showSkeleton(container, "Argument summary coming soon.");
}

/* ==========================================================================
   Case view: the parts that come from Oyez
   ========================================================================== */

async function loadRecord(item) {
  if (state.records.has(item.slug)) {
    return state.records.get(item.slug);
  }
  const record = await fetchJSON(`${OYEZ_BASE}/${item.term}/${encodeURIComponent(item.docket)}`);
  state.records.set(item.slug, record);
  return record;
}

async function loadCase(item, requestId) {
  try {
    const record = await loadRecord(item);
    if (isStale(requestId)) return;
    renderOyezRecord(item, record);
  } catch (error) {
    if (isStale(requestId)) return;
    const retry = () => {
      showSkeleton(els.questionBody);
      showSkeleton(els.argumentBody);
      loadCase(item, state.requestId);
    };
    showError(els.questionBody, `The case record for ${item.name} didn't load. ${error.message}`, retry);
    els.argumentBody.innerHTML = '<p class="placeholder-note">The argument details need the same case record.</p>';
    els.voteBody.innerHTML = '<p class="placeholder-note">Voting needs the same case record.</p>';
  }
}

function renderOyezRecord(item, record) {
  renderParties(record);
  renderQuestion(record);
  renderArgument(item, record);
  renderVote(item, record);
}

function renderVote(item, record) {
  const { next } = neighbors(item);
  let nextLink = { href: "#record", label: "See your record" };
  if (next && next.newDocket) nextLink = { href: caseHref(next.item), label: `Next docket: ${next.item.docketTitle}` };
  if (next && !next.newDocket) nextLink = { href: caseHref(next.item), label: `Next case: ${next.item.name}` };

  state.verdict = Verdict.mount(els.voteBody, {
    item,
    record,
    escapeHTML,
    onChange: renderRecord,
    onStamp: (side, animate) => renderStamp(record, side, animate),
    next: nextLink
  });
}

function renderParties(record) {
  const first = record.first_party || "Petitioner";
  const second = record.second_party || "Respondent";
  const firstLabel = record.first_party_label || "Petitioner";
  const secondLabel = record.second_party_label || "Respondent";

  // Laid out like the parties block on a brief cover.
  els.captionParties.innerHTML = `
    <p class="party">${escapeHTML(first)}<span class="party-role">${escapeHTML(firstLabel)}</span></p>
    <p class="party-v">v.</p>
    <p class="party">${escapeHTML(second)}<span class="party-role">${escapeHTML(secondLabel)}</span></p>`;

  // Oyez sends this phrase with HTML italics (e.g. "Writ of <i>certiorari</i>"). Read it as plain
  // text, then italicize Latin terms ourselves, as legal writing does.
  const manner = oyezParagraphs(record.manner_of_jurisdiction).join(" ");
  const lowerCourt = oyezParagraphs(record.lower_court?.name).join(" ");
  els.captionWrit.innerHTML =
    manner && lowerCourt
      ? escapeHTML(`On ${manner.toLowerCase()} to the ${lowerCourt}`).replace(/\b(certiorari)\b/gi, "<i>$1</i>")
      : "";

  els.petitionerKind.textContent = `Brief for the ${firstLabel.toLowerCase()}`;
  els.petitionerTitle.textContent = first;
  els.respondentKind.textContent = `Brief for the ${secondLabel.toLowerCase()}`;
  els.respondentTitle.textContent = second;
}

function renderQuestion(record) {
  const question = oyezParagraphs(record.question);
  const facts = oyezParagraphs(record.facts_of_the_case);

  const questionHTML = question.length
    ? `<div class="question-text">${paragraphsHTML(question)}</div>`
    : '<p class="placeholder-note">Oyez doesn’t list a question for this case.</p>';

  const backgroundHTML = facts.length
    ? `
      <div class="disclosure">
        <button type="button" class="disclosure-toggle" aria-expanded="false" aria-controls="background-panel">
          <span class="disclosure-label">Read the background</span>
          <span class="disclosure-icon" aria-hidden="true"></span>
        </button>
        <div class="disclosure-panel" id="background-panel">
          <div class="disclosure-inner">${paragraphsHTML(facts)}</div>
        </div>
      </div>`
    : "";

  els.questionBody.innerHTML = questionHTML + backgroundHTML;

  const toggle = els.questionBody.querySelector(".disclosure-toggle");
  if (toggle) {
    toggle.addEventListener("click", () => {
      const open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      toggle.querySelector(".disclosure-label").textContent = open ? "Read the background" : "Hide the background";
    });
  }
}

function renderArgument(item, record) {
  const argued = timelineDate(record, "Argued");
  const recordings = (record.oral_argument_audio || []).filter((entry) => entry?.href && !entry.unavailable);
  const oyezUrl = `https://www.oyez.org/cases/${item.term}/${item.docket}`;

  if (recordings.length === 0) {
    els.argumentBody.innerHTML = `
      <p class="placeholder-note">
        Oyez doesn’t have a recording of this argument.
        <a href="${escapeHTML(oyezUrl)}" target="_blank" rel="noopener">See the case on Oyez</a>.
      </p>`;
    return;
  }

  els.argumentBody.innerHTML = `
    <p class="argument-meta">
      ${argued ? `Argued ${escapeHTML(formatDate(argued))}` : escapeHTML(recordings[0].title || "Oral argument")}
      ${recordings.length > 1 ? `<span class="argument-count">${recordings.length} sessions</span>` : ""}
    </p>
    <div class="argument-player"></div>`;

  state.player = ArgumentPlayer.mount(els.argumentBody.querySelector(".argument-player"), {
    sessions: recordings,
    record,
    oyezUrl,
    fetchJSON,
    escapeHTML
  });
}

/* ---------- The "Decided" stamp ----------
   After the visitor votes, an ink stamp lands on the brief cover in the color
   of the side they chose, with the date they decided. */

function renderStamp(record, side, animate) {
  els.caption.querySelector(".stamp")?.remove();
  els.caption.classList.toggle("is-stamped", Boolean(side));
  if (!side) return;

  const vote = Verdict.getVote(state.current?.slug);
  const decidedOn = vote?.decidedOn ? new Date(vote.decidedOn) : new Date();
  const label = side === "petitioner" ? record.first_party_label || "Petitioner" : record.second_party_label || "Respondent";

  const stamp = document.createElement("p");
  stamp.className = `stamp stamp-${side}${animate ? " is-new" : ""}`;
  stamp.innerHTML = `
    <span class="stamp-word">Decided</span>
    <span class="stamp-line">For the ${escapeHTML(label.toLowerCase())}</span>
    <span class="stamp-date">${escapeHTML(decidedOn.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }))}</span>`;
  els.caption.append(stamp);
}

/** Stop any recording and any reveal in progress before showing another page. */
function leaveCase() {
  if (state.player) {
    state.player.destroy();
    state.player = null;
  }
  if (state.verdict) {
    state.verdict.destroy();
    state.verdict = null;
  }
}

/* ---------- The curtains ----------
   The first time the home page appears in a visit, the drapes part to reveal
   the bench. Skipped for visitors who prefer reduced motion. */

const CURTAIN_KEY = "takeTheBench.curtainsOpened";

function curtainsAlreadyOpened() {
  try {
    return window.sessionStorage.getItem(CURTAIN_KEY) === "yes";
  } catch {
    return false;
  }
}

function openCurtains() {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion || curtainsAlreadyOpened()) return;

  try {
    window.sessionStorage.setItem(CURTAIN_KEY, "yes");
  } catch {
    // Without storage the curtains simply open on every visit to the home page.
  }

  els.hero.classList.add("is-opening");
  els.hero.querySelector(".curtain-right").addEventListener(
    "animationend",
    () => els.hero.classList.remove("is-opening"),
    { once: true }
  );
}

/* ==========================================================================
   Routing
   ========================================================================== */

function showView(view) {
  els.homeView.hidden = view !== "home";
  els.caseView.hidden = view !== "case";
}

function route() {
  const hash = window.location.hash;
  const caseMatch = hash.match(/^#\/case\/([\w-]+)$/);
  const item = caseMatch && ALL_CASES.find((entry) => entry.slug === caseMatch[1]);

  leaveCase();

  if (item) {
    state.current = item;
    state.requestId += 1;
    showView("case");
    renderCaseShell(item);
    loadCase(item, state.requestId);
    window.scrollTo({ top: 0, behavior: "auto" });
    els.caseName.setAttribute("tabindex", "-1");
    els.caseName.focus({ preventScroll: true });
    return;
  }

  state.current = null;
  state.requestId += 1;
  showView("home");
  document.title = "Take the Bench";
  renderDockets();

  if (hash === "#dockets") {
    els.dockets.scrollIntoView({ behavior: "instant" });
    els.dockets.focus({ preventScroll: true });
  } else if (hash === "#record" && !els.recordPanel.hidden) {
    els.recordPanel.scrollIntoView({ behavior: "instant" });
  } else if (hash === "#/" || hash === "") {
    window.scrollTo({ top: 0, behavior: "auto" });
    openCurtains();
  }
}

/* ==========================================================================
   Start-up
   ========================================================================== */

renderBench();
renderDockets();
renderRecord();
window.addEventListener("hashchange", route);
route();
