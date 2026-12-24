"use client";

import { Flex } from "antd";
import { COLORS, FONT_SIZE } from "@/theme/style-constants";
import {
  FlippingIcon,
  FlippingIcons,
} from "@/components/common/flipping-icons";

interface StaticQueriesProps {
  /** Disables clicking while a search is already in flight - matches the sample-prompts tags' own chatLoading guard in brickchat-client.tsx. */
  disabled?: boolean;
  /** stack the two cards instead of placing them side by side */
  isMobile?: boolean;
  onSelect: (query: string) => void;
}

// Icons follow the same style as SAMPLE_QUERIES / FlippingIcons on the
// landing page (custom-pages/landing/brick-chat-v2.tsx); they flip, two at a
// time, next to each card's title.
const QUERY_CARDS: {
  title: string;
  icons: FlippingIcon[];
  prompts: string[];
}[] = [
  {
    title: "Find Me A Home",
    icons: [
      { iconName: "MdHome", iconSet: "md" },
      { iconName: "PiTree", iconSet: "pi" },
      { iconName: "MdLandscape", iconSet: "md" },
      { iconName: "MdLocationOn", iconSet: "md" },
      { iconName: "PiCurrencyInr", iconSet: "pi" },
    ],
    prompts: [
      "3BHK near a forest in Electronic City under 2.5 crore",
      "4BHK under 3 crore with lake facing views in East Bangalore",
    ],
  },
  {
    title: "Assess or Evaluate",
    icons: [
      { iconName: "PiKey", iconSet: "pi" },
      { iconName: "PiCurrencyInr", iconSet: "pi" },
      { iconName: "PiBuildings", iconSet: "pi" },
      { iconName: "PiChartLineUp", iconSet: "pi" },
      { iconName: "MdVerified", iconSet: "md" },
    ],
    prompts: ["Evaluate rental yield for Prestige Southern Star ? ",  "Where in Bangalore I can find best rental yield?",],
  },
];

// Two cards - "Find Me A Home" and "Assess a Project" - each listing its
// pre-written queries; clicking one just fills the search box and submits it
// (see onSelect in brickchat-client.tsx). Rendered right after the welcome
// message (see BrickchatLanding).
export default function StaticQueries({
  disabled,
  isMobile,
  onSelect,
}: StaticQueriesProps) {
  return (
    <div
      style={{
        width: "100%",
        display: "grid",
        gridTemplateColumns: isMobile ? "1fr" : "repeat(2, minmax(0, 1fr))",
        alignItems: "start",
        gap: 12,
      }}
    >
      {QUERY_CARDS.map((card) => (
        <Flex
          key={card.title}
          vertical
          gap={8}
          style={{
            padding: 12,
            borderRadius: 16,
            backgroundColor: "white",
            boxShadow: "0 2px 8px rgba(0, 0, 0, 0.06)",
          }}
        >
          <Flex align="center" gap={8}>
            
            <span
              style={{
                fontSize: FONT_SIZE.HEADING_2,
                fontWeight: 300,
                color: COLORS.textColorMedium,
                textAlign: "left",
              }}
            >
              {card.title}
            </span>
            <Flex style={{marginLeft: "auto"}}>
            <FlippingIcons
              icons={card.icons}
              count={2}
              size={18}
              color={COLORS.LANDING.PINK}
              circled={false}
            /></Flex>
          </Flex>
          {card.prompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(prompt)}
              style={{
                padding: "8px 10px",
                borderRadius: 12,
                border: "none",
                backgroundColor: COLORS.LANDING.PINK,
                color: "white",
                fontSize: FONT_SIZE.PARA,
                lineHeight: "130%",
                textAlign: "left",
                cursor: disabled ? "not-allowed" : "pointer",
              }}
            >
              {prompt}
            </button>
          ))}
        </Flex>
      ))}
    </div>
  );
}
