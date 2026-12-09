/**
 * Community copy that differs by journal (QA F-13): baby-mode parents aren't
 * "expecting", and there's no "this week" of pregnancy to talk about.
 */
export function communityCopy(babyMode: boolean) {
  return {
    gate: babyMode
      ? 'Plus lets you post updates and comment with other parents.'
      : 'Post updates and comment with other expecting parents with Plus.',
    emptyBody: babyMode
      ? 'Ask a question or share how things are going — other parents are here to help.'
      : 'Ask a question or share how this week is going — other parents are here to help.',
    preview: babyMode ? ('communityBaby' as const) : ('community' as const),
  };
}
