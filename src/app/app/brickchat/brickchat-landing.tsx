"use client";

import { Button, Flex, Typography } from "antd";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { COLORS, FONT_SIZE } from "@/theme/style-constants";
import StaticQueries from "./static-queries";

// Shown under the advisor's collection description - questions about the
// curated (pinned) projects, which are sent with every turn
const COLLECTION_QUERIES = [
  "Compare all these in terms of square foot price?",
  "Which of these are most premium?",
  "Which are closer to metro?",
];

interface BrickchatLandingProps {
  /** the advisor's collection description (markdown) - shown in place of
   *  the generic welcome when set */
  collectionIntro?: string;
  /** a query is being answered - query buttons are disabled */
  disabled?: boolean;
  /** hide the welcome's StaticQueries (e.g. ?asksignin=true waiting on a
   *  sign-in, when every query is blocked) */
  hideQueries?: boolean;
  isMobile?: boolean;
  /** a query button was clicked - fill the search box and submit */
  onAsk: (query: string) => void;
  /** shows a "New Chat" button under the welcome when set */
  onNewChat?: () => void;
}

// The chat panel's landing content: the advisor's collection description
// with quick questions about the pinned projects, else the generic
// "Welcome to Brickfi" with StaticQueries. Whether to show it at all is up to
// the caller (see showLanding in brickchat-client.tsx).
export default function BrickchatLanding({
  collectionIntro,
  disabled,
  hideQueries,
  isMobile,
  onAsk,
  onNewChat,
}: BrickchatLandingProps) {
  if (collectionIntro) {
    return (
      <Flex vertical style={{ marginTop: 0 }}>
        <Typography.Text
          style={{
            fontSize: FONT_SIZE.PARA,
            color: COLORS.textColorMedium,
          }}
        >
          💭 A word from your Brickfi Advisor
        </Typography.Text>
        <div
          style={{
            backgroundColor: COLORS.bgColor,
            borderRadius: 12,
            padding: "4px 8px",
            marginTop: 8,
            border: `1px solid ${COLORS.borderColorMedium}`,
          }}
        >
          <Markdown className="bkchat-summary" remarkPlugins={[remarkGfm]}>
            {collectionIntro}
          </Markdown>
        </div>
        {/* quick questions about the curated (pinned) projects - each fills
            the search box and submits, like StaticQueries */}
        <Typography.Text
          style={{
            fontSize: FONT_SIZE.PARA,
            color: COLORS.textColorLight,
            marginTop: 24,
          }}
        >
          You can ask next
        </Typography.Text>
        <Flex wrap gap={8} style={{ marginTop: 16 }}>
          {COLLECTION_QUERIES.map((query) => (
            <Button
              key={query}
              shape="round"
              disabled={disabled}
              onClick={() => onAsk(query)}
              style={{
                backgroundColor: COLORS.textColorDark,
                borderColor: COLORS.textColorDark,
                color: "white",
                fontSize: FONT_SIZE.PARA,
                // height auto: antd's fixed 32px button height would
                // otherwise keep it from shrinking
                padding: "2px 8px",
                height: "auto",
              }}
            >
              {query}
            </Button>
          ))}
        </Flex>
      </Flex>
    );
  }

  return (
    <Flex vertical style={{ marginTop: 32 }}>
      <Flex vertical align="center">
        <Typography.Text
          style={{
            marginBottom: 0,
            fontSize: FONT_SIZE.HEADING_1,
            fontWeight: 200,
            textAlign: "left",
          }}
        >
          Welcome to Brickfi
        </Typography.Text>
        <Typography.Text
          style={{
            marginBottom: 24,
            fontSize: FONT_SIZE.HEADING_4,
            color: COLORS.textColorLight,
            textAlign: "center",
            lineHeight: "100%",
            maxWidth: isMobile ? "95%" : "70%",
          }}
        >
          What would you like to ask me today ?
        </Typography.Text>
      </Flex>

      {!hideQueries && <StaticQueries disabled={disabled} onSelect={onAsk} />}

      {onNewChat && (
        <Flex vertical gap={12}>
          <Flex align="center" justify="space-between">
            <Button onClick={onNewChat}>New Chat</Button>
          </Flex>
        </Flex>
      )}
    </Flex>
  );
}
