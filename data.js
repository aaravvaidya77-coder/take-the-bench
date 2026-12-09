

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
        hook: "Students wore black armbands to protest the Vietnam War. Their school suspended them.",
        petitionerPoints: [
          "Wearing a black armband was silent, peaceful political protest, exactly the kind of speech the First Amendment protects most.",
          "The school banned armbands because officials disliked the antiwar message, not because anything had disrupted class.",
          "Students keep their constitutional rights when they walk into a school building."
        ],
        respondentPoints: [
          "Schools need authority to keep order, and a protest over a divisive war could easily spark conflict in the hallways.",
          "Officials set the rule in advance to prevent trouble, and courts should trust educators’ judgment about running their schools."
        ]
      },
      {
        slug: "new-jersey-v-tlo",
        name: "New Jersey v. T.L.O.",
        term: 1983,
        docket: "83-712",
        decided: 1985,
        hook: "A vice principal searched a student’s purse for cigarettes and found evidence she was selling marijuana.",
        petitionerPoints: [
          "School officials stand in for parents during the school day, so they shouldn’t be held to the warrant and probable cause rules that bind police.",
          "The vice principal had a solid reason to open the purse: a teacher had just caught T.L.O. smoking in the bathroom.",
          "Requiring probable cause would make it nearly impossible for schools to enforce their rules and keep students safe."
        ],
        respondentPoints: [
          "Teachers are government employees, so the Fourth Amendment limits their searches just as it limits the police.",
          "Even if looking for cigarettes was justified, digging through her purse and reading her private papers went too far.",
          "Evidence from an unconstitutional search shouldn’t be used to convict her in juvenile court."
        ]
      },
      {
        slug: "morse-v-frederick",
        name: "Morse v. Frederick",
        term: 2006,
        docket: "06-278",
        decided: 2007,
        hook: "At an Olympic torch relay, a student unrolled a banner reading “BONG HiTS 4 JESUS.”",
        petitionerPoints: [
          "Schools have a strong interest in fighting illegal drug use, and the banner appeared to promote it at a school-approved event during school hours.",
          "Schools can discipline student speech that undermines their educational mission, even when adults could say the same thing freely.",
          "Principals have to make quick judgment calls and shouldn’t face personal lawsuits for reasonable decisions."
        ],
        respondentPoints: [
          "The banner was a nonsense joke meant to get on television, not a message urging anyone to use drugs.",
          "He was on a public sidewalk, not in a classroom, and nothing disrupted the school day.",
          "Letting schools punish any speech that conflicts with their ‘mission’ would let them silence almost anything they dislike."
        ]
      },
      {
        slug: "mahanoy-v-bl",
        name: "Mahanoy Area School District v. B.L.",
        term: 2020,
        docket: "20-255",
        decided: 2021,
        hook: "A cheerleader who missed the varsity squad posted a profane Snapchat on a Saturday, off campus.",
        petitionerPoints: [
          "Schools must be able to address student speech that disrupts school life, and online posts reach classmates wherever they are written.",
          "The profane post targeted the team and the school, undermining the cheer program’s rules and teamwork.",
          "Drawing the line at the school gate makes no sense when cyberbullying and threats spread from off campus."
        ],
        respondentPoints: [
          "B.L. posted on a Saturday, off campus, on her own time, which is the territory of parents, not schools.",
          "Letting schools punish off-campus speech would give them power over everything students say, around the clock.",
          "Her post was crude frustration, not a threat, and it caused no real disruption at school."
        ]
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
        hook: "Agents aimed a thermal imager at a house to spot the heat lamps used to grow marijuana.",
        petitionerPoints: [
          "The home gets the Fourth Amendment’s strongest protection, and the thermal imager revealed details from inside it that agents could not have learned without going in.",
          "If police can use technology to ‘see’ through walls without a warrant, privacy at home will shrink every time the technology improves."
        ],
        respondentPoints: [
          "The imager detected only heat escaping from the outside walls; it showed no people, objects or private activity.",
          "Heat radiating from a house is exposed to anyone outside, like smoke from a chimney, so measuring it isn’t a search."
        ]
      },
      {
        slug: "united-states-v-jones",
        name: "United States v. Jones",
        term: 2011,
        docket: "10-1259",
        decided: 2012,
        hook: "Police attached a GPS tracker to a suspect’s Jeep and followed every trip for 28 days.",
        petitionerPoints: [
          "A car driving on public roads has no expectation of privacy in where it goes, since anyone can watch it.",
          "The GPS recorded only what officers following the car could have seen themselves, so no warrant was needed."
        ],
        respondentPoints: [
          "Attaching a device to someone’s car is a physical intrusion on their property, which the Fourth Amendment forbids without a valid warrant.",
          "Tracking every trip for four weeks builds a detailed picture of a person’s life that no ordinary observer could piece together."
        ]
      },
      {
        slug: "riley-v-california",
        name: "Riley v. California",
        term: 2013,
        docket: "13-132",
        decided: 2014,
        hook: "After an arrest, police searched the man’s smartphone without getting a warrant first.",
        petitionerPoints: [
          "A smartphone holds an enormous amount of private information, far more than anything a person could carry in their pockets.",
          "Once police have the phone in hand, it can’t hurt anyone or be destroyed, so there is time to get a warrant."
        ],
        respondentPoints: [
          "Police have long been allowed to search items found on a person they arrest, and a phone is no different from a wallet or address book.",
          "Evidence on a phone can be wiped remotely or locked behind encryption, so officers need to act quickly."
        ]
      },
      {
        slug: "carpenter-v-united-states",
        name: "Carpenter v. United States",
        term: 2017,
        docket: "16-402",
        decided: 2018,
        hook: "Prosecutors obtained 127 days of a suspect’s cell phone location records without a warrant.",
        petitionerPoints: [
          "Months of cell phone location records create a detailed map of a person’s movements and, with it, their private life.",
          "People don’t truly choose to share location data; carrying a phone is essential to modern life."
        ],
        respondentPoints: [
          "The records belonged to the phone companies, and people have no privacy right in information they hand over to a third party.",
          "Cell tower data is imprecise, and prosecutors obtained it with a court order under a law Congress passed for exactly this purpose."
        ]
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
        hook: "Washington, D.C. banned handguns in the home. A security guard wanted to keep one for self-defense.",
        petitionerPoints: [
          "The Second Amendment’s opening words tie the right to bear arms to service in a well-regulated militia.",
          "It was written to stop the federal government from disarming state militias, not to guarantee a personal right to own guns.",
          "Cities need room to address gun violence, and D.C. banned only handguns while allowing registered rifles and shotguns."
        ],
        respondentPoints: [
          "“The right of the people” means an individual right, just as the same phrase does in the First and Fourth Amendments.",
          "The militia clause explains one purpose of the right but doesn’t limit who holds it.",
          "A total ban on handguns at home, the most common weapon for self-defense, can’t be squared with any meaningful right to keep and bear arms."
        ]
      },
      {
        slug: "citizens-united-v-fec",
        name: "Citizens United v. FEC",
        term: 2008,
        docket: "08-205",
        decided: 2010,
        hook: "A nonprofit wanted to air a film criticizing Hillary Clinton during the 2008 primaries.",
        petitionerPoints: [
          "Political speech is the heart of the First Amendment, and the government can’t ban it just because the speaker is a corporation.",
          "Forming a separate political committee is costly and burdensome, so the law effectively silences many groups, including small nonprofits.",
          "Spending that isn’t coordinated with a candidate doesn’t create the kind of corruption that could justify a ban."
        ],
        respondentPoints: [
          "Corporations can amass enormous wealth that could distort elections and drown out individual voters.",
          "Spending limits help prevent corruption and the appearance that candidates are beholden to big spenders.",
          "Corporations can still speak through political committees funded by voluntary donations, which also protects shareholders who disagree."
        ]
      },
      {
        slug: "shelby-county-v-holder",
        name: "Shelby County v. Holder",
        term: 2012,
        docket: "12-96",
        decided: 2013,
        hook: "An Alabama county challenged the formula requiring some states to get federal approval before changing voting laws.",
        petitionerPoints: [
          "The coverage formula relies on voting data from the 1960s and 1970s and no longer reflects current conditions.",
          "Forcing certain states to get federal permission before any voting change treats them unequally and intrudes on their authority.",
          "Other parts of the Voting Rights Act, like lawsuits against discriminatory rules, can still stop discrimination."
        ],
        respondentPoints: [
          "Congress renewed the law in 2006 after reviewing an extensive record of continued discrimination in the covered areas.",
          "The Constitution gives Congress the power to enforce voting rights, and courts should defer to its judgment.",
          "Preclearance stops discriminatory changes before they take effect, while lawsuits can take years to win."
        ]
      },
      {
        slug: "obergefell-v-hodges",
        name: "Obergefell v. Hodges",
        term: 2014,
        docket: "14-556",
        decided: 2015,
        hook: "Couples in four states challenged laws that refused to license or recognize same-sex marriages.",
        petitionerPoints: [
          "Marriage is a fundamental right, and the Fourteenth Amendment protects it for same-sex couples as well.",
          "Excluding same-sex couples denies them equal protection of the laws and harms their families and children.",
          "Refusing to recognize marriages from other states leaves couples’ legal status uncertain when they travel or move."
        ],
        respondentPoints: [
          "The Constitution doesn’t define marriage, so each state’s voters should decide the question through the democratic process.",
          "Marriage has traditionally been defined as a union of a man and a woman, and states can rationally keep that definition.",
          "Courts shouldn’t cut short a national debate that was still unfolding in legislatures and at the ballot box."
        ]
      }
    ]
  }
];
