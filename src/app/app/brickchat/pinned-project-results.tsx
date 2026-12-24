"use client";

import {
  CaretRightOutlined,
  HeartFilled,
  LoadingOutlined,
} from "@ant-design/icons";
import { Badge, Collapse, Flex, Typography } from "antd";
import { useEffect, useMemo, useState } from "react";
import { Loader } from "@/components/common/loader";
import { COLORS, FONT_SIZE } from "@/theme/style-constants";
import BrickChatResults from "./brick-chat-results";
import { ProjectResult } from "./brickchat-client";
import styles from "./pinned-project-results.module.css";

const PINNED_KEY = "pinned-projects";

interface PinnedProjectResultsProps {
  results: ProjectResult[];
  isLoading?: boolean;
  onLocateProject?: (projectId: string) => void;
  onSelectProject?: (project: ProjectResult) => void;
  selectedProjectId?: string;
  // collapse whenever a project gets selected (e.g. on mobile, where the
  // open strip would push the selected project's details out of view)
  collapseOnSelect?: boolean;
  // collapses the strip each time this changes to a new non-zero value
  // (brickchat-client bumps it on every "New chat")
  collapseSignal?: number;
}

// Always-visible strip of the seeded/default project set (e.g. a user's
// saved projects on the account page) - stays stuck to the top of the
// scrollable conversation panel (its parent must be the scroll container)
// so the projects being discussed stay referenceable throughout the whole
// chat, not just before the first message.
export default function PinnedProjectResults({
  results,
  isLoading,
  onLocateProject,
  onSelectProject,
  selectedProjectId,
  collapseOnSelect,
  collapseSignal,
}: PinnedProjectResultsProps) {
  // Closed whenever the page is opened - opened only by the user; selecting
  // a project (collapseOnSelect) or "New chat" (collapseSignal) closes it
  // again
  const [expanded, setExpanded] = useState(false);

  // savedLvnzyProjects keeps the newest pin first (see
  // addProjectToDefaultCollection) - shown in reverse, oldest first
  const displayResults = useMemo(() => [...results].reverse(), [results]);

  // bumped by the parent on every "New chat" - 0 on page load, so the
  // initial open state is left alone
  useEffect(() => {
    if (collapseSignal) setExpanded(false);
  }, [collapseSignal]);

  // keyed on the selected id (not a boolean) so picking a different project
  // collapses it again even if the user re-opened it in between
  useEffect(() => {
    if (collapseOnSelect && selectedProjectId) setExpanded(false);
  }, [collapseOnSelect, selectedProjectId]);

  // if (results?.length) {
  //   return (
  //     <div
  //       style={{
  //         width: 175,
  //         height: 150,
  //         flexShrink: 0,
  //         backgroundImage:
  //           "url(/images/landing/brick-chat/project-placeholder.png)",
  //         backgroundSize: "60%",
  //         backgroundRepeat: "no-repeat",
  //         backgroundPosition: "center",
  //         border: `1px solid ${COLORS.borderColor}`
  //       }}
  //     />
  //   );
  // }

  return (
    <Flex
      vertical
      gap={12}
      style={{
        zIndex: 2,
        backgroundColor: "white",
        paddingBottom: 12,
        marginTop:4
      }}
    >
      <Collapse
        ghost
        className={styles.collapse}
        activeKey={expanded ? [PINNED_KEY] : []}
        onChange={(keys) =>
          setExpanded(
            (Array.isArray(keys) ? keys : [keys]).includes(PINNED_KEY),
          )
        }
        expandIcon={({ isActive }) => (
          <Flex
            align="center"
            justify="center"
            style={{
              width: 20,
              height: 20,
              flexShrink: 0,
              borderRadius: "50%",
              backgroundColor: COLORS.textColorMedium,
            }}
          >
            <CaretRightOutlined
              style={{ color: "white", fontSize: FONT_SIZE.PARA }}
              rotate={isActive ? 90 : 0}
            />
          </Flex>
        )}
        items={[
          {
            key: PINNED_KEY,
            collapsible: isLoading ? "disabled" : undefined,
            label: (
              <Flex gap={6} align="center">
                <Typography.Text
                  style={{
                    fontSize: FONT_SIZE.HEADING_4,
                    color: COLORS.textColorLight,
                  }}
                >
                  Your saved projects
                </Typography.Text>
                {isLoading ? (
                  <Loader
                  height={12}
                    indicator={
                      <LoadingOutlined
                        spin
                        style={{ fontSize: 12, color: COLORS.primaryColor }}
                      />
                    }
                  />
                ) : (
                  <Badge
                    count={results.length}
                    showZero
                    size="small"
                    color={COLORS.textColorMedium}
                    offset={[2, 0]}
                    // smaller than the small badge's default 12px, with the
                    // circle shrunk to match
                    styles={{
                      indicator: {
                        fontSize: 7.2,
                        color: "white",
                        height: 12,
                        minWidth: 12,
                        lineHeight: "12px",
                        padding: "0 2px",
                      },
                    }}
                  >
                    <HeartFilled
                      style={{ fontSize: 18, color: COLORS.LANDING.PINK }}
                    />
                  </Badge>
                )}
              </Flex>
            ),
            children: !results.length ? (
              <div
                style={{
                  width: 130,
                  height: 125,
                  flexShrink: 0,
                  backgroundImage:
                    "url(/images/landing/brick-chat/project-placeholder.png)",
                  backgroundSize: "75%",
                  backgroundRepeat: "no-repeat",
                  backgroundPosition: "center",
                  border: `1px dashed ${COLORS.borderColor}`,
                  borderRadius: 8,
                  marginLeft: 32,
                  marginTop: 16,
                }}
              />
            ) : (
              <BrickChatResults
                results={displayResults}
                onLocateProject={onLocateProject}
                onSelectProject={onSelectProject}
                selectedProjectId={selectedProjectId}
                minimal
              />
            ),
          },
        ]}
      />
    </Flex>
  );
}
