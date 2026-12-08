"use client";

// Timeline tab - RERA phases, extensions and complaints in date order
import { useBrick360FontSize } from "../use-font-size";
import React, { useMemo, useState } from "react";
import { LockOutlined } from "@ant-design/icons";
import { Button, ConfigProvider, Flex, Timeline, Typography } from "antd";
import Link from "next/link";
import moment from "moment";
import { COLORS } from "@/theme/style-constants";
import { capitalize } from "@/libs/lvnzy-helper";
import styles from "./timeline-tab.module.css";
import {
  buildTimelineEvents,
  formatDuration,
  TimelineEvent,
  TimelineEventType,
} from "./timeline-events";

interface TimelineTabProps {
  lvnzyProject: any;
  /**
   * Public report only: with more than MAX_PUBLIC_MILESTONES milestones
   * (registrations, extensions, complaints), the timeline stops after that
   * many and a "See Full Timeline" button links here instead.
   */
  fullTimelineHref?: string;
}

const MAX_PUBLIC_MILESTONES = 3;

// a teaser event (past the public milestone limit) - visible, not readable
const Blurred = ({ children }: { children: React.ReactNode }) => (
  <div
    aria-hidden
    style={{ filter: "blur(4px)", pointerEvents: "none", userSelect: "none" }}
  >
    {children}
  </div>
);
const MILESTONE_TYPES: TimelineEventType[] = [
  "registered",
  "extension",
  "complaints",
];

// darker text shades, the identifier colors are too light for text
const TYPE_STYLE: Record<
  TimelineEventType,
  { dot: string; text: string; label: string }
> = {
  registered: {
    dot: COLORS.primaryColor,
    text: COLORS.primaryColor,
    label: "Registered",
  },
  extension: {
    dot: COLORS.orangeIdentifier,
    text: COLORS.orangeIdentifier,
    label: "Extension",
  },
  complaints: { dot: COLORS.redIdentifier, text: "#c94f4f", label: "Complaints" },
  completion: {
    dot: COLORS.greenIdentifier,
    text: COLORS.darkGreenIdentifier,
    label: "Completion",
  },
};

const COMPLAINT_PREVIEW_COUNT = 2;
// tab background, used to fill hollow dots
const TAB_BG = "#f9f8f5";

const fmt = (d?: moment.Moment) => (d ? d.format("MMM YYYY") : "N/A");

const getDateLabel = (event: TimelineEvent) => {
  if (!event.date) return "Date not available";
  const last = event.complaints?.[event.complaints.length - 1]?.date;
  if (last && last.format("MMM") !== event.date.format("MMM")) {
    return `${event.date.format("MMM")} – ${last.format("MMM YYYY")}`;
  }
  return event.date.format("MMM YYYY");
};

const Dot = ({ color, hollow }: { color: string; hollow?: boolean }) => (
  <div
    style={{
      width: 8,
      height: 8,
      borderRadius: "50%",
      border: `2px solid ${color}`,
      backgroundColor: hollow ? TAB_BG : color,
    }}
  />
);

const ComplaintList = ({ event }: { event: TimelineEvent }) => {
  const fs = useBrick360FontSize();
  const [expanded, setExpanded] = useState(false);
  const complaints = event.complaints || [];
  const visible = expanded
    ? complaints
    : complaints.slice(0, COMPLAINT_PREVIEW_COUNT);

  return (
    <Flex
      vertical
      gap={6}
      style={{
        marginTop: 6,
        padding: "8px 10px",
        borderLeft: `2px solid ${COLORS.redIdentifier}`,
        backgroundColor: TAB_BG,
        borderRadius: 4,
      }}
    >
      {visible.map((c, i) => (
        <Flex key={i} vertical gap={0}>
          <Typography.Text
            style={{ fontSize: fs.HEADING_4, color: COLORS.textColorDark }}
          >
            {c.subject}
          </Typography.Text>
          {c.date ? (
            <Typography.Text
              style={{ fontSize: fs.SUB_TEXT, color: COLORS.textColorLight }}
            >
              Filed {c.date.format("D MMM YYYY")}
            </Typography.Text>
          ) : null}
        </Flex>
      ))}
      {complaints.length > COMPLAINT_PREVIEW_COUNT ? (
        <Typography.Link
          onClick={() => setExpanded((v) => !v)}
          style={{ fontSize: fs.HEADING_4, width: "fit-content" }}
        >
          {expanded ? "Show less" : `Show all ${complaints.length}`}
        </Typography.Link>
      ) : null}
    </Flex>
  );
};

const EventBlock = ({
  event,
  showPhase,
}: {
  event: TimelineEvent;
  showPhase: boolean;
}) => {
  const fs = useBrick360FontSize();
  const style = TYPE_STYLE[event.type];
  const count = event.complaints?.length || 0;

  let title = "";
  let detail = "";
  switch (event.type) {
    case "registered":
      title = `${capitalize(event.phase.name)} registered`;
      detail = `RERA ${event.phase.reraNumber.toUpperCase()} · Target completion ${fmt(event.toDate)}`;
      break;
    case "extension":
      title = event.label ? `Extension taken · ${event.label}` : "Extension taken";
      // RERA data sometimes has the new date before the old one
      detail =
        event.fromDate && event.toDate && !event.toDate.isBefore(event.fromDate)
          ? `Completion moved ${fmt(event.fromDate)} → ${fmt(event.toDate)}${
              event.delayMonths
                ? ` (+${formatDuration(event.delayMonths)})`
                : ""
            }`
          : `Completion set to ${fmt(event.toDate)}`;
      break;
    case "complaints":
      title = `${count} complaint${count === 1 ? "" : "s"} registered`;
      break;
    case "completion":
      title = event.isFuture ? "Expected completion" : "Completion deadline";
      break;
  }

  const isRegistration = event.type === "registered";

  return (
    <Flex
      vertical
      gap={2}
      style={{
        backgroundColor: isRegistration ? COLORS.bgColorBlue : "#fff",
        borderLeft: isRegistration
          ? `3px solid ${COLORS.primaryColor}`
          : undefined,
        borderRadius: 8,
        padding: "10px 12px",
        marginTop: -4,
      }}
    >
      <Flex gap={8} align="center" wrap="wrap">
        <Typography.Text
          style={{
            fontSize: fs.SUB_TEXT,
            textTransform: "uppercase",
            color: COLORS.textColorLight,
            letterSpacing: 0.4,
          }}
        >
          {getDateLabel(event)}
        </Typography.Text>
        <Typography.Text
          style={{
            fontSize: fs.SUB_TEXT,
            textTransform: "uppercase",
            color: style.text,
            fontWeight: 600,
            letterSpacing: 0.4,
          }}
        >
          {isRegistration ? "Phase registered" : style.label}
        </Typography.Text>
        {isRegistration && showPhase && event.phase.isCurrent ? (
          <Typography.Text
            style={{
              fontSize: fs.SUB_TEXT,
              color: "#fff",
              backgroundColor: COLORS.primaryColor,
              padding: "0 6px",
              borderRadius: 4,
            }}
          >
            This project
          </Typography.Text>
        ) : null}
        {event.type === "completion" && event.delayMonths ? (
          <Typography.Text
            style={{
              color: COLORS.orangeIdentifier,
              border: `1px solid ${COLORS.orangeIdentifier}`,
              padding: "0 4px",
              fontSize: fs.SUB_TEXT,
              borderRadius: 4,
            }}
          >
            Delayed by {formatDuration(event.delayMonths)}
          </Typography.Text>
        ) : null}
      </Flex>
      <Typography.Text
        style={{
          fontSize: fs.HEADING_3,
          lineHeight: "120%",
          color: COLORS.textColorDark,
          fontWeight: 500,
        }}
      >
        {title}
      </Typography.Text>
      {showPhase && event.type !== "registered" ? (
        <Typography.Text
          style={{ fontSize: fs.HEADING_4, color: COLORS.textColorMedium }}
        >
          {capitalize(event.phase.name)}
          {event.phase.isCurrent ? " · This project" : ""}
        </Typography.Text>
      ) : null}
      {detail ? (
        <Typography.Text
          style={{ fontSize: fs.HEADING_4, color: COLORS.textColorMedium }}
        >
          {detail}
        </Typography.Text>
      ) : null}
      {event.type === "complaints" ? <ComplaintList event={event} /> : null}
    </Flex>
  );
};

const SummaryItem = ({
  color,
  count,
  label,
}: {
  color: string;
  count: number;
  label: string;
}) => {
  const fs = useBrick360FontSize();
  return (
    <Flex align="center" gap={6}>
      <Dot color={color} />
      <Typography.Text
        style={{ fontSize: fs.HEADING_3, fontWeight: 600, color: COLORS.textColorDark }}
      >
        {count}
      </Typography.Text>
      <Typography.Text
        style={{ fontSize: fs.HEADING_4, color: COLORS.textColorMedium }}
      >
        {label}
      </Typography.Text>
    </Flex>
  );
};

const PhaseChip = ({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) => {
  const fs = useBrick360FontSize();
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        flexShrink: 0,
        cursor: "pointer",
        padding: "4px 10px",
        borderRadius: 16,
        fontSize: fs.HEADING_4,
        fontFamily: "inherit",
        border: `1px solid ${active ? COLORS.primaryColor : COLORS.borderColorMedium}`,
        backgroundColor: active ? COLORS.bgColorBlue : "#fff",
        color: active ? COLORS.textColorDark : COLORS.textColorMedium,
        whiteSpace: "nowrap",
      }}
    >
      {label}
    </button>
  );
};

export const TimelineTab = ({
  lvnzyProject,
  fullTimelineHref,
}: TimelineTabProps) => {
  const fs = useBrick360FontSize();
  const { phases, events, counts } = useMemo(
    () => buildTimelineEvents(lvnzyProject),
    [lvnzyProject],
  );
  const [phaseKey, setPhaseKey] = useState<string>("all");

  const filtered = useMemo(
    () =>
      phaseKey === "all"
        ? events
        : events.filter((e) => e.phase.key === phaseKey),
    [events, phaseKey],
  );

  // the events shown: everything, or - with fullTimelineHref and more than
  // MAX_PUBLIC_MILESTONES milestones - up to and including the next
  // milestone after the allowed ones. Events from teaserFrom on (everything
  // after the last allowed milestone) are blurred, under the button.
  const { shown, teaserFrom } = useMemo(() => {
    const isMilestone = (e: TimelineEvent) => MILESTONE_TYPES.includes(e.type);
    if (
      !fullTimelineHref ||
      filtered.filter(isMilestone).length <= MAX_PUBLIC_MILESTONES
    ) {
      return { shown: filtered, teaserFrom: null };
    }
    const milestoneIndexes = filtered
      .map((e, i) => (isMilestone(e) ? i : -1))
      .filter((i) => i >= 0);
    return {
      shown: filtered.slice(0, milestoneIndexes[MAX_PUBLIC_MILESTONES] + 1),
      teaserFrom: milestoneIndexes[MAX_PUBLIC_MILESTONES - 1] + 1,
    };
  }, [filtered, fullTimelineHref]);

  const showPhase = phases.length > 1 && phaseKey === "all";

  const regYear = useMemo(() => {
    const map: Record<string, number> = {};
    events.forEach((e) => {
      if (e.type === "registered" && e.date) map[e.phase.key] = e.date.year();
    });
    return map;
  }, [events]);

  // current phase first, the rest by registration year
  const sortedPhases = useMemo(
    () =>
      [...phases].sort(
        (a, b) =>
          Number(b.isCurrent) - Number(a.isCurrent) ||
          (regYear[a.key] ?? Infinity) - (regYear[b.key] ?? Infinity),
      ),
    [phases, regYear],
  );

  const items = useMemo(() => {
    const result: any[] = [];
    let lastYear: string | null = null;

    shown.forEach((event, i) => {
      const isTeaser = teaserFrom !== null && i >= teaserFrom;
      const maybeBlur = (node: React.ReactNode) =>
        isTeaser ? <Blurred>{node}</Blurred> : node;

      const year = event.date ? String(event.date.year()) : "Undated";
      if (year !== lastYear) {
        lastYear = year;
        result.push({
          key: `year-${year}`,
          style: { paddingBottom: 14 },
          dot: maybeBlur(
            <div
              style={{
                width: 6,
                height: 6,
                borderRadius: "50%",
                backgroundColor: COLORS.borderColorDark,
              }}
            />,
          ),
          children: maybeBlur(
            <Typography.Text
              style={{
                fontSize: fs.HEADING_2,
                fontWeight: 300,
                color: COLORS.textColorDark,
                lineHeight: "100%",
              }}
            >
              {year}
            </Typography.Text>,
          ),
        });
      }

      const style = TYPE_STYLE[event.type];
      const block = maybeBlur(
        <EventBlock event={event} showPhase={showPhase} />,
      );
      result.push({
        key: event.id,
        style: { paddingBottom: 12 },
        dot: maybeBlur(<Dot color={style.dot} hollow={event.isFuture} />),
        // the last teaser event carries the button, over its blurred block
        children:
          isTeaser && i === shown.length - 1 && fullTimelineHref ? (
            <div style={{ position: "relative" }}>
              {block}
              <Flex
                align="center"
                justify="center"
                style={{ position: "absolute", inset: 0 }}
              >
                {/* same style as the locked sections' "View Full Report"
                    button */}
                <Link href={fullTimelineHref}>
                  <Button
                    type="default"
                    size="small"
                    icon={<LockOutlined />}
                    style={{ boxShadow: "0 4px 16px rgba(0, 0, 0, 0.2)" }}
                  >
                    See Full Timeline
                  </Button>
                </Link>
              </Flex>
            </div>
          ) : (
            block
          ),
      });
    });
    return result;
  }, [shown, teaserFrom, showPhase, fs, fullTimelineHref]);

  if (!events.length) return null;

  return (
    <Flex vertical style={{ padding: "32px 16px" }}>
      <Flex
        wrap="wrap"
        gap={20}
        style={{
          backgroundColor: "#fff",
          borderRadius: 8,
          padding: "10px 14px",
          marginBottom: 16,
          width: "fit-content",
        }}
      >
        <SummaryItem
          color={COLORS.primaryColor}
          count={counts.phases}
          label={counts.phases === 1 ? "RERA phase" : "RERA phases"}
        />
        {/* extensions and complaints only when there are some - phases
            always show */}
        {counts.extensions > 0 && (
          <SummaryItem
            color={COLORS.orangeIdentifier}
            count={counts.extensions}
            label={counts.extensions === 1 ? "Extension" : "Extensions"}
          />
        )}
        {counts.complaints > 0 && (
          <SummaryItem
            color={COLORS.redIdentifier}
            count={counts.complaints}
            label={counts.complaints === 1 ? "Complaint" : "Complaints"}
          />
        )}
      </Flex>

      {phases.length > 1 ? (
        <Flex
          gap={6}
          style={{
            overflowX: "auto",
            scrollbarWidth: "none",
            marginBottom: 20,
          }}
        >
          <PhaseChip
            label="All phases"
            active={phaseKey === "all"}
            onClick={() => setPhaseKey("all")}
          />
          {sortedPhases.map((p) => (
            <PhaseChip
              key={p.key}
              label={`${capitalize(p.name)}${regYear[p.key] ? ` · ${regYear[p.key]}` : ""}`}
              active={phaseKey === p.key}
              onClick={() => setPhaseKey(p.key)}
            />
          ))}
        </Flex>
      ) : null}

      {/* antd paints a white box (dotBg) behind custom dots, which shows on
          the beige tab background */}
      <ConfigProvider
        theme={{ components: { Timeline: { dotBg: "transparent" } } }}
      >
        <Timeline className={styles.timeline} items={items} />
      </ConfigProvider>
    </Flex>
  );
};
