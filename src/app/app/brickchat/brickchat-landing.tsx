"use client";

import { Button, Flex, Typography } from "antd";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { COLORS, FONT_SIZE } from "@/theme/style-constants";
import styles from "./brickchat-landing.module.css";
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
  /** a query button was clicked - fill the search box and submit */
  onAsk: (query: string) => void;
  /** shows a "New Chat" button under the welcome when set */
  onNewChat?: () => void;
}

// The chat panel's landing content: the advisor's collection description
// with quick questions about the pinned projects, else the generic
// "Hello" welcome above StaticQueries' cards. Whether to show it at all is up
// to the caller (see showLanding in brickchat-client.tsx).
export default function BrickchatLanding({
  collectionIntro,
  disabled,
  hideQueries,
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
    <div className={styles.welcome}>
      <h1 className={styles.heading}>
        <span className={styles.tagline}>
          Ask anything home. Brickfi is here to help you!
        </span>
      </h1>

      {!hideQueries && (
        <StaticQueries disabled={disabled} onSelect={onAsk} />
      )}

      {onNewChat && (
        <Button onClick={onNewChat} style={{ marginTop: 24 }}>
          New Chat
        </Button>
      )}
    </div>
  );
}
