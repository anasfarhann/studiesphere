export const CONTACT_EMAIL = "anasfarhan00@gmail.com";
export const TERMS_VERSION = "2026-12-09";

export const ROLES = ["student", "teacher", "parent"] as const;
export type Role = (typeof ROLES)[number];

/** Field length limits; the database checks and the form `maxLength` values agree with these. */
export const LIMITS = {
  name: 80,
  school: 120,
  level: 60,
  heardFrom: 120,
  subjects: 12,
  subject: 40,
} as const;
