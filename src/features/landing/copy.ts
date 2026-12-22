import { PLAN_LIMITS, PRO_PRICE } from "@/features/plans/limits";

/**
 * Landing page copy (the public home at /). Plain, specific, sentence case; no hype, no invented numbers.
 * Sample values inside the product views (class times, the quiz code, player names) are samples, not claims.
 * Every plan limit below is read from the app's own constants, so the page can't drift from the product.
 */

const free = PLAN_LIMITS.free;
const pro = PLAN_LIMITS.pro;
const freeDecks = free.decks + free.quizDecks;

const notesAlt =
  "A notes page titled Cell biology: handwriting, a yellow highlight, a sketch of a mitochondrion with its cristae labelled in red, and a lecture recording of 12 minutes 40 seconds below the notes.";

export const landingCopy = {
  nav: {
    home: "Studiesphere home",
    label: "Main navigation",
    how: "How it works",
    pricing: "Pricing",
    questions: "Questions",
    signIn: "Sign in",
    progress: "Reading progress",
  },
  hero: {
    eyebrow: "Notes for students",
    title: "Handwritten notes, with the lecture beside them",
    lead: "Notes, timetable, flashcards and quiz rooms for students on iPad and laptop.",
    ticks: ["Made for Apple Pencil", "iPad and laptop", `Free for ${free.pages} pages and ${freeDecks} decks`],
    primary: "Create a free account",
    secondary: "I already have an account",
    loopLabel: "A sample notes page being written by hand, with a lecture recording running",
    pageTitle: "Cell biology",
    lineOne: "The mitochondrion makes ATP",
    lineTwo: "cristae fold the inner membrane",
    recording: "Recording",
    pause: "Pause motion",
    play: "Play motion",
  },
  subjects: {
    label: "Every subject gets its own colour and folder",
    names: ["Biology", "Chemistry", "History", "Maths", "Physics", "Economics", "English", "Geography"],
  },
  why: {
    eyebrow: "Why one app",
    title: "Your notes, classes and revision, finally in one place",
    before: "Before",
    after: "With Studiesphere",
    rows: [
      { before: "Notes in one app, timetable in another", after: "Each class opens its own folder" },
      { before: "Lecture audio lost on your phone", after: "The recording sits beside your notes" },
      { before: "Re-reading everything the night before", after: "Flashcards that space themselves" },
      { before: "Quizzing friends in a group chat", after: "A live quiz room with one code" },
    ],
  },
  inside: {
    eyebrow: "Inside Studiesphere",
    title: "Write on iPad. Revise anywhere.",
    lead: "Every page keeps its ink, highlights, photos, PDFs and recordings, and syncs to your laptop.",
    highlights: [
      { icon: "mic", text: "Record the lecture right on your page" },
      { icon: "cards", text: "Flashcards come back just before you forget" },
      { icon: "users", text: "Quiz your class with a 6-letter code" },
    ],
    more: "See how it works",
    notesAlt,
    foldersAlt:
      "The Studiesphere home screen: the side navigation, recent pages from Biology and Chemistry, and folders for Biology, Chemistry and History, each marked with its own colour.",
  },
  how: {
    eyebrow: "How it works",
    title: "Four tools, one subject at a time",
    contents: "Tools",
    chapter: "Tool",
    notesAlt,
    scrollLabel: "Sample week timetable. Scrolls sideways on small screens.",
    chapters: [
      {
        id: "notes",
        name: "Notes",
        title: "The page",
        lead: "Write and draw with Apple Pencil on dotted paper. Record the lecture while you write, and it stays on the page.",
        ticks: ["Ink, highlighter and text", "Photos and PDFs", "Lecture recordings"],
      },
      {
        id: "timetable",
        name: "Timetable",
        title: "The week",
        lead: "Now is always in red. Each class in your timetable opens its subject’s folder, so the right notes are one tap away.",
        ticks: ["Classes by day and time", "The class on now, marked", "A folder for each subject"],
      },
      {
        id: "flashcards",
        name: "Flashcards",
        title: "The cards",
        lead: "Rate each card Again, Hard, Good or Easy. Reviews space out to match, so you study what’s due.",
        ticks: ["Four ratings", "Reviews that space out", "Cards due, counted on Home"],
      },
      {
        id: "quiz",
        name: "Quiz room",
        title: "The room",
        lead: "Host a room from a quiz deck. Classmates join with the code and answer in real time, and each room shuffles its questions.",
        ticks: ["A six-character code", "Answers in real time", "Questions shuffled per room"],
      },
    ],
  },
  start: {
    eyebrow: "Get started",
    title: "Ready before tomorrow’s class",
    steps: ["Make an account", "Add this week’s classes", "Open a page and press record"],
    scanTitle: "On a laptop? Open it on your iPad.",
    scanBody: "Point the iPad camera at this code to open sign-up.",
    scanAlt: "A code that opens Studiesphere sign-up",
  },
  pricing: {
    eyebrow: "Pricing",
    title: "Start free. Upgrade when you need more.",
    free: {
      name: "Free",
      price: "RM0",
      items: [
        `${free.pages} pages`,
        `${free.decks} flashcard decks`,
        `${free.quizDecks} quiz decks, ${free.questionsPerQuizDeck} questions each`,
      ],
    },
    pro: {
      name: "Pro",
      price: PRO_PRICE.launch,
      regular: PRO_PRICE.regular,
      regularLabel: "Usual price",
      note: "Launch price, one-off payment",
      soon: "Buying Pro opens soon. Promo codes work now.",
      items: ["Unlimited pages and decks", `${pro.questionsPerQuizDeck} questions per quiz deck`, "Sharing and more storage"],
    },
  },
  questions: {
    eyebrow: "Questions",
    title: "Before you sign up",
    items: [
      {
        q: "Is it free?",
        a: `You can start free with ${free.pages} pages, ${free.decks} flashcard decks and ${free.quizDecks} quiz decks.`,
      },
      { q: "Do I need an iPad?", a: "Handwriting is made for iPad and Apple Pencil. Notes sync to your laptop." },
      { q: "What goes on a page?", a: "Ink, highlighter, text, photos, PDFs and lecture recordings." },
      { q: "How do classmates join a quiz?", a: "With the six-character code the host shares." },
    ],
  },
  footer: {
    signOff: "Your notes stay yours.",
    columns: [
      {
        title: "Product",
        links: [
          { label: "How it works", href: "#how" },
          { label: "Pricing", href: "#pricing" },
          { label: "Questions", href: "#questions" },
        ],
      },
      {
        title: "Account",
        links: [
          { label: "Sign in", href: "/login" },
          { label: "Create account", href: "/signup" },
        ],
      },
      {
        title: "Help",
        links: [
          { label: "Terms", href: "/terms" },
          { label: "Privacy", href: "/privacy" },
        ],
      },
    ],
  },
} as const;
