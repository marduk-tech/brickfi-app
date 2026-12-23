"use client";

import { ProjectResult } from "@/app/app/brickchat/brickchat-client";
import { useUser } from "@/hooks/use-user";
import { useUpdateUserMutation } from "@/hooks/user-hooks";
import { safeStorage } from "@/libs/browser-utils";
import {
  BRICK360_CATEGORY,
  Brick360CategoryInfo,
  LocalStorageKeys,
} from "@/libs/constants";
import {
  computeProjectStatusFromTimelines,
  PROJECT_STATUS_CONFIG,
} from "@/libs/project-status";
import {
  capitalize,
  captureAnalyticsEvent,
  getSaveCollectionIndex,
  removeDuplicatesAndPrepend,
  rupeeAmountFormat,
} from "@/libs/lvnzy-helper";
import { COLORS, FONT_SIZE } from "@/theme/style-constants";
import {
  Button,
  Card,
  Flex,
  message,
  Modal,
  Skeleton,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import DynamicReactIcon, {
  IconSetKey,
} from "../../../components/common/dynamic-react-icon";
import ProjectImageCarousel from "./project-image-carousel";
import IvyListingGalleryModal from "./ivy-listing-gallery-modal";
import GradientBar from "@/components/common/grading-bar";
import styles from "./brick-chat-results.module.css";
import { useDevice } from "@/hooks/use-device";

// pillar order for the minimal card's 2x2 ratings grid (row by row)
const SCORE_PILLARS = [
  BRICK360_CATEGORY.areaConnectivity,
  BRICK360_CATEGORY.property,
  BRICK360_CATEGORY.financials,
  BRICK360_CATEGORY.developer,
] as const;

// ratings are stored 0-100; shown out of 5 (same scale as GradientBar's
// badge) to one decimal - "-" for an unrated pillar
const formatPillarRating = (rating?: number | null) =>
  rating ? (Math.round(rating / 2) / 10).toFixed(1) : "-";

// 2x2 grid of the project's per-pillar ratings (pillar name, score out of 5)
// - nothing for an unscored project
const ScoreRatingsGrid = ({
  scoreRatings,
  fontScale = 1,
  style,
}: {
  scoreRatings?: ProjectResult["scoreRatings"];
  fontScale?: number;
  style?: React.CSSProperties;
}) =>
  scoreRatings ? (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        columnGap: 6,
        rowGap: 2,
        border: `0px solid ${COLORS.borderColor}`,
        backgroundColor: COLORS.bgColor,
        padding: "2px",
        borderRadius: 3,
        margin: "0 2px",
        ...style,
      }}
    >
      {SCORE_PILLARS.map((pillar) => (
        <Flex key={pillar} align="center" justify="space-between" gap={4}>
          <Typography.Text
            style={{
              fontSize: FONT_SIZE.NOTE * fontScale,
              color: COLORS.textColorMedium,
            }}
            ellipsis
          >
            {Brick360CategoryInfo[pillar].title}
          </Typography.Text>
          <Flex align="center" gap={3} style={{ flexShrink: 0 }}>
            <Typography.Text
              style={{
                fontSize: FONT_SIZE.SUB_TEXT * fontScale,
                fontWeight: 500,
                color: scoreRatings[pillar]
                  ? COLORS.textColorDark
                  : COLORS.textColorLight,
              }}
            >
              {formatPillarRating(scoreRatings[pillar])}
            </Typography.Text>
            {/* same smiley as each pillar's section title in brick360-inline */}
            {scoreRatings[pillar] ? (
              <GradientBar
                value={scoreRatings[pillar] as number}
                showSmileyOnly
                smileySize={Math.round(12 * fontScale)}
              />
            ) : null}
          </Flex>
        </Flex>
      ))}
    </div>
  ) : null;

interface BrickChatResultsProps {
  results: ProjectResult[];
  onLocateProject?: (projectId: string) => void;
  /** Whether this results list is the one currently plotted on the map — controls locate-pin visibility. */
  /**
   * When provided, the "project-details" button sets this project as the
   * brickchat-client's inline selection instead of navigating to the
   * standalone brick360 page in a new tab.
   */
  onSelectProject?: (project: ProjectResult) => void;
  /** Narrative/shortlist answers have no oneLiner (the LLM wasn't asked to write one for these) - hide the block instead of rendering it empty. */
  skipOneLiner?: boolean;
  /** Narrative/shortlist answers have no rankScore (no rerank happened) - keep the order the server returned (order of first mention) instead of sorting. */
  skipSort?: boolean;
  /**
   * Compact single-line-per-project view instead of the full image card -
   * just project name, corridor, and the 360 Details button (see
   * PinnedProjectResults, where the saved/pinned strip doesn't need the
   * full card treatment every other results list gets).
   */
  minimal?: boolean;
  /** projectId of the project currently open in the inline 360 view - its card gets a highlighted border. */
  selectedProjectId?: string;
}

// Pull the ids of projects already in the user's save collection (their
// first one - see getSaveCollectionIndex)
const getDefaultCollectionIds = (user: any): string[] => {
  const defaultCollection = (user?.savedLvnzyProjects || [])[0];
  return (defaultCollection?.projects || []).map((p: any) =>
    (p?._id || p)?.toString(),
  );
};

const formatPriceInCrores = (price: number): string => {
  const crores = price / 10000000;
  return `₹${crores.toFixed(2)} Crs`;
};

// One-liners from discovery results start with how well the project matches
// the query - "strong-match; ..." / "moderate-match; ..." / "weak-match; ..."
// - which is shown as its own tag next to the corridor rather than inline.
type MatchLevel = "strong-match" | "moderate-match" | "weak-match";

const MATCH_LEVEL_CONFIG: Record<MatchLevel, { label: string; color: string }> =
  {
    "strong-match": { label: "Strong Match", color: "green" },
    "moderate-match": { label: "Moderate Match", color: "gold" },
    "weak-match": { label: "Weak Match", color: "red" },
  };

const ONE_LINER_MATCH_PREFIX =
  /^\s*(strong-match|moderate-match|weak-match)\s*;\s*/i;

// Splits the leading match level off a one-liner; `text` is the rest (or the
// whole one-liner, unchanged, when it has no such prefix).
const parseOneLiner = (
  oneLiner?: string,
): { match?: MatchLevel; text: string } => {
  const raw = oneLiner || "";
  const m = raw.match(ONE_LINER_MATCH_PREFIX);
  if (!m) return { text: raw };
  const rest = raw.slice(m[0].length);
  return {
    match: m[1].toLowerCase() as MatchLevel,
    // capitalise just the first letter - the rest of the sentence as written
    text: rest.charAt(0).toUpperCase() + rest.slice(1),
  };
};

// Display order: rankScore (highest first) unless skipSort, then every
// weak match moved to the end. Strong and moderate matches aren't reordered
// among themselves, and weak ones keep their relative order too.
const orderResults = (
  results: ProjectResult[],
  skipSort?: boolean,
): ProjectResult[] => {
  const ranked = skipSort
    ? results
    : [...results].sort((a, b) => (b.rankScore ?? 0) - (a.rankScore ?? 0));
  const isWeak = (p: ProjectResult) =>
    parseOneLiner(p.oneLiner).match === "weak-match";
  return [...ranked.filter((p) => !isWeak(p)), ...ranked.filter(isWeak)];
};

const getMatchConfig = (project: ProjectResult) => {
  const match = parseOneLiner(project.oneLiner).match;
  return match ? MATCH_LEVEL_CONFIG[match] : undefined;
};

// small rounded tag on a project card - its micro-pocket/corridor and match
// level; `color` is an antd Tag color (preset or hex), default grey if unset
const MetaTag = ({
  label,
  color,
  bgColor,
  icon,
  style,
  onClick,
}: {
  label?: string;
  color?: string;
  bgColor?: string;
  // drawn in the tag's own text color
  icon?: { iconSet: IconSetKey; iconName: string };
  style?: React.CSSProperties;
  onClick?: (e: React.MouseEvent) => void;
}) =>
  label ? (
    <Tag
      color={color}
      onClick={onClick}
      style={{
        cursor: onClick ? "pointer" : undefined,
        borderRadius: 8,
        fontSize: FONT_SIZE.NOTE,
        // antd's Tag line-height (20px) is what sets its height, not padding
        lineHeight: "20px",
        padding: "0 6px",
        display: "inline-flex",
        alignItems: "center",
        gap: 2,
        marginRight: 2,
        border: 0,
        fontWeight: 500,
        backgroundColor: bgColor || COLORS.bgColorMedium,
        ...style,
      }}
    >
      {icon && (
        <DynamicReactIcon
          iconSet={icon.iconSet}
          iconName={icon.iconName}
          size={12}
          color="currentColor"
        />
      )}
      {label}
    </Tag>
  ) : null;

const getProjectMetadata = (project: ProjectResult): string => {
  const parts: string[] = [];

  if (project.projectHomeTypes && project.projectHomeTypes.length > 0) {
    parts.push(capitalize(project.projectHomeTypes[0]));
  }

  if (project.projectUnitTypes && project.projectUnitTypes.length > 0) {
    const unitTypes = project.projectUnitTypes
      .filter((u: number) => u % 1 !== 0.5)
      .sort((a: number, b: number) => a - b)
      .slice(0, 3)
      .join(", ");
    parts.push(unitTypes + ` BHK`);
  } else {
    parts.push("Various Plot Sizes");
  }

  if (project.projectAvgSquareFootPrice && project.sizeBuiltupMin) {
    const price = project.projectAvgSquareFootPrice * project.sizeBuiltupMin;
    parts.push(String(rupeeAmountFormat(price)));
  }

  return parts.join(" · ");
};

// "Apartment, Villa · ₹1.2 Cr - 2.5 Cr" - home types
// plus the total price range across units; either part is left out when the
// project has no data for it ("" when neither)
const getHomeTypeAndPrice = (project: ProjectResult): string => {
  const parts: string[] = [];

  const homeTypes = (project.projectHomeTypes || [])
    .filter(Boolean)
    .map((t) => capitalize(t));
  if (homeTypes.length) parts.push(homeTypes.join(", "));

  const { projectPriceMin: min, projectPriceMax: max } = project;
  if (min && max && min !== max) {
    parts.push(`₹${rupeeAmountFormat(min)} - ${rupeeAmountFormat(max)}`);
  } else if (min || max) {
    parts.push(`₹${rupeeAmountFormat((min || max) as number)}`);
  }

  return parts.join(" · ");
};

export default function BrickChatResults({
  results,
  onLocateProject,
  onSelectProject,
  skipOneLiner,
  skipSort,
  minimal,
  selectedProjectId,
}: BrickChatResultsProps) {
  const { isMobile } = useDevice();

  const { user, refetch } = useUser();
  const updateUser = useUpdateUserMutation({ userId: user?._id || "" });
  const [messageApi, contextHolder] = message.useMessage();
  const [modal, modalContextHolder] = Modal.useModal();

  // project whose Ivy Homes listing photos are open (see the status tag)
  const [ivyGalleryProject, setIvyGalleryProject] =
    useState<ProjectResult | null>(null);

  const [savedIds, setSavedIds] = useState<string[]>(() =>
    getDefaultCollectionIds(user),
  );

  useEffect(() => {
    setSavedIds(getDefaultCollectionIds(user));
  }, [user]);

  const handleToggleSave = (e: React.MouseEvent, project: ProjectResult) => {
    // cards are wrapped in a Link - don't navigate on icon click
    e.preventDefault();
    e.stopPropagation();

    const lvnzyId = project.lvnzyProjectId;
    if (!lvnzyId || !user) return;

    const isSaved = savedIds.includes(lvnzyId);

    modal.confirm({
      // the saved-projects heart instead of antd's default warning sign;
      // antd only spaces its own icons, hence the margin
      icon: (
        <span
          style={{ display: "inline-flex", marginInlineEnd: 12, marginTop: 2 }}
        >
          <DynamicReactIcon
            iconName="MdFavorite"
            iconSet="md"
            size={22}
            color={COLORS.primaryColor}
          />
        </span>
      ),
      title: isSaved ? "Remove from saved projects?" : "Save this project?",
      content: isSaved
        ? `Remove "${project.projectName}" from your saved projects?`
        : `Add "${project.projectName}" to your saved projects?`,
      okText: isSaved ? "Remove" : "Save",
      onOk: async () => {
        const savedLvnzyProjects = [...(user.savedLvnzyProjects || [])];
        const defaultCollectionIndex =
          getSaveCollectionIndex(savedLvnzyProjects);

        if (defaultCollectionIndex === -1) {
          // nothing saved yet - create default collection with this project
          savedLvnzyProjects.push({
            collectionName: "default",
            projects: [lvnzyId],
          });
        } else {
          const existingProjects = (
            savedLvnzyProjects[defaultCollectionIndex].projects || []
          ).map((proj: any) => (proj?._id || proj)?.toString());

          savedLvnzyProjects[defaultCollectionIndex].projects = isSaved
            ? existingProjects.filter((id: string) => id !== lvnzyId)
            : removeDuplicatesAndPrepend(existingProjects, lvnzyId);
        }

        // optimistic update
        const prevSavedIds = savedIds;
        setSavedIds(
          isSaved
            ? savedIds.filter((id) => id !== lvnzyId)
            : [lvnzyId, ...savedIds.filter((id) => id !== lvnzyId)],
        );

        try {
          await updateUser.mutateAsync({
            userData: { savedLvnzyProjects },
          });

          const cached = safeStorage.getItem(LocalStorageKeys.user);
          if (cached) {
            const parsed = JSON.parse(cached);
            parsed.updated = new Date(0).toString();
            safeStorage.setItem(LocalStorageKeys.user, JSON.stringify(parsed));
          }
          refetch();

          // additions only - removals aren't tracked
          if (!isSaved) {
            captureAnalyticsEvent("bk360-project-bookmark", {
              lvnzy_project_id: lvnzyId,
              project_id: project.projectId,
              project_name: project.projectName,
            });
          }

          messageApi.success(
            isSaved ? "Removed from saved" : "Saved to your collection",
          );
        } catch {
          setSavedIds(prevSavedIds);
        }
      },
    });
  };

  // every "360 Details" button goes through here so each click is tracked
  const openBrick360 = (
    project: ProjectResult,
    source: "card" | "one-liner-dialog",
  ) => {
    captureAnalyticsEvent("bkchat-brick360-open", {
      lvnzy_project_id: project.lvnzyProjectId || null,
      project_id: project.projectId,
      project_name: project.projectName,
      source,
      layout: minimal ? "minimal" : "full",
    });
    onSelectProject?.(project);
  };

  // full one-liner in a dialog - the card only shows the first 3 lines
  const handleShowOneLiner = (e: React.MouseEvent, project: ProjectResult) => {
    // cards are wrapped in a Link - don't navigate on click
    e.preventDefault();
    e.stopPropagation();

    const instance = modal.info({
      title: project.projectName,
      content: (
        <Flex vertical align="flex-start" gap={8}>
          <MetaTag
            label={getMatchConfig(project)?.label}
            color={getMatchConfig(project)?.color}
            bgColor="white"
            style={{ border: `1px solid ${COLORS.borderColorMedium}` }}
          />
          <Typography.Paragraph
            style={{
              fontSize: FONT_SIZE.PARA,
              color: COLORS.textColorMedium,
              lineHeight: "140%",
              marginBottom: 0,
            }}
          >
            {parseOneLiner(project.oneLiner).text}
          </Typography.Paragraph>
        </Flex>
      ),
      icon: null,
      maskClosable: true,
      closable: true,
      // "See 360 Details" bottom-left (same action as the card's button);
      // closing is via the cross or the mask
      footer: onSelectProject ? (
        <Flex align="center" style={{ marginTop: 16 }}>
          <Button
            type="default"
            size="small"
            onClick={() => {
              instance.destroy();
              openBrick360(project, "one-liner-dialog");
            }}
          >
            See 360 Details
          </Button>
        </Flex>
      ) : null,
    });
  };

  // reflects what a click on the heart will do
  const saveTooltip = (lvnzyProjectId: string) =>
    savedIds.includes(lvnzyProjectId) ? "Remove from saved" : "Save project";

  const handleLocateOnMap = (e: React.MouseEvent, project: ProjectResult) => {
    // cards are wrapped in a Link - don't navigate on icon click
    e.preventDefault();
    e.stopPropagation();

    onLocateProject?.(project.projectId);
  };

  if (!results || results.length === 0) {
    return (
      <Typography.Text type="secondary">
        No projects found matching your search.
      </Typography.Text>
    );
  }

  if (minimal) {
    const orderedResults = orderResults(results, skipSort);

    return (
      <Flex className={styles.scrollContainer} gap={8}>
        {contextHolder}
        {modalContextHolder}
        {orderedResults.map((project) => (
          <Flex key={project.projectId} style={{ width: 208 }}>
            <Card
              hoverable
              style={{
                width: 200,
                borderRadius: 12,
                overflow: "hidden",
                margin: "8px 0",
                border: `1px solid ${COLORS.borderColor}`,
                // column layout so the body can fill the card's full height
                // and pin "View 360 Details" to the bottom (see below)
                display: "flex",
                flexDirection: "column",
              }}
              styles={{
                body: {
                  padding: 0,
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  paddingBottom: 4,
                },
              }}
              cover={
                <div
                  style={{
                    height: 100,
                    width: "100%",
                    backgroundColor: COLORS.bgColor,
                    position: "relative",
                    overflow: "hidden",
                  }}
                >
                  {project.projectImages?.length ? (
                    <ProjectImageCarousel
                      images={project.projectImages.slice(0, 1)}
                      alt={project.projectName}
                    />
                  ) : project.projectImage ? (
                    <img
                      src={project.projectImage}
                      alt={project.projectName}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                      }}
                    />
                  ) : (
                    <Flex
                      justify="center"
                      align="center"
                      style={{ height: "100%", color: COLORS.textColorLight }}
                    >
                      <Typography.Text type="secondary">
                        No Image
                      </Typography.Text>
                    </Flex>
                  )}
                </div>
              }
            >
              <Flex vertical gap={2} style={{ flex: 1 }}>
                {/* {project.projectCorridor ? (
                  <Flex>
                  <Tag
                    style={{
                      fontSize: FONT_SIZE.NOTE,
                      color: COLORS.textColorDark,
                      padding: "0px 2px",
                      marginTop: 4,
                      marginLeft: 4
                    }}
                  >
                    {project.projectCorridor}
                  </Tag>
                  </Flex>
                ) : (
                  <span />
                )} */}
                <Tooltip title={project.projectName}>
                  <Typography.Text
                    style={{
                      fontSize: FONT_SIZE.HEADING_4 * (isMobile ? 1.2 : 1),
                      color: COLORS.textColorDark,
                      padding: "4px 4px",
                      fontWeight: 500,
                    }}
                    ellipsis={{ tooltip: project.projectName }}
                  >
                    {project.projectName}
                  </Typography.Text>
                </Tooltip>
                {getHomeTypeAndPrice(project) ? (
                  <Typography.Text
                    style={{
                      fontSize: FONT_SIZE.SUB_TEXT,
                      color: COLORS.textColorMedium,
                      padding: "0 4px 4px",
                      marginTop: -4,
                    }}
                    ellipsis={{ tooltip: getHomeTypeAndPrice(project) }}
                  >
                    {getHomeTypeAndPrice(project)}
                  </Typography.Text>
                ) : null}
                <ScoreRatingsGrid
                  scoreRatings={project.scoreRatings}
                  style={{ padding: "0 6px 2px" }}
                />
                <Flex align="flex-start" gap={0} style={{ padding: "4px 4px" }}>
                  {onSelectProject && (
                    <Flex
                      id="project-details"
                      align="center"
                      justify="center"
                      onClick={(e) => {
                        // cards are wrapped in a Link - don't navigate on icon click
                        e.preventDefault();
                        e.stopPropagation();
                        openBrick360(project, "card");
                      }}
                      style={{
                        height: 24,
                        flexShrink: 0,
                        padding: "2px 4px",
                        borderRadius: 4,
                        border: `1px solid ${COLORS.borderColorDark}`,
                        backgroundColor: "white",
                        boxShadow: "0 1px 4px rgba(0, 0, 0, 0.2)",
                        cursor: "pointer",
                        color: COLORS.textColorDark,
                        fontSize: FONT_SIZE.SUB_TEXT,
                      }}
                    >
                      {/* <DynamicReactIcon
                      iconName={project.projectStatus === "report-verified" ? "TbView360Number": "BiDetail"}
                      iconSet={project.projectStatus === "report-verified" ? "tb": "bi"}
                      size={18}
                      color={project.projectStatus === "report-verified" ? "white": COLORS.primaryColor}
                    /> */}
                      View 360 Details
                    </Flex>
                  )}
                  <Flex align="center" gap={4} style={{ marginLeft: "auto" }}>
                    {project.lvnzyProjectId && (
                      <Tooltip title={saveTooltip(project.lvnzyProjectId)}>
                        <Flex
                          align="center"
                          justify="center"
                          onClick={(e) => handleToggleSave(e, project)}
                          style={{
                            width: 24,
                            height: 24,
                            flexShrink: 0,
                            borderRadius: "50%",
                            backgroundColor: "rgba(255, 255, 255, 0.9)",
                            boxShadow: "0 1px 4px rgba(0, 0, 0, 0.2)",
                            cursor: "pointer",
                          }}
                        >
                          <DynamicReactIcon
                            iconName={
                              savedIds.includes(project.lvnzyProjectId)
                                ? "MdFavorite"
                                : "MdFavoriteBorder"
                            }
                            iconSet="md"
                            size={16}
                            color={COLORS.textColorDark}
                          />
                        </Flex>
                      </Tooltip>
                    )}
                  </Flex>
                </Flex>
              </Flex>
            </Card>
          </Flex>
        ))}
      </Flex>
    );
  }

  return (
    <Flex
      className={styles.scrollContainer}
      gap={16}
      style={{ marginBottom: 1 }}
    >
      {contextHolder}
      {modalContextHolder}
      <IvyListingGalleryModal
        projectId={ivyGalleryProject?.projectId || null}
        projectName={ivyGalleryProject?.projectName}
        onClose={() => setIvyGalleryProject(null)}
      />
      {orderResults(results, skipSort).map((project) => {
        // no one-liner in a list of 3+ projects: the ratings grid is hidden
        // too (see below), so the card shrinks to a narrow 175px
        const compactCard =
          (skipOneLiner || !project.oneLiner) && results.length > 2;
        return (
          <Flex style={{ width: compactCard ? 175 : isMobile ? 300 : 225 }}>
            <Card
              hoverable
              style={{
                width: compactCard ? 175 : isMobile ? 250 : 225,
                borderRadius: 12,
                // column so the body fills the card - the row stretches every
                // card to the tallest one, and the action row below is pinned
                // to the bottom however tall the one-liner is
                display: "flex",
                flexDirection: "column",
                overflow: "hidden",
                margin: "8px 0",
                border: `0.5px solid ${COLORS.borderColor}`,
              }}
              styles={{
                body: {
                  padding: 0,
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                },
              }}
              cover={
                <div
                  style={{
                    height: isMobile ? 125 : 100,
                    width: "100%",
                    backgroundColor: COLORS.bgColor,
                    position: "relative",
                    overflow: "hidden",
                  }}
                >
                  {project.projectImages?.length ? (
                    <ProjectImageCarousel
                      images={project.projectImages}
                      alt={project.projectName}
                    />
                  ) : project.projectImage ? (
                    <img
                      src={project.projectImage}
                      alt={project.projectName}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                      }}
                    />
                  ) : (
                    <Flex
                      justify="center"
                      align="center"
                      style={{ height: "100%", color: COLORS.textColorLight }}
                    >
                      <Typography.Text type="secondary">
                        No Image
                      </Typography.Text>
                    </Flex>
                  )}
                  <MetaTag
                    label={getMatchConfig(project)?.label}
                    color={getMatchConfig(project)?.color}
                    bgColor="white"
                    style={{
                      position: "absolute",
                      top: 6,
                      right: 6,
                      margin: 0,
                      zIndex: 1,
                    }}
                  />
                </div>
              }
            >
              <Flex style={{ padding: 4, flex: 1 }} gap={0} vertical>
                <Flex
                  style={{
                    width: "100%",
                    overflowX: "scroll",
                    scrollbarWidth: "none",
                  }}
                >
                  <MetaTag
                    label={
                      project.projectMicroPocket || project.projectCorridor
                    }
                    icon={{ iconSet: "ri", iconName: "RiRoadMapLine" }}
                    style={{
                      marginTop: 8,
                      fontSize: FONT_SIZE.NOTE * (isMobile ? 1.2 : 1),
                    }}
                  />
                  {(() => {
                    const status = computeProjectStatusFromTimelines(
                      project.projectTimelines,
                    );
                    // listed on Ivy Homes: blue, and a click shows the
                    // listings' photos (IvyListingGalleryModal)
                    const onIvy = !!project.inventoryStatus?.ivyListingId;
                    if (!status) return null;
                    const tag = (
                      <MetaTag
                        label={status}
                        icon={PROJECT_STATUS_CONFIG[status]}
                        bgColor={onIvy ? COLORS.primaryColor : undefined}
                        onClick={
                          onIvy &&
                          user?._id &&
                          ["admin", "member"].includes(user.role || "")
                            ? (e) => {
                                // cards are wrapped in a Link - don't navigate
                                e.preventDefault();
                                e.stopPropagation();
                                setIvyGalleryProject(project);
                              }
                            : undefined
                        }
                        style={{
                          marginTop: 8,
                          fontSize: FONT_SIZE.NOTE * (isMobile ? 1.2 : 1),
                          ...(onIvy ? { color: "white" } : {}),
                        }}
                      />
                    );
                    return onIvy ? (
                      <Tooltip title="See photos of the listings on Ivy Homes">
                        {tag}
                      </Tooltip>
                    ) : (
                      tag
                    );
                  })()}
                </Flex>
                <Typography.Text
                  style={{
                    fontSize: FONT_SIZE.HEADING_4 * (isMobile ? 1.1 : 1),
                    color: COLORS.textColorDark,
                    fontWeight: 500,
                  }}
                  ellipsis={{ tooltip: project.projectName }}
                >
                  {project.projectName}
                </Typography.Text>
                {/* home type + price range - only when there's no one-liner
                  below to fill the space (same line as the minimal card) */}
                {(skipOneLiner || !project.oneLiner) &&
                getHomeTypeAndPrice(project) ? (
                  <Typography.Text
                    style={{
                      fontSize: FONT_SIZE.SUB_TEXT * (isMobile ? 1.15 : 1),
                      color: COLORS.textColorMedium,
                      marginBottom: 8,
                    }}
                    ellipsis={{ tooltip: getHomeTypeAndPrice(project) }}
                  >
                    {getHomeTypeAndPrice(project)}
                  </Typography.Text>
                ) : null}
                {/* pillar ratings - same as the minimal (pinned) card, and
                  likewise only in place of the one-liner; only for short
                  lists (up to 2 projects), where there's room to compare */}
                {(skipOneLiner || !project.oneLiner) && !compactCard ? (
                  <ScoreRatingsGrid
                    scoreRatings={project.scoreRatings}
                    fontScale={isMobile ? 1.15 : 1}
                    style={{ marginBottom: 8 }}
                  />
                ) : null}

                {!skipOneLiner && project.oneLiner && (
                  <Typography.Paragraph
                    style={{
                      fontSize: FONT_SIZE.SUB_TEXT * (isMobile ? 1.15 : 1),
                      color: COLORS.textColorLight,
                      lineHeight: "130%",
                      borderRadius: 4,
                      marginTop: 0,
                      marginBottom: 8,
                      fontWeight: 400,
                      cursor: "pointer",
                    }}
                    ellipsis={{
                      rows: 4,
                      tooltip: parseOneLiner(project.oneLiner).text,
                    }}
                    onClick={(e) => handleShowOneLiner(e, project)}
                  >
                    {parseOneLiner(project.oneLiner).text}
                  </Typography.Paragraph>
                )}
                <Flex
                  style={{ width: "100%", marginTop: "auto", paddingTop: 8 }}
                  gap={8 * (isMobile ? 1.2 : 1)}
                >
                  {project.lvnzyProjectId && (
                    <Tooltip title={saveTooltip(project.lvnzyProjectId)}>
                      <Flex
                        align="center"
                        justify="center"
                        onClick={(e) => handleToggleSave(e, project)}
                        style={{
                          width: 20 * (isMobile ? 1.2 : 1),
                          height: 20 * (isMobile ? 1.2 : 1),
                          flexShrink: 0,
                          borderRadius: "50%",
                          backgroundColor: "rgba(255, 255, 255, 0.9)",
                          boxShadow: "0 1px 4px rgba(0, 0, 0, 0.2)",
                          cursor: "pointer",
                        }}
                      >
                        <DynamicReactIcon
                          iconName={
                            savedIds.includes(project.lvnzyProjectId)
                              ? "MdFavorite"
                              : "MdFavoriteBorder"
                          }
                          iconSet="md"
                          size={16 * (isMobile ? 1.15 : 1)}
                          color={COLORS.primaryColor}
                        />
                      </Flex>
                    </Tooltip>
                  )}

                  {/* hidden without a handler - e.g. the card in a map marker's popup (BrickMapChat), where it's already on the map */}
                  {onLocateProject &&
                    project.projectLocation?.lat &&
                    project.projectLocation?.lng && (
                      <Tooltip title="Locate on map">
                        <Flex
                          align="center"
                          justify="center"
                          onClick={(e) => handleLocateOnMap(e, project)}
                          style={{
                            width: 20 * (isMobile ? 1.2 : 1),
                            height: 20 * (isMobile ? 1.2 : 1),
                            flexShrink: 0,
                            borderRadius: "50%",
                            backgroundColor: "rgba(255, 255, 255, 0.9)",
                            boxShadow: "0 1px 4px rgba(0, 0, 0, 0.2)",
                            cursor: "pointer",
                          }}
                        >
                          <DynamicReactIcon
                            iconName="IoLocateOutline"
                            iconSet="io5"
                            size={18 * (isMobile ? 1.15 : 1)}
                            color={COLORS.primaryColor}
                          />
                        </Flex>
                      </Tooltip>
                    )}

                  {project.isDeveloperPartner &&
                    user?._id &&
                    ["admin", "member"].includes(user.role || "") && (
                      <Tooltip title="Brickfi Assist Available">
                        <Flex
                          align="center"
                          justify="center"
                          style={{
                            width: 20 * (isMobile ? 1.2 : 1),
                            height: 20 * (isMobile ? 1.2 : 1),
                            flexShrink: 0,
                            borderRadius: "50%",
                            backgroundColor: "rgba(255, 255, 255, 0.9)",
                            boxShadow: "0 1px 4px rgba(0, 0, 0, 0.2)",
                          }}
                        >
                          <DynamicReactIcon
                            iconName="FaPeopleArrows"
                            iconSet="fa6"
                            size={14 * (isMobile ? 1.15 : 1)}
                            color={COLORS.primaryColor}
                          />
                        </Flex>
                      </Tooltip>
                    )}

                  {onSelectProject && (
                    <Flex
                      id="project-details"
                      align="center"
                      justify="center"
                      onClick={(e) => {
                        // cards are wrapped in a Link - don't navigate on icon click
                        e.preventDefault();
                        e.stopPropagation();
                        openBrick360(project, "card");
                      }}
                      style={{
                        height: 24,
                        marginLeft: "auto",
                        flexShrink: 0,
                        padding: "2px 4px",
                        borderRadius: 4,
                        backgroundColor: COLORS.textColorDark,
                        boxShadow: "0 1px 4px rgba(0, 0, 0, 0.2)",
                        cursor: "pointer",
                        color: "white",
                        fontSize: FONT_SIZE.SUB_TEXT,
                        marginRight: 4,
                        marginBottom: 4,
                      }}
                    >
                      {/* <DynamicReactIcon
                      iconName={project.projectStatus === "report-verified" ? "TbView360Number": "BiDetail"}
                      iconSet={project.projectStatus === "report-verified" ? "tb": "bi"}
                      size={18}
                      color={project.projectStatus === "report-verified" ? "white": COLORS.primaryColor}
                    /> */}
                      360 Details
                    </Flex>
                  )}
                </Flex>
              </Flex>
            </Card>
          </Flex>
        );
      })}
    </Flex>
  );
}

// Placeholder row shown while a project list is still being fetched (see
// brickchat-client's streaming block) - same card size/shape and scroll row
// as the full (non-minimal) result cards above, so the real cards drop into
// the same space.
export function BrickChatResultsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <Flex className={styles.scrollContainer} gap={0}>
      {Array.from({ length: count }).map((_, i) => (
        <Flex key={i} style={{ width: 225, flexShrink: 0 }}>
          <Card
            style={{
              width: 200,
              borderRadius: 12,
              overflow: "hidden",
              margin: "8px 0",
              border: `1px solid ${COLORS.borderColor}`,
            }}
            styles={{ body: { padding: 8 } }}
            cover={
              <Skeleton.Node
                active
                style={{ width: 200, height: 100, borderRadius: 0 }}
              >
                <span />
              </Skeleton.Node>
            }
          >
            <Skeleton
              active
              title={{ width: "70%" }}
              paragraph={{ rows: 0, width: ["40%", "90%", "80%"] }}
            />
          </Card>
        </Flex>
      ))}
    </Flex>
  );
}
