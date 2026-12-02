// What the public /brick360/[slug] page holds back from the full report.
// Plain module (not "use client") so both page.tsx (server) and
// brick360-public-client.tsx read the same values.

// Brick360 sections shown only as a teaser, with a button to the full
// report in brickchat
export const LOCKED_SECTION_KEYS = ["areaConnectivity", "financials"];

// true: the locked sections' content is left out of the page entirely - not
// rendered, and stripped from the project data serialized into the HTML (see
// withoutLockedSectionData in page.tsx) - so search engines can't index it;
// the sections show a placeholder behind the blur.
// false: the real content is rendered, blurred - still in the HTML, so it's
// indexed.
export const HIDE_LOCKED_SECTION_CONTENT = true;
