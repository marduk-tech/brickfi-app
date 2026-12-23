import * as turf from "@turf/turf";
import { COLORS } from "../../theme/style-constants";
import { IDriverPlace } from "../../types/Project";

// Rush-hour traffic for a highway driver, shared by both maps' road drivers
// (map-drivers/road-drivers.tsx on Leaflet, map-view-google/markers/
// road-drivers.tsx on Google): the road's dialog carries the overall level as
// a tag, and once its stretches have data of their own, each is coloured by
// its level.
//
// The numbers come from details.trafficSummary, built by the services'
// road-traffic.js (buildTrafficSummary) from sampled travel times: average
// speed at weekday rush hour (Tue-Thu, 9am and 6pm, both directions). This
// file only turns them into levels and colours.

export type TrafficLevelKey = "heavy" | "moderate" | "light";

export const TRAFFIC_LEVELS: Record<
  TrafficLevelKey,
  { label: string; range: string; color: string; tagColor: string }
> = {
  heavy: {
    label: "Heavy Rush Hour Traffic",
    range: "Under 20 km/hr",
    color: "#d9363e",
    tagColor: "error",
  },
  moderate: {
    label: "Moderate Rush Hour Traffic",
    range: "20-35 km/hr",
    color: "#f0a020",
    tagColor: "warning",
  },
  light: {
    label: "Light Rush Hour Traffic",
    range: "Over 35 km/hr",
    color: "#2e9e5b",
    tagColor: "success",
  },
};

// Fewer rush-hour samples than this and a figure isn't shown - one sample a
// month per slot, so a handful is the least that says "typical"
const MIN_PEAK_SAMPLES = 4;

export const trafficLevelForKph = (kph: number): TrafficLevelKey =>
  kph < 20 ? "heavy" : kph <= 35 ? "moderate" : "light";

interface TrafficFigures {
  peakKph: number | null;
  peakDelayPct: number | null;
  peakSamples: number;
  offPeakKph: number | null;
  offPeakSamples: number;
}

export interface RoadTrafficSummary {
  version: number;
  road: TrafficFigures;
  /** Stretches between the capture's route waypoints, in road km from its first coordinate. */
  stretches: (TrafficFigures & { fromKm: number; toKm: number })[];
  updatedAt?: string;
}

const summaryOf = (driver: IDriverPlace): RoadTrafficSummary | undefined =>
  (driver as any)?.details?.trafficSummary;

const levelOf = (figures?: TrafficFigures) =>
  figures &&
  typeof figures.peakKph === "number" &&
  figures.peakSamples >= MIN_PEAK_SAMPLES
    ? trafficLevelForKph(figures.peakKph)
    : null;

/** The road's overall rush-hour level, or null without enough samples. */
export const roadTrafficLevel = (driver: IDriverPlace) =>
  levelOf(summaryOf(driver)?.road);

/** The road dialog's traffic tag, e.g. "Heavy Rush Hour Traffic - Under 20 km/hr". */
export const roadTrafficTag = (driver: IDriverPlace) => {
  const level = roadTrafficLevel(driver);
  if (!level) return null;
  const { label, range, tagColor } = TRAFFIC_LEVELS[level];
  return { label: `${label} - ${range}`, color: tagColor };
};

export interface TrafficLine {
  /** [lng, lat] pairs, like the road features' own coordinates. */
  coordinates: number[][];
  /** Null for a stretch without enough samples of its own yet. */
  level: TrafficLevelKey | null;
  color: string;
}

/**
 * The road drawn as coloured pieces, one per stretch: a stretch with enough
 * samples in its level's colour, one without them in the road's usual
 * colour. Null until at least one stretch has data of its own - the road is
 * drawn as usual then (only its dialog shows the overall level).
 *
 * Stretch kms are measured along the road's one line feature, the same line
 * the capture walks (a highway with several line features isn't sampled).
 */
export const roadTrafficLines = (
  driver: IDriverPlace,
): TrafficLine[] | null => {
  const summary = summaryOf(driver);
  if (!summary?.stretches?.some((stretch) => levelOf(stretch))) return null;

  const lineFeatures = ((driver as any).features || []).filter((f: any) =>
    ["LineString", "MultiLineString"].includes(f?.geometry?.type),
  );
  if (lineFeatures.length !== 1) return null;
  const geometry = lineFeatures[0].geometry;
  const coordinates: number[][] =
    geometry.type === "LineString"
      ? geometry.coordinates
      : geometry.coordinates.flat(1);
  if (!coordinates || coordinates.length < 2) return null;

  const line = (
    level: TrafficLevelKey | null,
    coords: number[][],
  ): TrafficLine => ({
    coordinates: coords,
    level,
    color: level ? TRAFFIC_LEVELS[level].color : COLORS.LANDING.BLUISH,
  });

  const road = turf.lineString(coordinates);
  const lines: TrafficLine[] = [];
  for (const stretch of summary.stretches) {
    try {
      const piece = turf.lineSliceAlong(road, stretch.fromKm, stretch.toKm, {
        units: "kilometers",
      });
      if (piece.geometry.coordinates.length < 2) continue;
      lines.push(line(levelOf(stretch), piece.geometry.coordinates));
    } catch {
      // a stretch past the line's end (the road's geometry changed since
      // it was sampled) - skip it
    }
  }
  return lines.length ? lines : null;
};
