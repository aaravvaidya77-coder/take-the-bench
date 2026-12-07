

"use strict";

const Bench = (() => {
  const WIDTH = 1000;
  const HEIGHT = 300;
  const BENCH_TOP = 196;
  const SPACING = 92;
  const FIRST_X = 86;
  const VISITOR_HEIGHT = 102;

  /** Center x of seat 0–8, plus 9 for the visitor's chair at the end. */
  function seatX(index) {
    return FIRST_X + index * SPACING;
  }

  function chairPath(centerX, height) {
    // Slightly wider at the shoulders than at the seat, with a rounded crown.
    const shoulder = 34;
    const base = 28;
    const top = BENCH_TOP - height;
    return [
      `M${centerX - base} ${BENCH_TOP + 6}`,
      `L${centerX - shoulder} ${top + 26}`,
      `Q${centerX - shoulder} ${top} ${centerX - 12} ${top}`,
      `H${centerX + 12}`,
      `Q${centerX + shoulder} ${top} ${centerX + shoulder} ${top + 26}`,
      `L${centerX + base} ${BENCH_TOP + 6}`,
      "Z"
    ].join(" ");
  }

  /** Rows of small buttons on the leather, like a tufted chair back. */
  function tufting(centerX, height) {
    const dots = [];
    const top = BENCH_TOP - height;
    for (let y = top + 26; y < BENCH_TOP - 12; y += 18) {
      for (const offset of [-14, 0, 14]) {
        dots.push(`<circle class="chair-tuft" cx="${centerX + offset}" cy="${y}" r="1.7"></circle>`);
      }
    }
    return dots.join("");
  }

  function chairHTML(seat, index) {
    const x = seatX(index);
    const top = BENCH_TOP - seat.height;
    return `
      <g class="chair ${seat.className || ""}" data-seat="${index}">
        <path class="chair-back" d="${chairPath(x, seat.height)}"></path>
        <path class="chair-shine" d="M${x - 24} ${top + 20} Q${x} ${top + 6} ${x + 24} ${top + 20}"></path>
        ${tufting(x, seat.height)}
      </g>`;
  }

  /** A small brass nameplate on the bench front, below the chair. */
  function nameplateHTML(seat, index) {
    if (!seat.nameplate) return "";
    const x = seatX(index);
    return `
      <g class="nameplate">
        <rect x="${x - 40}" y="${BENCH_TOP + 30}" width="80" height="24" rx="2"></rect>
        <text x="${x}" y="${BENCH_TOP + 46.5}">${seat.nameplate}</text>
      </g>`;
  }

  /**
   * Returns the SVG markup for a bench.
   * seats:   array of up to nine { height, className, nameplate } (nameplate text must be escaped)
   * visitor: { className } for the visitor's chair
   * title:   accessible description of the picture
   */
  function svg({ seats, visitor, title, titleId }) {
    const chairs = seats.map((seat, index) => (seat ? chairHTML(seat, index) : "")).join("");
    const nameplates = seats.map((seat, index) => (seat ? nameplateHTML(seat, index) : "")).join("");
    const vx = seatX(9);

    const panels = Array.from({ length: 7 }, (_, index) => {
      const x = 180 + (index + 1) * 80;
      return `<line class="bench-panel" x1="${x}" y1="${BENCH_TOP + 22}" x2="${x}" y2="${HEIGHT}"></line>`;
    }).join("");

    // Chairs are drawn before the bench so the bench front hides their lower edge.
    // Nameplates are drawn after, on the bench front.
    return `
      <svg class="bench-svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-labelledby="${titleId}">
        <title id="${titleId}">${title}</title>
        ${chairs}
        <g class="chair chair-visitor ${visitor?.className || ""}" data-seat="9">
          <path class="chair-back" d="${chairPath(vx, VISITOR_HEIGHT)}"></path>
          <text class="chair-label" x="${vx}" y="${BENCH_TOP - VISITOR_HEIGHT / 2 + 6}">You</text>
        </g>

        <path class="bench-wing" d="M0 214 L180 ${BENCH_TOP} V${HEIGHT} H0 Z"></path>
        <path class="bench-wing" d="M${WIDTH} 214 L820 ${BENCH_TOP} V${HEIGHT} H${WIDTH} Z"></path>
        <rect class="bench-front" x="180" y="${BENCH_TOP}" width="640" height="${HEIGHT - BENCH_TOP}"></rect>
        <path class="bench-rail" d="M0 214 L180 ${BENCH_TOP} H820 L1000 214 V224 L820 ${BENCH_TOP + 10} H180 L0 224 Z"></path>
        ${panels}
        ${nameplates}
      </svg>`;
  }

  /** Where a seat sits on the drawing, as percentages, for placing buttons over it. */
  function seatBox(index, height) {
    const x = seatX(index);
    const top = BENCH_TOP - height;
    return {
      left: ((x - 40) / WIDTH) * 100,
      top: (top / HEIGHT) * 100,
      width: (80 / WIDTH) * 100,
      height: ((HEIGHT - top) / HEIGHT) * 100
    };
  }

  return { svg, seatBox, VISITOR_HEIGHT };
})();
