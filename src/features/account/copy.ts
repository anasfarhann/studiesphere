import { LIMITS } from "@/lib/site";

/** Suggested levels for the welcome step; the field also takes any other text. */
export const LEVEL_SUGGESTIONS = ["Form 1", "Form 2", "Form 3", "Form 4", "Form 5", "STPM", "Matriculation", "Diploma", "Degree", "Other"];

/** Where the person heard about Studiesphere. "Other" asks for their own words. */
export const HEARD_FROM = ["Friend or classmate", "Teacher", "Social media", "Search", "Other"];

/** User-facing copy for the welcome and complete-your-details step. Plain, specific, no exclamation marks. */
export const welcomeCopy = {
  metaTitle: "Welcome · Studiesphere",
  detailsTitle: "A few details first",
  detailsSubtitle: "We need these before you carry on. Other users never see them.",
  continue: "Continue",
  saving: "Saving",
  welcomeTitle: "Welcome to Studiesphere",
  welcomeSubtitle: "Tell us a little about your studies so we can fit Studiesphere to you. Every question is optional.",
  schoolLabel: "School, college or university",
  schoolPlaceholder: "SMK Taman Melawati",
  levelLabel: "Level",
  levelPlaceholder: "Form 4, Diploma, Degree",
  subjectsLabel: "Subjects",
  subjectInputLabel: "Add a subject",
  subjectPlaceholder: "Biology",
  addSubject: "Add",
  removeSubject: "Remove {subject}",
  subjectsHint: `Up to ${LIMITS.subjects}. Press Enter or Add after each one.`,
  subjectsFull: `You have added ${LIMITS.subjects} subjects, the most you can add.`,
  heardFromLabel: "How did you hear about Studiesphere?",
  heardFromOtherLabel: "Where did you hear about us?",
  updatesLabel: "Email me now and then about new features",
  save: "Save and continue",
  skip: "Skip for now",
  saveFailed: "Your answers could not be saved. Check your connection and try again.",
};
