/**
 * The AI-journal privacy toggle's subtitle (Profile → Privacy): a consent
 * statement saying what Ask reads in each journal (QA F-13).
 *
 * Each text must list what functions/src/systemPrompt.ts sends for that journal.
 * __tests__/unit/babyPromptFields.test.ts and pregnancyPromptFields.test.ts pin
 * those fields, so adding one there fails until this text (and the test) are updated.
 */
export const AI_JOURNAL_SUBTITLE = {
  pregnancy:
    "Ask personalises answers with your name, due date, your baby's name and birth date, recent symptoms and visits (including your notes), milestones, and upcoming appointment dates. Turn off to stop sharing them.",
  baby: "Ask personalises answers with your baby's name, age, birth details, recent feeds, sleep and diapers (including your notes), growth and health. Turn off to stop sharing them.",
} as const;
