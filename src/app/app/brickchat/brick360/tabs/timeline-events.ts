import moment, { Moment } from "moment";

// Builds the Timeline tab events from RERA phase data

// RERA dates are DD-MM-YYYY, a few come with slashes
const RERA_DATE_FORMATS = ["DD-MM-YYYY", "DD/MM/YYYY"];

export type TimelineEventType =
  | "registered"
  | "extension"
  | "complaints"
  | "completion";

export interface TimelinePhase {
  key: string;
  name: string;
  reraNumber: string;
  isCurrent: boolean;
}

export interface TimelineComplaint {
  date?: Moment;
  subject: string;
}

export interface TimelineEvent {
  id: string;
  type: TimelineEventType;
  date?: Moment;
  phase: TimelinePhase;
  isFuture: boolean;
  fromDate?: Moment;
  toDate?: Moment;
  label?: string;
  complaints?: TimelineComplaint[];
  delayMonths?: number;
}

export interface TimelineData {
  phases: TimelinePhase[];
  events: TimelineEvent[];
  counts: { phases: number; extensions: number; complaints: number };
}

const TYPE_ORDER: Record<TimelineEventType, number> = {
  registered: 0,
  extension: 1,
  complaints: 2,
  completion: 3,
};

const parseDate = (value: any): Moment | undefined => {
  if (typeof value !== "string") return undefined;
  const m = moment(value.trim(), RERA_DATE_FORMATS, true);
  return m.isValid() ? m : undefined;
};

const normalizeRera = (s: any) =>
  typeof s === "string" ? s.trim().toLowerCase() : "";

// skip labels that are just ACK numbers or a generic "Extension"
const isReadableLabel = (name: any) =>
  typeof name === "string" &&
  !!name.trim() &&
  !/\d{4,}|\/|^ack|^extension$|^(extension|application)\s*(no|number)\b/i.test(
    name.trim(),
  );

const getComplaints = (rera: any): TimelineComplaint[] =>
  (Array.isArray(rera?.complaints) ? rera.complaints : [])
    .map((c: any) => ({
      date: parseDate(c?.complaintDate),
      subject: typeof c?.complaintSubject === "string" ? c.complaintSubject.trim() : "",
    }))
    // drops the "No Complaints Found." placeholder row
    .filter((c: TimelineComplaint) => !!c.subject);

const sortByStart = (entries: any[]) =>
  [...entries]
    .filter((e) => parseDate(e?.startDate) || parseDate(e?.completionDate))
    .sort((a, b) => {
      const da = parseDate(a.startDate) || parseDate(a.completionDate)!;
      const db = parseDate(b.startDate) || parseDate(b.completionDate)!;
      return da.diff(db);
    });

export const monthsBetween = (from?: Moment, to?: Moment) =>
  from && to ? Math.max(0, to.diff(from, "months")) : 0;

export const formatDuration = (months: number) => {
  const yrs = Math.floor(months / 12);
  const rem = months % 12;
  if (!yrs) return `${rem} month${rem === 1 ? "" : "s"}`;
  return `${yrs} yr${yrs === 1 ? "" : "s"}${rem ? `, ${rem} month${rem === 1 ? "" : "s"}` : ""}`;
};

// current phase + other phases, deduped by RERA number
const collectPhases = (lvnzyProject: any) => {
  const own = lvnzyProject?.originalProjectId?.info?.reraProjectId;
  const others: any[] = lvnzyProject?.developer?.reraOtherPhases || [];
  const developerProjects: any[] = (
    lvnzyProject?.originalProjectId?.info?.developerId?.developerProjects || []
  )
    .map((dp: any) => dp?.reraProjectId)
    .filter((rp: any) => rp && typeof rp === "object");

  const seen = new Set<string>();
  const result: { rera: any; phase: TimelinePhase }[] = [];

  const add = (rera: any, isCurrent: boolean) => {
    const details = rera?.projectDetails;
    if (!details) return;
    const reraNumber = details.projectRegistrationNumber || "";
    const key = normalizeRera(reraNumber) || `phase-${result.length}`;
    if (seen.has(key)) return;
    seen.add(key);

    let source = rera;
    if (isCurrent && !Array.isArray(rera.complaints)) {
      const match = developerProjects.find(
        (rp) =>
          normalizeRera(rp.projectDetails?.projectRegistrationNumber) === key,
      );
      if (match) source = { ...rera, complaints: match.complaints };
    }

    result.push({
      rera: source,
      phase: {
        key,
        name: details.projectName || "Unnamed phase",
        reraNumber,
        isCurrent,
      },
    });
  };

  if (own && typeof own === "object") add(own, true);
  others.forEach((p) => add(p, false));
  return result;
};

export const buildTimelineEvents = (lvnzyProject: any): TimelineData => {
  const now = moment();
  const events: TimelineEvent[] = [];
  let extensionCount = 0;
  let complaintCount = 0;

  const phases = collectPhases(lvnzyProject);

  phases.forEach(({ rera, phase }) => {
    const entries = sortByStart(
      rera.projectDetails?.listOfRegistrationsExtensions || [],
    );

    if (entries.length) {
      const first = entries[0];
      const regDate = parseDate(first.startDate);
      if (regDate) {
        events.push({
          id: `${phase.key}-registered`,
          type: "registered",
          date: regDate,
          phase,
          isFuture: regDate.isAfter(now),
          toDate: parseDate(first.completionDate),
        });
      }

      entries.slice(1).forEach((entry, i) => {
        const date =
          parseDate(entry.startDate) || parseDate(entries[i].completionDate);
        if (!date) return;
        const fromDate = parseDate(entries[i].completionDate);
        const toDate = parseDate(entry.completionDate);
        extensionCount += 1;
        events.push({
          id: `${phase.key}-extension-${i}`,
          type: "extension",
          date,
          phase,
          isFuture: date.isAfter(now),
          fromDate,
          toDate,
          label: isReadableLabel(entry.name) ? entry.name.trim() : undefined,
          delayMonths: monthsBetween(fromDate, toDate),
        });
      });

      const finalDate = parseDate(entries[entries.length - 1].completionDate);
      if (finalDate) {
        events.push({
          id: `${phase.key}-completion`,
          type: "completion",
          date: finalDate,
          phase,
          isFuture: finalDate.isAfter(now),
          delayMonths:
            entries.length > 1
              ? monthsBetween(parseDate(first.completionDate), finalDate)
              : 0,
        });
      }
    }

    // one complaint group per phase per year
    const complaints = getComplaints(rera);
    complaintCount += complaints.length;
    const byYear = new Map<string, TimelineComplaint[]>();
    complaints.forEach((c) => {
      const key = c.date ? String(c.date.year()) : "undated";
      byYear.set(key, [...(byYear.get(key) || []), c]);
    });
    byYear.forEach((list, year) => {
      const sorted = [...list].sort((a, b) =>
        a.date && b.date ? a.date.diff(b.date) : 0,
      );
      const date = year === "undated" ? undefined : sorted[0].date;
      events.push({
        id: `${phase.key}-complaints-${year}`,
        type: "complaints",
        date,
        phase,
        isFuture: false,
        complaints: sorted,
      });
    });
  });

  events.sort((a, b) => {
    if (!a.date && !b.date) return 0;
    if (!a.date) return 1;
    if (!b.date) return -1;
    return a.date.diff(b.date) || TYPE_ORDER[a.type] - TYPE_ORDER[b.type];
  });

  return {
    phases: phases.map((p) => p.phase),
    events,
    counts: {
      phases: phases.length,
      extensions: extensionCount,
      complaints: complaintCount,
    },
  };
};
