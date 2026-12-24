"use client";

import { useBrick360FontSize } from "../use-font-size";
import { Flex, Modal, Typography } from "antd";
import { useState } from "react";
import DynamicReactIcon from "@/components/common/dynamic-react-icon";
import { parseProConHtml } from "@/libs/html-utils";
import { COLORS, FONT_SIZE } from "@/theme/style-constants";
import { LvnzyProject } from "@/types/LvnzyProject";

interface Brick360HighlightsProps {
  lvnzyProject?: LvnzyProject;
}

interface HighlightPoint {
  title: string;
  content: string;
  isPro: boolean;
}

const CARD_WIDTH = 250;

// The "360 HIGHLIGHTS" pros/cons - above the tab bar in brick360-inline.tsx
// (copied from components/brick-360/brick360-pillar.tsx). A horizontal strip
// of short cards (title + two lines of content); a click opens the full
// highlight in a dialog.
export function Brick360Highlights({ lvnzyProject }: Brick360HighlightsProps) {
  const fs = useBrick360FontSize();
  const [openPoint, setOpenPoint] = useState<HighlightPoint | null>(null);

  const summary = lvnzyProject?.score?.summary;
  if (!summary || !(summary.pros || summary.cons)) {
    return null;
  }

  const points: HighlightPoint[] = [
    ...(summary.pros || []).map((p: string) => ({
      ...parseProConHtml(p),
      isPro: true,
    })),
    ...(summary.cons || []).map((p: string) => ({
      ...parseProConHtml(p),
      isPro: false,
    })),
  ];

  const renderTitle = (point: HighlightPoint) => (
    <Flex align="flex-start" gap={4}>
      <span style={{ flexShrink: 0, display: "inline-flex" }}>
        <DynamicReactIcon
          size={point.isPro ? 16 : 20}
          iconName={point.isPro ? "FaRegLaugh" : "PiSmileySadBold"}
          iconSet={point.isPro ? "fa" : "pi"}
          color={point.isPro ? COLORS.primaryColor : COLORS.redIdentifier}
        />
      </span>
      <Typography.Text
        style={{
          fontWeight: 500,
          fontSize: fs.HEADING_3,
          lineHeight: "120%",
          marginTop: 2,
        }}
      >
        {point.title}
      </Typography.Text>
    </Flex>
  );

  const renderContent = (point: HighlightPoint, clamp: boolean) =>
    point.content ? (
      <div
        dangerouslySetInnerHTML={{ __html: point.content }}
        className={`reasoning ${point.isPro ? "" : "con"}`}
        style={{
          fontSize: fs.HEADING_4,
          margin: 0,
          marginTop: 8,
          color: COLORS.textColorMedium,
          whiteSpace: "normal",
          ...(clamp
            ? {
                // two lines, then an ellipsis
                display: "-webkit-box",
                WebkitBoxOrient: "vertical",
                WebkitLineClamp: 2,
                overflow: "hidden",
              }
            : {}),
        }}
      />
    ) : null;

  return (
    <Flex vertical style={{ marginBottom: 0, marginTop: 16 }}>
      <Flex
        gap={12}
        style={{
          width: "100%",
          overflowX: "auto",
          scrollbarWidth: "none",
          paddingBottom: 4,
        }}
      >
        {points.map((point, i) => (
          <Flex
            key={`${point.isPro ? "pro" : "con"}-${i}`}
            vertical
            role="button"
            tabIndex={0}
            onClick={() => setOpenPoint(point)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setOpenPoint(point);
              }
            }}
            style={{
              width: CARD_WIDTH,
              flexShrink: 0,
              padding: "8px 8px",
              backgroundColor: "white",
              borderRadius: 8,
              cursor: "pointer",
            }}
          >
            {renderTitle(point)}
            {renderContent(point, true)}
          </Flex>
        ))}
      </Flex>

      <Modal
        open={!!openPoint}
        onCancel={() => setOpenPoint(null)}
        footer={null}
        centered
        destroyOnHidden
        title={openPoint ? renderTitle(openPoint) : null}
      >
        {openPoint ? renderContent(openPoint, false) : null}
      </Modal>
    </Flex>
  );
}
