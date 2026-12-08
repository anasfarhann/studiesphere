/**
 * Landing page copy (the public home at /). Plain, specific, sentence case; no hype, no invented numbers.
 * Sample values inside the product views (class times, the quiz code, player names) are samples, not claims.
 */
export const landingCopy = {
  nav: {
    home: "Studiesphere home",
    label: "Main navigation",
    tour: "How it fits",
    signIn: "Sign in",
  },
  hero: {
    title: "Handwritten notes, with the lecture beside them",
    lead: "Notes, timetable, flashcards and quiz rooms for students on iPad and laptop.",
    primary: "Create a free account",
    secondary: "I already have an account",
    devices: "Made for iPad and Apple Pencil. Pick up your notes on your laptop, too.",
    imageAlt:
      "A notes page titled Cell biology: handwriting, a yellow highlight, a sketch of a mitochondrion with its cristae labelled in red, and a lecture recording of 12 minutes 40 seconds below the notes.",
  },
  map: {
    title: "How one subject fits together",
    lead: "Classes link to folders, folders hold your pages, and a deck becomes a live quiz.",
    laneOne: "From the timetable to the page",
    laneTwo: "From a deck to a live room",
  },
  folders: {
    title: "A folder for every subject",
    lead: "Pages, photos, PDFs and recordings stay with their subject, and sync between iPad and laptop.",
    imageAlt:
      "The Studiesphere home screen: the side navigation, recent pages from Biology and Chemistry, and folders for Biology, Chemistry and History, each marked with its own colour.",
  },
  timetable: {
    title: "The week, with now in red",
    lead: "Each class in your timetable links to its subject’s folder.",
    scrollLabel: "Sample week timetable. Scrolls sideways on small screens.",
  },
  flashcards: {
    title: "Flashcards that space themselves",
    lead: "Rate each card Again, Hard, Good or Easy. Reviews space out to match.",
  },
  quiz: {
    title: "A live quiz from your deck",
    lead: "Host a room from a flashcard deck. Classmates join with the code and answer in real time.",
  },
  questions: {
    title: "Before you sign up",
    items: [
      { q: "Is it free?", a: "Yes. Create a free account and start with a page." },
      { q: "Do I need an iPad?", a: "Handwriting is made for iPad and Apple Pencil. Notes sync to your laptop." },
      { q: "What goes on a page?", a: "Ink, highlighter, text, photos, PDFs and lecture recordings." },
      { q: "How do classmates join a quiz?", a: "With the six-character code the host shares." },
    ],
  },
  close: {
    title: "Ready for your next study session?",
    lead: "Start with a page, then add the material you need.",
  },
  footer: {
    signOff: "Your notes stay yours.",
    signIn: "Sign in",
  },
} as const;
