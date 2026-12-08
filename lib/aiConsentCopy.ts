/**
 * The AI-journal privacy toggle's subtitle (Profile → Privacy): a consent
 * statement saying what Ask reads in each journal (QA F-13).
 *
 * The baby text must list what functions/src/systemPrompt.ts buildBabyPrompt
 * sends. __tests__/unit/babyPromptFields.test.ts pins those fields, so adding
 * one there fails until this text (and the test) are updated.
 */
export const AI_JOURNAL_SUBTITLE = {
  pregnancy: 'Ask personalises answers with your week, symptoms and visits. Turn off to stop sharing them.',
  baby: "Ask personalises answers with your baby's name, age, birth details, recent feeds, sleep and diapers (including your notes), growth and health. Turn off to stop sharing them.",
} as const;
