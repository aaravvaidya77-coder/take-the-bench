

"use strict";

const Verdict = (() => {
  const STORAGE_KEY = "takeTheBench.votes.v1";
  const SEAT_ORDER = [4, 3, 5, 2, 6, 1, 7, 0, 8];
  const REVEAL_STEP_MS = 160;

  /* ==========================================================================
     Saved votes (localStorage can be unavailable, so every access is guarded)
     ========================================================================== */

  function loadVotes() {
    try {
      const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
      return saved && typeof saved === "object" ? saved : {};
    } catch {
      return {};
    }
  }

  function saveVotes(votes) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(votes));
    } catch {
      // Storage is unavailable (for example, a private window); votes last for this visit only.
    }
  }

  // Votes stay in memory too, so the site still works when storage doesn't.
  let votes = loadVotes();

  function getVote(slug) {
    return votes[slug] || null;
  }

  function setVote(slug, entry) {
    votes = { ...votes, [slug]: entry };
    saveVotes(votes);
  }

  function clearVote(slug) {
    const { [slug]: _removed, ...rest } = votes;
    votes = rest;
    saveVotes(votes);
  }

  function clearAll() {
    votes = {};
    saveVotes(votes);
  }

  /* ==========================================================================
     Reading the Oyez record
     ========================================================================== */

  function normalizeParty(name) {
    return (name || "")
      .toLowerCase()
      .replace(/\bet al\.?/g, "")
      .replace(/[^a-z0-9 ]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  /** Which side won: "petitioner", "respondent", or null if Oyez doesn't make it clear. */
  function winningSide(record) {
    const decision = record.decisions?.[0];
    const winner = normalizeParty(decision?.winning_party);
    const first = normalizeParty(record.first_party);
    const second = normalizeParty(record.second_party);

    if (winner) {
      const matchesFirst = first && (winner === first || first.includes(winner) || winner.includes(first));
      const matchesSecond = second && (winner === second || second.includes(winner) || winner.includes(second));
      if (matchesFirst && !matchesSecond) return "petitioner";
      if (matchesSecond && !matchesFirst) return "respondent";

      // Fall back to counting shared words, e.g. "Morse" in "Deborah Morse, et al."
      const overlap = (party) => {
        const words = new Set(party.split(" "));
        return winner.split(" ").filter((word) => word.length > 2 && words.has(word)).length;
      };
      const firstOverlap = overlap(first);
      const secondOverlap = overlap(second);
      if (firstOverlap !== secondOverlap) return firstOverlap > secondOverlap ? "petitioner" : "respondent";
    }

    // A reversal means the petitioner won; an affirmance means the respondent did.
    const disposition = (decision?.disposition || "").toLowerCase();
    if (/revers|vacat/.test(disposition)) return "petitioner";
    if (/affirm/.test(disposition)) return "respondent";
    return null;
  }

  function year(unixSeconds) {
    return new Date(unixSeconds * 1000).getUTCFullYear();
  }

  /** The justice's role at the time of the decision (Rehnquist, for example, held two). */
  function activeRole(member, when) {
    const roles = (member.roles || []).filter((role) => /justice/i.test(`${role?.type ?? ""} ${role?.role_title ?? ""}`));
    if (roles.length === 0) return null;
    const current = when
      ? roles.find((role) => role.date_start <= when && (!role.date_end || role.date_end >= when))
      : null;
    return current || roles[roles.length - 1];
  }

  /** Each justice keeps the same chair height in every case, like a chair made to order. */
  function chairHeight(key) {
    // FNV-1a hash of the justice's name, mapped to a chair height between 88 and 124.
    let hash = 2166136261;
    for (const character of String(key)) {
      hash ^= character.charCodeAt(0);
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    return 88 + (hash % 37);
  }

  /** The justices who heard the case, in seniority order, with how each voted. */
  function buildJustices(record, winner) {
    const decidedAt = (record.timeline || []).find((entry) => entry?.event === "Decided")?.dates?.[0] ?? null;
    const voteEntries = record.decisions?.[0]?.votes || [];
    const people = voteEntries.length
      ? voteEntries.filter((entry) => entry?.member).map((entry) => ({ member: entry.member, vote: entry.vote, opinion: entry.opinion_type }))
      : (record.heard_by?.[0]?.members || []).map((member) => ({ member, vote: null, opinion: null }));

    const justices = people.map(({ member, vote, opinion }) => {
      const role = activeRole(member, decidedAt);
      const chief = /chief/i.test(role?.role_title || "");
      const lastName = member.last_name || String(member.name || "").split(" ").pop();
      let side = null;
      if (winner && vote === "majority") side = winner;
      if (winner && vote === "minority") side = winner === "petitioner" ? "respondent" : "petitioner";

      return {
        key: String(member.ID ?? member.name),
        name: member.name || lastName,
        lastName,
        chief,
        title: chief ? "Chief Justice" : "Associate Justice",
        since: role?.date_start ?? Number.MAX_SAFE_INTEGER,
        years: role?.date_start ? `${year(role.date_start)}–${role.date_end ? year(role.date_end) : "present"}` : "",
        appointedBy: role?.appointing_president || "",
        vote: vote === "majority" || vote === "minority" ? vote : null,
        opinion: opinion || "",
        side,
        height: chairHeight(member.name ?? member.ID)
      };
    });

    // Seniority: the Chief Justice first, then associates by when they joined the Court.
    justices.sort((a, b) => Number(b.chief) - Number(a.chief) || a.since - b.since);
    justices.slice(0, 9).forEach((justice, rank) => {
      justice.rank = rank;
      justice.seat = SEAT_ORDER[rank];
    });
    return justices.slice(0, 9);
  }

  /* ==========================================================================
     Words
     ========================================================================== */

  /** Adds a period unless the text already ends with one (as "et al." does). */
  function sentence(text) {
    return /[.!?]$/.test(text) ? text : `${text}.`;
  }

  function honorific(justice) {
    return justice.chief ? `Chief Justice ${justice.lastName}` : `Justice ${justice.lastName}`;
  }

  /** "Chief Justice Roberts and Justices Scalia, Kennedy and Alito" */
  function listJustices(group) {
    const chief = group.find((justice) => justice.chief);
    const others = group.filter((justice) => !justice.chief).map((justice) => justice.lastName);
    const joinNames = (names) =>
      names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

    const parts = [];
    if (chief) parts.push(`Chief Justice ${chief.lastName}`);
    if (others.length === 1) parts.push(`Justice ${others[0]}`);
    if (others.length > 1) parts.push(`Justices ${joinNames(others)}`);
    return parts.join(" and ");
  }

  function opinionNote(justice) {
    if (justice.opinion === "majority") return "Wrote the opinion of the Court.";
    if (justice.opinion === "dissent") return "Wrote a dissent.";
    if (justice.opinion === "concurrence") return "Wrote a concurring opinion.";
    if (justice.opinion === "plurality") return "Wrote the plurality opinion.";
    return "";
  }

  /* ==========================================================================
     The visitor's record across cases
     ========================================================================== */

  function summarize() {
    const entries = Object.values(votes);
    const tally = new Map();

    entries.forEach((entry) => {
      (entry.justices || []).forEach((justice) => {
        if (!justice.side) return;
        const row = tally.get(justice.key) || { name: justice.name, lastName: justice.lastName, shared: 0, agreed: 0 };
        row.shared += 1;
        if (justice.side === entry.side) row.agreed += 1;
        tally.set(justice.key, row);
      });
    });

    const justices = [...tally.values()].sort(
      (a, b) => b.agreed / b.shared - a.agreed / a.shared || b.shared - a.shared || a.lastName.localeCompare(b.lastName)
    );

    return {
      decided: entries.length,
      withCourt: entries.filter((entry) => entry.winner && entry.side === entry.winner).length,
      justices
    };
  }

  /* ==========================================================================
     The "Your vote" section
     ========================================================================== */

  function mount(container, options) {
    const { item, record, escapeHTML, onChange, next } = options;
    // Tells app.js to stamp (or unstamp) the brief cover: onStamp(side, animate) or onStamp(null).
    const onStamp = options.onStamp || (() => {});
    const winner = winningSide(record);
    const justices = buildJustices(record, winner);
    const decision = record.decisions?.[0] || {};
    const parties = {
      petitioner: record.first_party || "the petitioner",
      respondent: record.second_party || "the respondent"
    };
    const labels = {
      petitioner: (record.first_party_label || "Petitioner").toLowerCase(),
      respondent: (record.second_party_label || "Respondent").toLowerCase()
    };
    const timers = [];
    let revealed = false;

    if (justices.length === 0) {
      container.innerHTML = '<p class="placeholder-note">Oyez doesn’t list the justices for this case, so it can’t be voted on here.</p>';
      return { destroy() {} };
    }

    container.innerHTML = `
      <div class="vote-stage drapes">
        <div class="vote-bench" data-role="bench"></div>
      </div>
      <ul class="justice-chips" data-role="chips" aria-label="Justices who heard this case"></ul>
      <p class="justice-info" data-role="info" aria-live="polite"></p>
      <div class="vote-actions" data-role="actions">
        <p class="vote-prompt">You’ve heard both sides. How do you rule?</p>
        <div class="vote-choices">
          ${["petitioner", "respondent"]
            .map(
              (side) => `
                <button type="button" class="vote-choice vote-choice-${side}" data-side="${side}">
                  <span class="vote-choice-kind">Rule for the ${escapeHTML(labels[side])}</span>
                  <span class="vote-choice-party">${escapeHTML(parties[side])}</span>
                </button>`
            )
            .join("")}
        </div>
      </div>
      <div class="verdict" data-role="verdict" hidden></div>`;

    const benchEl = container.querySelector('[data-role="bench"]');
    const chipsEl = container.querySelector('[data-role="chips"]');
    const infoEl = container.querySelector('[data-role="info"]');
    const actionsEl = container.querySelector('[data-role="actions"]');
    const verdictEl = container.querySelector('[data-role="verdict"]');

    /* ----- The bench and its justices ----- */

    function seatClass(justice, show) {
      const classes = ["chair-justice"];
      if (!justice.vote && justices.some((other) => other.vote)) classes.push("chair-absent");
      if (show && justice.side) classes.push(`chair-${justice.side}`);
      if (show && !justice.side && justice.vote === "majority") classes.push("chair-majority");
      return classes.join(" ");
    }

    function drawBench(userSide, show) {
      const seats = Array(9).fill(null);
      justices.forEach((justice) => {
        seats[justice.seat] = {
          height: justice.height,
          className: seatClass(justice, show),
          nameplate: escapeHTML(justice.lastName)
        };
      });

      benchEl.innerHTML = Bench.svg({
        seats,
        visitor: { className: userSide ? `chair-${userSide}` : "" },
        title: `The justices who decided ${escapeHTML(item.name)}, seated by seniority`,
        titleId: "case-bench-title"
      });

      // Invisible buttons over each chair, so every justice can be selected by mouse, touch or keyboard.
      justices.forEach((justice) => {
        const box = Bench.seatBox(justice.seat, justice.height);
        const button = document.createElement("button");
        button.type = "button";
        button.className = "chair-hit";
        button.dataset.key = justice.key;
        button.setAttribute("aria-label", `${honorific(justice)}: show details`);
        button.style.setProperty("left", `${box.left}%`);
        button.style.setProperty("top", `${box.top}%`);
        button.style.setProperty("width", `${box.width}%`);
        button.style.setProperty("height", `${box.height}%`);
        benchEl.append(button);
      });
    }

    function drawChips(show) {
      chipsEl.innerHTML = [...justices]
        .sort((a, b) => a.rank - b.rank)
        .map(
          (justice) => `
            <li>
              <button type="button" class="justice-chip ${show && justice.side ? `chip-${justice.side}` : ""}" data-key="${escapeHTML(justice.key)}">
                ${escapeHTML(justice.chief ? `${justice.lastName}, C.J.` : justice.lastName)}
              </button>
            </li>`
        )
        .join("");
    }

    const defaultInfo = "Hover over or tap a chair to see who sat there.";

    function describe(justice) {
      const lines = [`<strong>${escapeHTML(honorific(justice))}</strong> <span class="justice-fullname">${escapeHTML(justice.name)}</span>`];
      const service = [justice.title, justice.years].filter(Boolean).join(", ");
      const appointed = justice.appointedBy ? ` Appointed by ${escapeHTML(justice.appointedBy)}.` : "";
      lines.push(`<span class="justice-meta">${escapeHTML(service)}.${appointed}</span>`);

      if (revealed) {
        if (justice.side) {
          lines.push(`<span class="justice-vote justice-vote-${justice.side}">${escapeHTML(sentence(`Voted for ${parties[justice.side]}`))} ${escapeHTML(opinionNote(justice))}</span>`);
        } else if (justice.vote) {
          lines.push(`<span class="justice-vote">Voted with the ${justice.vote === "majority" ? "majority" : "dissent"}. ${escapeHTML(opinionNote(justice))}</span>`);
        } else {
          lines.push('<span class="justice-vote">Took no part in the decision.</span>');
        }
      }
      return lines.join("");
    }

    function select(key) {
      const justice = justices.find((entry) => entry.key === key);
      if (!justice) return;
      infoEl.innerHTML = describe(justice);
      benchEl.querySelectorAll(".chair").forEach((chair) => {
        chair.classList.toggle("is-selected", Number(chair.dataset.seat) === justice.seat);
      });
      chipsEl.querySelectorAll(".justice-chip").forEach((chip) => {
        chip.setAttribute("aria-pressed", String(chip.dataset.key === key));
      });
    }

    // One set of listeners on the containers handles every chair and chip.
    for (const element of [benchEl, chipsEl]) {
      element.addEventListener("click", (event) => {
        const target = event.target.closest("[data-key]");
        if (target) select(target.dataset.key);
      });
      element.addEventListener("focusin", (event) => {
        const target = event.target.closest("[data-key]");
        if (target) select(target.dataset.key);
      });
      element.addEventListener("pointerover", (event) => {
        const target = event.target.closest("[data-key]");
        if (target && event.pointerType === "mouse") select(target.dataset.key);
      });
    }

    /* ----- Voting and the reveal ----- */

    function verdictHTML(userSide) {
      const majority = decision.majority_vote;
      const minority = decision.minority_vote;
      const split = Number.isFinite(majority) && Number.isFinite(minority) ? `${majority}–${minority}` : "";
      const ruling = winner
        ? escapeHTML(sentence(`The Court ruled ${split ? `${split} ` : ""}for ${parties[winner]}`))
        : `The Court decided the case${split ? ` ${split}` : ""}.`;

      const allies = justices.filter((justice) => justice.side && justice.side === userSide);
      let yourPart = escapeHTML(sentence(`You ruled for ${parties[userSide]}`));
      if (winner) {
        const unanimous = minority === 0;
        if (userSide === winner) {
          yourPart += unanimous
            ? " You would have joined a unanimous Court."
            : ` You would have joined the majority, with ${escapeHTML(listJustices(allies))}.`;
        } else if (allies.length === 0) {
          yourPart += " Not one justice agreed. You would have written a lone dissent.";
        } else {
          yourPart += ` You would have dissented, alongside ${escapeHTML(listJustices(allies))}.`;
        }
      }

      const conclusion = (record.conclusion ? new DOMParser().parseFromString(record.conclusion, "text/html").body.textContent : "")
        .replace(/\s+/g, " ")
        .trim();

      return `
        <h3 class="verdict-title">${ruling}</h3>
        <p class="verdict-you verdict-you-${winner && userSide === winner ? "with" : "against"}">${yourPart}</p>
        ${
          conclusion
            ? `<div class="disclosure verdict-reasoning">
                <button type="button" class="disclosure-toggle" aria-expanded="false" aria-controls="reasoning-panel">
                  <span class="disclosure-label">How the Court explained it</span>
                  <span class="disclosure-icon" aria-hidden="true"></span>
                </button>
                <div class="disclosure-panel" id="reasoning-panel">
                  <div class="disclosure-inner"><p>${escapeHTML(conclusion)}</p></div>
                </div>
              </div>`
            : ""
        }
        <div class="verdict-actions">
          <a class="button button-primary" href="${escapeHTML(next.href)}">${escapeHTML(next.label)}</a>
          <button type="button" class="button" data-action="revote">Change my vote</button>
        </div>`;
    }

    function showVerdict(userSide) {
      verdictEl.innerHTML = verdictHTML(userSide);
      verdictEl.hidden = false;

      const toggle = verdictEl.querySelector(".disclosure-toggle");
      toggle?.addEventListener("click", () => {
        const open = toggle.getAttribute("aria-expanded") === "true";
        toggle.setAttribute("aria-expanded", String(!open));
      });

      verdictEl.querySelector('[data-action="revote"]').addEventListener("click", () => {
        clearVote(item.slug);
        onChange();
        onStamp(null);
        reset();
        actionsEl.querySelector(".vote-choice")?.focus();
      });
    }

    function showRevealed(userSide) {
      revealed = true;
      drawBench(userSide, true);
      drawChips(true);
      actionsEl.hidden = true;
      showVerdict(userSide);
      onStamp(userSide, false);
    }

    function castVote(userSide) {
      setVote(item.slug, {
        side: userSide,
        winner,
        decidedOn: new Date().toISOString(),
        justices: justices.map(({ key, name, lastName, side }) => ({ key, name, lastName, side }))
      });
      onChange();

      actionsEl.hidden = true;
      drawBench(userSide, false);
      drawChips(false);
      infoEl.textContent = "The justices are voting…";

      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const step = reduceMotion ? 0 : REVEAL_STEP_MS;
      const ordered = [...justices].sort((a, b) => a.rank - b.rank);

      // Each chair takes its color in seniority order, the Chief Justice first.
      ordered.forEach((justice, index) => {
        timers.push(
          setTimeout(() => {
            const chair = benchEl.querySelector(`.chair[data-seat="${justice.seat}"]`);
            const sideClass = justice.side ? `chair-${justice.side}` : justice.vote === "majority" ? "chair-majority" : null;
            if (sideClass) chair?.classList.add(sideClass);
            chair?.classList.add("is-revealing");
          }, step * (index + 1))
        );
      });

      timers.push(
        setTimeout(() => {
          revealed = true;
          drawChips(true);
          infoEl.textContent = defaultInfo;
          showVerdict(userSide);
          onStamp(userSide, !reduceMotion);
          verdictEl.querySelector(".verdict-title")?.setAttribute("tabindex", "-1");
          verdictEl.querySelector(".verdict-title")?.focus({ preventScroll: true });
          verdictEl.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" });
        }, step * (ordered.length + 2))
      );
    }

    function reset() {
      timers.splice(0).forEach(clearTimeout);
      revealed = false;
      drawBench(null, false);
      drawChips(false);
      infoEl.textContent = defaultInfo;
      actionsEl.hidden = false;
      verdictEl.hidden = true;
      verdictEl.replaceChildren();
    }

    actionsEl.querySelectorAll(".vote-choice").forEach((button) => {
      button.addEventListener("click", () => castVote(button.dataset.side));
    });

    const saved = getVote(item.slug);
    if (saved) {
      infoEl.textContent = defaultInfo;
      showRevealed(saved.side);
    } else {
      reset();
    }

    return {
      destroy() {
        timers.splice(0).forEach(clearTimeout);
      }
    };
  }

  return { mount, summarize, getVote, clearAll };
})();
