/**
 * Terms and Privacy Policy copy. Plain English, short paragraphs. Reviewed by the owner (not by a lawyer, and the pages
 * say so). Payments are not live, so everyone is on the free plan.
 */
export type LegalSection = { heading: string; paragraphs: string[] };

export type LegalDoc = {
  metaTitle: string;
  metaDescription: string;
  title: string;
  intro: string;
  sections: LegalSection[];
};

export const legalShared = {
  reviewNote: "This text is written in plain English. It has not been reviewed by a lawyer and may change.",
  lastUpdated: "Last updated",
  backHome: "Back to Studiesphere",
  contactLead: "Questions? Email",
  termsLink: "Terms",
  privacyLink: "Privacy",
  footerLabel: "Legal pages",
} as const;

export const termsCopy: LegalDoc = {
  metaTitle: "Terms of use · Studiesphere",
  metaDescription: "The plain-English rules for using Studiesphere, the study app for notes, timetable, flashcards and quiz rooms.",
  title: "Terms of use",
  intro: "These are the rules for using Studiesphere. We have tried to keep them short and clear.",
  sections: [
    {
      heading: "The service",
      paragraphs: [
        "Studiesphere is a study app. You can keep handwritten notes, PDFs and lecture recordings, plan your timetable, make flashcards and join quiz rooms.",
        "We are a small team and the app is still growing. Features can change, and sometimes things break. We will do our best to keep it running.",
      ],
    },
    {
      heading: "Your account",
      paragraphs: [
        "You need an account to use most of the app. Give us accurate details and keep your password to yourself.",
        "You are responsible for what happens under your account. If you think someone else has got into it, change your password and email us.",
      ],
    },
    {
      heading: "Using Studiesphere properly",
      paragraphs: [
        "Please do not use Studiesphere to break the law, harass or bully others, share anything that harms or exposes other people, or upload files you have no right to share.",
        "Please do not try to break the app, get into other people's accounts or data, or overload it with automated requests.",
        "In quiz rooms, be kind. We can remove content or close an account that breaks these rules.",
      ],
    },
    {
      heading: "Your content stays yours",
      paragraphs: [
        "Your notes, files, recordings and flashcards belong to you. We do not claim ownership of them.",
        "You give us permission to store and show your content back to you, and to the people you choose to share it with, so the app can work. That is all the permission we need.",
      ],
    },
    {
      heading: "Free plan now, paid plans later",
      paragraphs: [
        "Payments are not live yet. Everyone is on the free plan.",
        "We may add paid plans later. If we do, we will tell you before anything changes, and nothing will be charged without you choosing to pay.",
      ],
    },
    {
      heading: "Ending your account",
      paragraphs: [
        "You can delete your account at any time from Settings, using Delete my account. Your data is removed when you do.",
        "We may suspend or close an account that breaks these terms. Where we can, we will tell you why.",
      ],
    },
    {
      heading: "Changes to these terms",
      paragraphs: [
        "We may update these terms. The date at the top shows when they last changed. If you keep using Studiesphere after a change, you accept the new version.",
      ],
    },
    {
      heading: "No guarantees",
      paragraphs: [
        "Studiesphere is provided as it is. Please keep your own copy of anything you cannot afford to lose, such as exam notes.",
      ],
    },
  ],
};

export const privacyCopy: LegalDoc = {
  metaTitle: "Privacy policy · Studiesphere",
  metaDescription: "What Studiesphere collects, why, where it is stored and how you can see, correct or delete your data.",
  title: "Privacy policy",
  intro: "This explains what Studiesphere collects about you, why, and what you can do about it. We do not sell your data and we do not show ads.",
  sections: [
    {
      heading: "Who we are",
      paragraphs: [
        "Studiesphere is a study app for students in Malaysia, run by a small team. In this policy, we and us mean the Studiesphere team.",
      ],
    },
    {
      heading: "What we collect",
      paragraphs: [
        "Account details: your email address and password. Your password is stored in a protected form, not as plain text.",
        "About you: your name, birth date and role (student, teacher or parent). You can also add a school, level, subjects and how you heard about us, but those are optional.",
        "Your study content: the notes, PDFs, recordings, timetable entries, flashcards and quiz activity you create or upload.",
        "Activity: the time you were last active in the app.",
      ],
    },
    {
      heading: "Why we collect it",
      paragraphs: [
        "We use your details to run your account and show you your own study content. We use your birth date to know whether you are under 18. We use the optional details and last-active time to understand how the app is used and to make it better.",
        "We do not use your content for advertising.",
      ],
    },
    {
      heading: "Where it is stored",
      paragraphs: [
        "Your data is stored with Supabase, in their Singapore region. The app itself is hosted on Vercel.",
        "These companies process data for us so the app can work. We do not sell your data to anyone.",
      ],
    },
    {
      heading: "Cookies and emails",
      paragraphs: [
        "We use a few small cookies: some keep you signed in and keep password resets secure, and one remembers whether you chose light or dark mode. We do not use cookies for advertising or tracking.",
        "Emails about your account, such as confirming your address or resetting your password, are sent through Supabase.",
      ],
    },
    {
      heading: "How long we keep it",
      paragraphs: [
        "We keep your data until you delete your account. When you delete it, your account details, profile and study content are removed.",
      ],
    },
    {
      heading: "Your rights",
      paragraphs: [
        "Under Malaysia's Personal Data Protection Act (PDPA), you can ask to see, correct and delete the personal data we hold about you.",
        "To see it, use Download my data in Settings. To correct it, change your details in Settings. To delete it, use Delete my account in Settings.",
        "If you cannot do something from Settings, email us and we will help.",
      ],
    },
    {
      heading: "Under 18",
      paragraphs: [
        "There is no minimum age to use Studiesphere.",
        "If you are under 18, please make sure a parent or guardian knows you use Studiesphere. They are welcome to email us with any questions.",
        "We do not sell data or show ads to anyone, including people under 18.",
      ],
    },
    {
      heading: "Changes to this policy",
      paragraphs: [
        "We may update this policy. The date at the top shows when it last changed.",
      ],
    },
  ],
};
