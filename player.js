

"use strict";

const ArgumentPlayer = (() => {
  const SPEEDS = [1, 1.25, 1.5, 2];
  const SKIP_SECONDS = 15;
  const MANUAL_SCROLL_PAUSE_MS = 5000;

  const ICONS = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>'
  };

  /* ---------- Formatting ---------- */

  function formatTime(totalSeconds) {
    const seconds = Math.max(0, Math.floor(totalSeconds || 0));
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = String(seconds % 60).padStart(2, "0");
    return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
  }

  /* ---------- Reading the Oyez data ---------- */

  /** Prefer an MP3 file; HLS streams (.m3u8) only play in Safari. */
  function pickAudioFile(mediaFiles) {
    const files = (mediaFiles || []).filter((file) => file?.href);
    return (
      files.find((file) => /mpeg|mp3/i.test(file.mime || "") || /\.mp3(\?|$)/i.test(file.href)) ||
      files.find((file) => !/\.m3u8(\?|$)/i.test(file.href)) ||
      null
    );
  }

  function isJustice(speaker) {
    return (speaker?.roles || []).some((role) => /justice/i.test(`${role?.type ?? ""} ${role?.role_title ?? ""}`));
  }

  /** Match each advocate to the side they argued for, using the case's advocate list. */
  function advocateSides(record) {
    const sides = new Map();
    (record.advocates || []).forEach((entry) => {
      const description = (entry?.advocate_description || "").toLowerCase();
      let side = null;
      if (/petitioner|appellant/.test(description)) side = "petitioner";
      else if (/respondent|appellee/.test(description)) side = "respondent";
      if (side && entry.advocate) {
        if (entry.advocate.ID) sides.set(`id:${entry.advocate.ID}`, side);
        if (entry.advocate.name) sides.set(`name:${entry.advocate.name}`, side);
      }
    });
    return sides;
  }

  function describeSpeaker(speaker, sides, record) {
    if (!speaker) {
      return { label: "Unidentified speaker", role: "", side: "unknown" };
    }

    if (isJustice(speaker)) {
      const chief = (speaker.roles || []).some((role) => /chief/i.test(role?.role_title || ""));
      const lastName = speaker.last_name || speaker.name.split(" ").pop();
      return { label: `${chief ? "Chief Justice" : "Justice"} ${lastName}`, role: "", side: "justice" };
    }

    const side = sides.get(`id:${speaker.ID}`) || sides.get(`name:${speaker.name}`) || "unknown";
    let role = "Counsel";
    if (side === "petitioner") role = `Counsel for ${record.first_party || "the petitioner"}`;
    if (side === "respondent") role = `Counsel for ${record.second_party || "the respondent"}`;
    return { label: speaker.name, role, side };
  }

  /** Flatten Oyez's sections → turns → text blocks into arrays that are easy to search. */
  function buildTranscript(media, record) {
    const sides = advocateSides(record);
    const turns = [];
    const lines = [];

    (media.transcript?.sections || []).forEach((section) => {
      (section?.turns || []).forEach((turn) => {
        const blocks = (turn?.text_blocks || []).filter((block) => block?.text);
        if (blocks.length === 0) return;

        const entry = {
          index: turns.length,
          start: Number(turn.start ?? blocks[0].start ?? 0),
          speaker: describeSpeaker(turn.speaker, sides, record),
          lines: []
        };

        blocks.forEach((block) => {
          const line = {
            index: lines.length,
            turn: entry.index,
            start: Number(block.start ?? entry.start),
            text: block.text.replace(/\s+/g, " ").trim()
          };
          entry.lines.push(line);
          lines.push(line);
        });

        turns.push(entry);
      });
    });

    lines.sort((a, b) => a.start - b.start);
    return { turns, lines };
  }

  /** Index of the last line that has started by `time` (binary search). */
  function findLine(lines, time) {
    let low = 0;
    let high = lines.length - 1;
    let found = -1;
    while (low <= high) {
      const mid = (low + high) >> 1;
      if (lines[mid].start <= time) {
        found = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    return found;
  }

  /* ---------- Mounting ---------- */

  function mount(container, options) {
    const { sessions, record, oyezUrl, fetchJSON, escapeHTML } = options;
    const mediaCache = new Map();
    let destroyed = false;
    let audio = null;
    let listeners = null; // AbortController that removes one session's event listeners
    let transcript = { turns: [], lines: [] };
    let activeLine = -1;
    let lastManualScroll = 0;
    let speedIndex = 0;
    let scrubbing = false;

    container.innerHTML = `
      <div class="player">
        ${
          sessions.length > 1
            ? `<div class="session-tabs" role="group" aria-label="Argument sessions">
                ${sessions
                  .map(
                    (session, index) => `
                      <button type="button" class="session-tab" data-session="${index}" aria-pressed="${index === 0}">
                        ${escapeHTML(session.title || `Session ${index + 1}`)}
                      </button>`
                  )
                  .join("")}
              </div>`
            : ""
        }
        <div class="player-stage" data-role="stage"></div>
      </div>`;

    const stage = container.querySelector('[data-role="stage"]');

    container.querySelectorAll(".session-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        container.querySelectorAll(".session-tab").forEach((other) => {
          other.setAttribute("aria-pressed", String(other === tab));
        });
        loadSession(sessions[Number(tab.dataset.session)]);
      });
    });

    loadSession(sessions[0]);

    /* ----- Loading a session ----- */

    async function loadSession(session) {
      teardownAudio();
      stage.innerHTML = '<p class="loading-note">Loading the recording…</p>';

      try {
        let media = mediaCache.get(session.href);
        if (!media) {
          media = await fetchJSON(session.href);
          mediaCache.set(session.href, media);
        }
        if (destroyed) return;
        renderSession(media);
      } catch (error) {
        if (destroyed) return;
        stage.innerHTML = `
          <div class="notice notice-error" role="alert">
            <p>The argument recording didn’t load. ${escapeHTML(error.message)}</p>
            <button type="button" class="button" data-action="retry-media">Try again</button>
          </div>`;
        stage.querySelector('[data-action="retry-media"]').addEventListener("click", () => loadSession(session));
      }
    }

    function renderSession(media) {
      const file = pickAudioFile(media.media_file);
      transcript = buildTranscript(media, record);
      activeLine = -1;

      if (!file) {
        stage.innerHTML = `
          <p class="placeholder-note">
            Oyez doesn’t have a playable recording for this session.
            <a href="${escapeHTML(oyezUrl)}" target="_blank" rel="noopener">Check the case on Oyez</a>.
          </p>`;
        return;
      }

      const duration = Number(media.duration) || 0;

      stage.innerHTML = `
        <div class="player-bar">
          <button type="button" class="player-play" data-action="play" aria-label="Play the argument">${ICONS.play}</button>
          <button type="button" class="player-skip" data-action="back" aria-label="Back ${SKIP_SECONDS} seconds">−${SKIP_SECONDS}s</button>
          <div class="player-track">
            <input type="range" class="player-scrub" data-role="scrub" min="0" max="${Math.ceil(duration)}" step="1" value="0" aria-label="Position in the argument">
            <p class="player-times">
              <span data-role="elapsed">0:00</span>
              <span data-role="duration">${duration ? formatTime(duration) : "--:--"}</span>
            </p>
          </div>
          <button type="button" class="player-speed" data-action="speed" aria-label="Playback speed, currently 1 times">1×</button>
        </div>

        <p class="now-speaking" data-role="now">
          <span class="now-label">Now speaking</span>
          <span class="now-name" data-role="now-name">Press play to begin</span>
          <span class="now-role" data-role="now-role"></span>
        </p>

        ${
          transcript.turns.length
            ? `<ol class="transcript" data-role="transcript" tabindex="0" aria-label="Transcript of the argument">
                ${transcript.turns.map(turnHTML).join("")}
              </ol>`
            : '<p class="placeholder-note">There’s no transcript for this session, but the recording plays above.</p>'
        }
        <p class="player-error" data-role="audio-error" role="alert" hidden></p>`;

      listeners = new AbortController();
      audio = new Audio();
      audio.preload = "metadata";
      audio.src = file.href;

      wireControls();
    }

    function turnHTML(turn) {
      const role = turn.speaker.role ? `<span class="turn-role">${escapeHTML(turn.speaker.role)}</span>` : "";
      return `
        <li class="turn turn-${turn.speaker.side}" data-turn="${turn.index}">
          <p class="turn-head">
            <span class="turn-speaker">${escapeHTML(turn.speaker.label)}</span>
            ${role}
            <button type="button" class="turn-time" data-seek="${turn.start}" aria-label="Play from ${formatTime(turn.start)}">${formatTime(turn.start)}</button>
          </p>
          <p class="turn-text">${turn.lines
            .map((line) => `<span class="line" data-line="${line.index}" data-seek="${line.start}">${escapeHTML(line.text)}</span>`)
            .join(" ")}</p>
        </li>`;
    }

    /* ----- Controls ----- */

    function wireControls() {
      const playButton = stage.querySelector('[data-action="play"]');
      const backButton = stage.querySelector('[data-action="back"]');
      const speedButton = stage.querySelector('[data-action="speed"]');
      const scrub = stage.querySelector('[data-role="scrub"]');
      const elapsed = stage.querySelector('[data-role="elapsed"]');
      const durationLabel = stage.querySelector('[data-role="duration"]');
      const transcriptList = stage.querySelector('[data-role="transcript"]');
      const audioError = stage.querySelector('[data-role="audio-error"]');
      const media = audio;
      const signal = listeners.signal;

      // Line elements in transcript order, looked up by their sorted index.
      const lineElements = new Map();
      stage.querySelectorAll(".line").forEach((element) => {
        lineElements.set(Number(element.dataset.line), element);
      });

      function setProgress(time) {
        const max = Number(scrub.max) || 1;
        scrub.style.setProperty("--progress", `${Math.min(100, (time / max) * 100)}%`);
      }

      playButton.addEventListener("click", () => {
        if (media.paused) {
          media.play().catch(() => showAudioError());
        } else {
          media.pause();
        }
      });

      backButton.addEventListener("click", () => {
        media.currentTime = Math.max(0, media.currentTime - SKIP_SECONDS);
      });

      speedButton.addEventListener("click", () => {
        speedIndex = (speedIndex + 1) % SPEEDS.length;
        media.playbackRate = SPEEDS[speedIndex];
        speedButton.textContent = `${SPEEDS[speedIndex]}×`;
        speedButton.setAttribute("aria-label", `Playback speed, currently ${SPEEDS[speedIndex]} times`);
      });

      scrub.addEventListener("input", () => {
        scrubbing = true;
        elapsed.textContent = formatTime(scrub.value);
        setProgress(Number(scrub.value));
      });

      scrub.addEventListener("change", () => {
        media.currentTime = Number(scrub.value);
        scrubbing = false;
      });

      // Clicking a sentence or a turn's timestamp jumps the recording there.
      // The stage outlives a session, so this listener is removed with the others on teardown.
      stage.addEventListener(
        "click",
        (event) => {
          const target = event.target.closest("[data-seek]");
          if (!target || target === scrub) return;
          media.currentTime = Number(target.dataset.seek);
          if (media.paused) media.play().catch(() => showAudioError());
        },
        { signal }
      );

      if (transcriptList) {
        const noteManualScroll = () => {
          lastManualScroll = Date.now();
        };
        transcriptList.addEventListener("wheel", noteManualScroll, { passive: true });
        transcriptList.addEventListener("touchmove", noteManualScroll, { passive: true });
      }

      media.addEventListener(
        "loadedmetadata",
        () => {
          if (Number.isFinite(media.duration)) {
            scrub.max = String(Math.ceil(media.duration));
            durationLabel.textContent = formatTime(media.duration);
          }
        },
        { signal }
      );

      media.addEventListener(
        "play",
        () => {
          playButton.innerHTML = ICONS.pause;
          playButton.setAttribute("aria-label", "Pause the argument");
          playButton.classList.add("is-playing");
        },
        { signal }
      );

      media.addEventListener(
        "pause",
        () => {
          playButton.innerHTML = ICONS.play;
          playButton.setAttribute("aria-label", "Play the argument");
          playButton.classList.remove("is-playing");
        },
        { signal }
      );

      media.addEventListener(
        "timeupdate",
        () => {
          if (!scrubbing) {
            scrub.value = String(Math.floor(media.currentTime));
            elapsed.textContent = formatTime(media.currentTime);
            setProgress(media.currentTime);
          }
          highlight(findLine(transcript.lines, media.currentTime + 0.15), lineElements, transcriptList);
        },
        { signal }
      );

      media.addEventListener("error", showAudioError, { signal });

      function showAudioError() {
        if (destroyed || !audioError.isConnected) return;
        audioError.hidden = false;
        audioError.innerHTML = `
          The recording couldn’t play in this browser.
          <a href="${escapeHTML(oyezUrl)}" target="_blank" rel="noopener">Listen on Oyez instead</a>.`;
      }
    }

    /* ----- Following along ----- */

    function highlight(lineIndex, lineElements, transcriptList) {
      if (lineIndex === activeLine || lineIndex < 0) return;

      const previous = lineElements.get(transcript.lines[activeLine]?.index);
      previous?.classList.remove("is-active");
      const previousTurn = previous?.closest(".turn");

      activeLine = lineIndex;
      const line = transcript.lines[lineIndex];
      const element = lineElements.get(line.index);
      element?.classList.add("is-active");

      const turnElement = element?.closest(".turn");
      if (turnElement !== previousTurn) {
        previousTurn?.classList.remove("is-current");
        turnElement?.classList.add("is-current");
        updateNowSpeaking(transcript.turns[line.turn]);
      }

      // Keep the current line in view inside the transcript box, unless the visitor is scrolling it.
      if (transcriptList && element && Date.now() - lastManualScroll > MANUAL_SCROLL_PAUSE_MS) {
        const top = element.offsetTop - transcriptList.clientHeight / 3;
        transcriptList.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
      }
    }

    function updateNowSpeaking(turn) {
      if (!turn) return;
      const now = stage.querySelector('[data-role="now"]');
      now.dataset.side = turn.speaker.side;
      stage.querySelector('[data-role="now-name"]').textContent = turn.speaker.label;
      stage.querySelector('[data-role="now-role"]').textContent = turn.speaker.role;
    }

    /* ----- Cleanup ----- */

    function teardownAudio() {
      // Remove listeners first, so events fired while unloading don't touch a cleared player.
      listeners?.abort();
      listeners = null;
      if (audio) {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
        audio = null;
      }
      speedIndex = 0;
      scrubbing = false;
    }

    return {
      destroy() {
        destroyed = true;
        teardownAudio();
      }
    };
  }

  return { mount, formatTime };
})();
