/* ==========================================================================
   Take the Bench: case data

   Each case points to its Oyez record by October Term year and docket number:
   https://api.oyez.org/cases/{term}/{docket}
   The question presented, parties, argument audio, and the Court's ruling
   load from Oyez. The hooks below are short summaries written for this site.
   ========================================================================== */

"use strict";

const DOCKETS = [
  {
    id: "students",
    title: "Students’ rights",
    prompt: "How much of the Constitution comes to school with you?",
    cases: [
      {
        slug: "tinker-v-des-moines",
        name: "Tinker v. Des Moines",
        term: 1968,
        docket: "21",
        decided: 1969,
        hook: "Students wore black armbands to protest the Vietnam War. Their school suspended them."
      },
      {
        slug: "new-jersey-v-tlo",
        name: "New Jersey v. T.L.O.",
        term: 1984,
        docket: "83-712",
        decided: 1985,
        hook: "A vice principal searched a student’s purse for cigarettes and found evidence she was selling marijuana."
      },
      {
        slug: "morse-v-frederick",
        name: "Morse v. Frederick",
        term: 2006,
        docket: "06-278",
        decided: 2007,
        hook: "At an Olympic torch relay, a student unrolled a banner reading “BONG HiTS 4 JESUS.”"
      },
      {
        slug: "mahanoy-v-bl",
        name: "Mahanoy Area School District v. B.L.",
        term: 2020,
        docket: "20-255",
        decided: 2021,
        hook: "A cheerleader who missed the varsity squad posted a profane Snapchat on a Saturday, off campus."
      }
    ]
  },
  {
    id: "phone",
    title: "Your phone and the Constitution",
    prompt: "What can the government learn about you without a warrant?",
    cases: [
      {
        slug: "kyllo-v-united-states",
        name: "Kyllo v. United States",
        term: 2000,
        docket: "99-8508",
        decided: 2001,
        hook: "Agents aimed a thermal imager at a house to spot the heat lamps used to grow marijuana."
      },
      {
        slug: "united-states-v-jones",
        name: "United States v. Jones",
        term: 2011,
        docket: "10-1259",
        decided: 2012,
        hook: "Police attached a GPS tracker to a suspect’s Jeep and followed every trip for 28 days."
      },
      {
        slug: "riley-v-california",
        name: "Riley v. California",
        term: 2013,
        docket: "13-132",
        decided: 2014,
        hook: "After an arrest, police searched the man’s smartphone without getting a warrant first."
      },
      {
        slug: "carpenter-v-united-states",
        name: "Carpenter v. United States",
        term: 2017,
        docket: "16-402",
        decided: 2018,
        hook: "Prosecutors obtained 127 days of a suspect’s cell phone location records without a warrant."
      }
    ]
  },
  {
    id: "one-vote",
    title: "Decided by one vote",
    prompt: "Five to four. Every seat on the bench mattered.",
    cases: [
      {
        slug: "dc-v-heller",
        name: "District of Columbia v. Heller",
        term: 2007,
        docket: "07-290",
        decided: 2008,
        hook: "Washington, D.C. banned handguns in the home. A security guard wanted to keep one for self-defense."
      },
      {
        slug: "citizens-united-v-fec",
        name: "Citizens United v. FEC",
        term: 2008,
        docket: "08-205",
        decided: 2010,
        hook: "A nonprofit wanted to air a film criticizing Hillary Clinton during the 2008 primaries."
      },
      {
        slug: "shelby-county-v-holder",
        name: "Shelby County v. Holder",
        term: 2012,
        docket: "12-96",
        decided: 2013,
        hook: "An Alabama county challenged the formula requiring some states to get federal approval before changing voting laws."
      },
      {
        slug: "obergefell-v-hodges",
        name: "Obergefell v. Hodges",
        term: 2014,
        docket: "14-556",
        decided: 2015,
        hook: "Couples in four states challenged laws that refused to license or recognize same-sex marriages."
      }
    ]
  }
];
