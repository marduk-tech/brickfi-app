"use client";

import posthog from "posthog-js";
import { env, PLACE_TIMELINE } from "./constants";
import { useSearchParams } from "next/navigation";
import { COLORS, FONT_SIZE } from "../theme/style-constants";

export const nestedPropertyAccessor = (
  record: any,
  keys: string | string[],
) => {
  if (Array.isArray(keys)) {
    return keys.reduce(
      (obj, key) => (obj && obj[key] !== undefined ? obj[key] : undefined),
      record,
    );
  } else {
    return record[keys];
  }
};

export function useUrlParams() {
  return useSearchParams();
}

export const getMinMaxPrices = (prices: number[]) => {
  if (!Array.isArray(prices) || prices.length === 0) {
    return null; // or throw an error
  }
  let min = prices[0];
  let max = prices[0];

  for (const num of prices) {
    if (num < min) min = num;
    if (num > max) max = num;
  }

  const minText = String(rupeeAmountFormat(min));
  const maxText = String(rupeeAmountFormat(max));
  if (minText === maxText) return minText;
  // show a unit shared by both ends once: "2.9-3.5 Cr", not "2.9 Cr-3.5 Cr"
  const suffix = [" Cr", " Lacs"].find(
    (s) => minText.endsWith(s) && maxText.endsWith(s),
  );
  return suffix
    ? `${minText.slice(0, -suffix.length)}-${maxText}`
    : `${minText}-${maxText}`;
};
const toRoman = (num: number) => {
  const romanMap: [number, string][] = [
    [1000, "M"],
    [900, "CM"],
    [500, "D"],
    [400, "CD"],
    [100, "C"],
    [90, "XC"],
    [50, "L"],
    [40, "XL"],
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ];
  let result = "";
  for (const [value, symbol] of romanMap) {
    while (num >= value) {
      result += symbol;
      num -= value;
    }
  }
  return result;
};

// covers phase/block numbering (e.g. "Phase II"); real project names don't
// go past this range, kept small to avoid false positives on ordinary words
// that happen to be spelled with roman numeral letters (e.g. "mix", "civil")
const ROMAN_NUMERALS = new Set(
  Array.from({ length: 49 }, (_, i) => toRoman(i + 1)),
);

export const capitalize = (input: string) => {
  if (!input) {
    return "";
  }
  return input.toLowerCase().replace(/\b\w+\b/g, (word) => {
    const upper = word.toUpperCase();
    return ROMAN_NUMERALS.has(upper)
      ? upper
      : word.charAt(0).toUpperCase() + word.slice(1);
  });
};

export const driverStatusLabel = (status: string) => {
  if (status == PLACE_TIMELINE.ANNOUNCED) {
    return "Proposed";
  } else if (status == PLACE_TIMELINE.PRE_CONSTRUCTION) {
    return "Land Acquisition/Planning";
  } else if (status == PLACE_TIMELINE.CONSTRUCTION) {
    return "Under Construction";
  } else if (status == PLACE_TIMELINE.LAUNCHED) {
    return "Recently Launched";
  } else {
    return "Operational";
  }
};

export const rupeeAmountFormat = (amt: string | number) => {
  const amtNum = typeof amt == "string" ? parseInt(amt) : Math.round(amt);
  if (!amtNum || isNaN(amtNum)) {
    return amt;
  }
  const val = Math.abs(amtNum);
  const lacs = Number((amtNum / 100000).toFixed(1));
  // amounts that round to 100 Lacs (e.g. 99.96 L) read better as 1 Cr
  if (val >= 10000000 || Math.abs(lacs) >= 100)
    return `${Number((amtNum / 10000000).toFixed(1))} Cr`;
  if (val >= 100000) return `${lacs} Lacs`;
  return amtNum;
};

export const thsndFormat = (amt: string | number) => {
  const amtNum = typeof amt == "string" ? parseInt(amt) : Math.round(amt);
  if (!amtNum || isNaN(amtNum)) {
    return amt;
  }
  const val = Math.abs(amtNum);
  if (val >= 1000) return `${Math.floor(amtNum / 1000)},${String(amtNum % 1000).padStart(3, "0")}`;
  return amtNum;
};

// sent as-is (no prefix) - brickchat events are named bkchat-*
export const captureAnalyticsEvent = (event: string, props: any) => {
  if (env == "production") {
    try {
      console.log("captured posthog event: ", event);
      posthog.capture(event, props || {});
    } catch (err: any) {
      console.warn("error while capturing posthog event: ", err);
    }
  }
};

export const getCategoryScore = (dataPt: any) => {
  if (!dataPt) {
    return 0;
  }
  let totRating = 0,
    ct = 0;
  Object.keys(dataPt).forEach((subPt) => {
    if (dataPt[subPt]?.rating) {
      totRating += dataPt[subPt].rating;
      ct++;
    }
  });
  if (!totRating) {
    return 0;
  }
  return totRating / ct;
};

// a project's overall score (0-100): plain average of its pillar scores,
// skipping unrated pillars - 0 when none are rated
export const getOverallScore = (
  pillarScores?: Record<string, number | null | undefined> | null,
): number => {
  const rated = Object.values(pillarScores || {}).filter(
    (score): score is number => !!score,
  );
  return rated.length
    ? rated.reduce((sum, score) => sum + score, 0) / rated.length
    : 0;
};

export const fetchPmtPlan = (txt: any) => {
  let pmtPlan;
  try {
    pmtPlan = txt.split("\n")[0].replaceAll("#", "");
  } catch (err) {
    console.log("could not find pmt plan");
  }
  return pmtPlan;
};

export const txtToId = (txt: string) => {
  return txt
    .toLowerCase() // convert to lowercase
    .replace(/[^a-z0-9\s]/g, "") // remove special characters
    .trim() // remove leading/trailing spaces
    .replace(/\s+/g, "_"); // replace spaces with underscore
};

export const renderCitations = (citations: any) => {
  if (!citations || !Array.isArray(citations)) {
    return [];
  }

  return citations
    .filter((c: any) => c.url.indexOf("wikipedia") == -1)
    .map((citation: any) => {
      const domain = citation.url.match(
        /^(?:https?:\/\/)?(?:www\.)?([^/]+)/,
      )[1];
      return (
        <a
          href={citation.url}
          target="_blank"
          style={{
            textDecoration: "none",
            fontSize: FONT_SIZE.SUB_TEXT,
            padding: "2px 4px",
            backgroundColor: COLORS.bgColor,
            borderRadius: 8,
            color: COLORS.textColorMedium,
            border: `1px solid ${COLORS.borderColor}`,
            marginRight: 4,
          }}
        >
          {domain}
        </a>
      );
    });
};

// Index of the collection every save/request writes to: always the user's
// FIRST collection, whatever it's named - the same one usePinnedProjects
// shows as their saved projects - or -1 when they have none yet (callers
// then create one, named "default").
export const getSaveCollectionIndex = (savedLvnzyProjects?: any[]): number =>
  savedLvnzyProjects?.length ? 0 : -1;

// Returns a copy of savedLvnzyProjects with lvnzyProjectId prepended to the
// save collection (see getSaveCollectionIndex; created if missing). Existing
// entries may be populated project docs, so they're normalized back to
// plain ids since POST /user/:id replaces the whole array.
export const addProjectToDefaultCollection = (
  savedLvnzyProjects: any[] = [],
  lvnzyProjectId: string,
): any[] => {
  const next = [...savedLvnzyProjects];
  const index = getSaveCollectionIndex(next);

  if (index === -1) {
    next.push({ collectionName: "default", projects: [lvnzyProjectId] });
    return next;
  }

  const existingIds = (next[index].projects || []).map((p: any) =>
    (p?._id || p)?.toString(),
  );
  next[index] = {
    ...next[index],
    projects: removeDuplicatesAndPrepend(existingIds, lvnzyProjectId),
  };
  return next;
};

// Dedupe a list of ids and put newId at the front
export const removeDuplicatesAndPrepend = (
  arr: string[],
  newId: string,
): string[] => {
  const uniqueSet = new Set(
    arr.filter((id) => id?.toString() !== newId.toString()),
  );
  return [newId, ...Array.from(uniqueSet)];
};
