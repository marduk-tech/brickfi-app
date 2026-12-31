"use client";

import BrickChatResults, {
  BrickChatResultsSkeleton,
} from "@/app/app/brickchat/brick-chat-results";
import ChatTimeline, { TimelineStep } from "@/app/app/brickchat/chat-timeline";
import DynamicReactIcon from "@/components/common/dynamic-react-icon";
import { Loader } from "@/components/common/loader";
import { LoginForm } from "@/components/login-forms";
import { ProfileEditModal } from "@/components/profile-edit-modal";
import { useDevice } from "@/hooks/use-device";
import {
  useFetchAllLivindexPlaces,
  useFetchLvnzyProjectDrivers,
} from "@/hooks/use-livindex-places";
import { useFetchLvnzyProjectBySlug } from "@/hooks/use-lvnzy-project";
import { usePinnedProjects } from "@/hooks/use-pinned-projects";
import { useUser } from "@/hooks/use-user";
import { useUpdateUserMutation } from "@/hooks/user-hooks";
import { getAttribution, trackPixelConversion } from "@/libs/ad-attribution";
import { safeStorage } from "@/libs/browser-utils";
import {
  apiKey,
  baseApiUrl,
  LocalStorageKeys,
  queryKeys,
} from "@/libs/constants";
import {
  addProjectToDefaultCollection,
  captureAnalyticsEvent,
} from "@/libs/lvnzy-helper";
import { ProjectPhaseTimeline } from "@/libs/project-status";
import {
  getDefaultMapDisplayCards,
  getLvnzyProjectDisplayCard,
} from "@/queries/lvnzy-projects";
import { COLORS, FONT_SIZE } from "@/theme/style-constants";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Button,
  Drawer,
  Empty,
  Flex,
  Form,
  Image,
  Input,
  message,
  Modal,
  Skeleton,
  Spin,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { BiCopy } from "react-icons/bi";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { v4 as uuidV4 } from "uuid";
import styles from "./brick-chat-results.module.css";
import { BrickMapChat } from "./brick-map-chat";
import {
  Brick360Inline,
  Brick360InlinePlaceholder,
} from "./brick360/brick360-inline";
import { PillarMapConfig } from "./brick360/tabs";
import BookmarkThreadButton from "./bookmark-thread-button";
import BrickchatFeedback from "./brickchat-feedback";
import CollapsibleAnswer from "./collapsible-answer";
import PinnedProjectResults from "./pinned-project-results";
import PinnedThreads from "./pinned-threads";
import SendButton from "./send-button";
import ReferredLocationChips, {
  ReferredPricingComp,
  ReferredLocationChipItem,
  ReferredLocationType,
} from "./referred-location-chips";
import ThreadLinksButton from "./thread-links-button";
import BrickchatLanding from "./brickchat-landing";
import { ISurroundingElement } from "@/types/Project";
import {
  ActiveOfferingFlow,
  FollowupOffering,
  OfferingCtaButtons,
  OfferingFlowContext,
  OfferingFlowDialog,
  OfferingTicket,
  OfferingTicketCard,
  OfferingTicketUpdate,
  threadTicketsQueryKey,
  useOfferingCtaForFlow,
  useThreadTickets,
} from "./offerings";

export interface ProjectResult {
  projectId: string;
  projectName: string;
  oneLiner: string;
  projectSlug?: string;
  projectStatus?: string;
  // see getCurrentInventoryStatus in the backend's inventory-status.utils.js
  // - ivyListingId is set when the project has listings on Ivy Homes
  inventoryStatus?: {
    status?: { value: string; reraNumber?: string | null; reraPhaseName?: string }[];
    ivyListingId?: number | null;
  } | null;
  projectImage?: string;
  projectImages?: string[];
  lvnzyProjectId?: string;
  projectUnitTypes?: Array<number>;
  projectAvgSquareFootPrice?: number;
  /** cheapest / priciest unit's total price, across the project's units */
  projectPriceMin?: number | null;
  projectPriceMax?: number | null;
  projectCorridor?: string;
  projectMicroPocket?: string;
  projectTimelines?: ProjectPhaseTimeline[];
  projectHomeTypes?: Array<string>;
  sizeBuiltupMin?: number;
  rankScore: number;
  isDeveloperPartner?: boolean;
  projectLocation: {
    lat: number;
    lng: number;
  };
  // per-primary-pillar weighted average of its sub-pillar ratings (0-100, same scale
  // GradientBar takes) - see buildScoreRatings in the backend's
  // project-display-cache.service.js. null when the project isn't scored;
  // a single pillar is null when none of its sub-pillars are rated.
  scoreRatings?: {
    areaConnectivity: number | null;
    property: number | null;
    financials: number | null;
    developer: number | null;
  } | null;
}

interface ExploreImageItem {
  url: string;
  caption?: string | null;
  tags?: string[];
}

interface ExploreImagesGroup {
  projectName: string;
  projectId: string;
  images: ExploreImageItem[];
}

interface ResolvedLocation {
  name: string;
  /** locality/corridor/micropocket/driver id - empty for a direct-maps-geocoded landmark with no catalog/driver match. */
  id: string;
  lat: number;
  lng: number;
  /** empty for a direct-maps-geocoded landmark - see summarizeResolvedLocation in shared.js. */
  type:
    | "driver"
    | "locality"
    | "corridor"
    | "micropocket"
    | "surroundings"
    | "pricing"
    | "";
  /** "surroundings" - the project's surrounding elements (see project-surroundings.js); "pricing" - its pricing comps (see projects-shortlist.js). The id is then the project's id. */
  data?: ISurroundingElement[] | ReferredPricingComp[];
}

interface ExploreAnswer {
  projectsList: ProjectResult[];
  summary: string;
  directAnswer: boolean;
  nextSetCount?: number;
  /** Project-list answers: how many projects match the search's criteria outright - can be more than the list shows, or fewer when relaxed criteria filled it out. Null when unknown. See searchMeta in brick-explore-agent.js. */
  totalCount?: number | null;
  /** Project-list answers: how many of the search's projects have been shown so far across "show me more" pages, this turn's included. Null when unknown (older answers). See synthesize.js. */
  shownCount?: number | null;
  images?: ExploreImagesGroup[];
  /** brickfiId(s) of driver/infra records (schools, transit, tech parks etc) the answer discussed - see synthesize.js. */
  brickfiDriverIds?: string[];
  /** LLM-suggested next step/question for this turn, e.g. "Want me to compare these?" - see nodes/post-synthesize.js. Empty when there's no sensible follow-up, or the answer carries an offering. */
  followupPrompt?: string;
  /** A Brickfi offering whose CTA buttons go under this answer (followupPrompt is then empty) - picked as its next step, or the answer is about the offering itself. See nodes/post-synthesize.js. */
  followupOffering?: FollowupOffering | null;
  /** Set on old "[Submitted: ...]" request records the backend used to add to threads - not shown any more (requests show as a card where their offering's buttons were, see useThreadTickets). */
  offeringTicket?: unknown;
  /** Named place(s)/area(s) resolved this turn (project-distance.js's targetPlaces, location-analysis.js's locationNames) - see summarizeResolvedLocation in shared.js. */
  resolvedLocations?: ResolvedLocation[];
  /** This turn's id in the backend's turn log - sent with feedback on this answer (see tagAnswerWithTurnId). Absent on answers saved before turns were tagged. */
  turnId?: string;
  /** Requests raised from this answer's offering CTA - noted on it by the backend (see noteTicketOnAnswer). When set, the answer shows the request's card instead of the CTA buttons. */
  offeringTickets?: { ticketId: string; offeringKey: string }[];
  /** Set on the message the backend posts when ops closes a request (see postTicketUpdates) - not shown; the message itself is the reply. */
  ticketUpdates?: OfferingTicketUpdate[];
}

interface ChatMessage {
  /** null on a message posted outside a turn (ticket status updates) */
  question: string | null;
  answer: ExploreAnswer;
  steps?: TimelineStep[];
  durationMs?: number;
}

// A single project with images is already shown by those images, so the answer
// doesn't list it as well
const skipsProjectResults = (answer: ExploreAnswer) =>
  answer.projectsList?.length === 1 &&
  !!answer.images?.some((group) => group.images.length);

// Combines a chat answer's brickfiDriverIds (raw LivIndexPlace ids, no label
// of their own - resolved via useFetchAllLivindexPlaces inside
// ReferredLocationChips) with its resolvedLocations (driver/locality/
// corridor/micropocket/landmark hits, already labeled - see
// summarizeResolvedLocation in shared.js) into one deduped chip list.
// resolvedLocations takes priority on a shared id (e.g. "distance to Sampige
// Line" both names the driver in the answer AND resolves it as a
// targetPlace) since it already carries a name for free, no fetch needed.
// key (and stand-in id, so the chip is clickable) of the "See All Projects"
// chip at the head of the "See on map" row
const ALL_PROJECTS_CHIP_KEY = "all-projects";

const getReferredLocationItems = (
  answer: ExploreAnswer,
): ReferredLocationChipItem[] => {
  const items: ReferredLocationChipItem[] = [];
  const seenKeys = new Set<string>();

  (answer.resolvedLocations || []).forEach((loc) => {
    const key = loc.id
      ? `${loc.type || "landmark"}:${loc.id}`
      : `landmark:${loc.name}:${loc.lat}:${loc.lng}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    items.push({
      key,
      id: loc.id,
      type: loc.type,
      name: loc.name,
      data: loc.data,
    });
  });

  (answer.brickfiDriverIds || []).forEach((id) => {
    const key = `driver:${id}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    items.push({ key, id, type: "driver" });
  });

  // pricing chips go last, after every place the answer referred to
  return [
    ...items.filter((i) => i.type !== "pricing"),
    ...items.filter((i) => i.type === "pricing"),
  ];
};

// An answer's chips start out with the first few selected (and the reset
// icon goes back to this) - landmarks have no id and can't be focused, so
// they're skipped rather than counted, and pricing chips only plot when
// clicked.
const DEFAULT_SELECTED_CHIP_COUNT = 3;
const getDefaultReferredLocations = (answer: ExploreAnswer) =>
  getReferredLocationItems(answer)
    .filter((i) => !!i.id && i.type !== "pricing")
    .slice(0, DEFAULT_SELECTED_CHIP_COUNT);

// The summary cites places inline as "[<24-hex id>]" or "[<id>, <id>]" -
// a brickfiDriverId or a resolvedLocation id (see synthesize.js).
const LOCATION_REF_REGEX =
  /\s*\[\s*([0-9a-f]{24}(?:\s*,\s*[0-9a-f]{24})*)\s*\]/gi;
// a ref still streaming in, e.g. a trailing "[67e3b78a"
const PARTIAL_LOCATION_REF_REGEX = /\s*\[[0-9a-f,\s]*$/i;
const LOCATION_REF_HREF_PREFIX = "#loc-";

// While streaming: hide refs entirely (they turn into chips once the answer
// is final - see linkLocationRefs).
const stripLocationRefs = (text: string) =>
  text.replace(LOCATION_REF_REGEX, "").replace(PARTIAL_LOCATION_REF_REGEX, "");

// Final answer: turn each ref into an empty markdown link with a "#loc-<id>"
// href, which the summary's `a` renderer swaps for an inline chip. A fragment
// href survives react-markdown's default urlTransform; a custom scheme wouldn't.
const linkLocationRefs = (text: string) =>
  text.replace(
    LOCATION_REF_REGEX,
    (_, ids: string) =>
      " " +
      ids
        .split(",")
        .map((id) => `[](${LOCATION_REF_HREF_PREFIX}${id.trim()})`)
        .join(" "),
  );

// owner is either the signed-in user or, before sign in, the guest who
// started the thread
const fetchThreadHistory = async (
  owner: { userId: string } | { guestId: string },
  threadId: string,
): Promise<{ history: ChatMessage[]; archived: boolean }> => {
  const res = await fetch(`${baseApiUrl}ai/explore-projects/history`, {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey || "",
    },
    body: JSON.stringify({ ...owner, threadId }),
  });
  if (!res.ok) throw new Error(`history ${res.status}`);
  const json = await res.json();
  return { history: json?.data || [], archived: !!json?.meta?.archived };
};

// Flag a thread shareable
const shareThread = async (userId: string, threadId: string): Promise<void> => {
  const res = await fetch(`${baseApiUrl}ai/explore-projects/share`, {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey || "",
    },
    body: JSON.stringify({ userId, threadId }),
  });
  if (!res.ok) throw new Error(`share ${res.status}`);
};

// userId left out = guest read-only view (no clone)
const openSharedThread = async (
  userId: string | undefined,
  sharedBy: string,
  threadId: string,
): Promise<{ history: ChatMessage[]; threadId?: string }> => {
  const res = await fetch(`${baseApiUrl}ai/explore-projects/open-shared`, {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey || "",
    },
    body: JSON.stringify({ userId, sharedBy, threadId }),
  });
  if (!res.ok) throw new Error(`open-shared ${res.status}`);
  const json = await res.json();
  return { history: json?.data || [], threadId: json?.meta?.threadId };
};

const claimGuestThread = async (
  userId: string,
  guestId: string,
  threadId: string,
): Promise<void> => {
  const res = await fetch(`${baseApiUrl}ai/explore-projects/claim-guest`, {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey || "",
    },
    body: JSON.stringify({ userId, guestId, threadId }),
  });
  if (!res.ok) throw new Error(`claim-guest ${res.status}`);
};

// A guest's free queries, counted by the backend across all their chats
interface GuestQueries {
  limit: number;
  left: number;
}

const fetchGuestQueries = async (): Promise<GuestQueries> => {
  const res = await fetch(`${baseApiUrl}ai/explore-projects/guest-queries`, {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey || "",
    },
    body: JSON.stringify({ guestId: readGuestEntry()?.guestId }),
  });
  if (!res.ok) throw new Error(`guest-queries ${res.status}`);
  const json = await res.json();
  return json.data;
};

interface GuestChatEntry {
  guestId: string;
  threadId?: string;
}

const readGuestEntry = (): GuestChatEntry | null => {
  try {
    const raw = safeStorage.getItem(LocalStorageKeys.brickchatGuest);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const writeGuestEntry = (entry: GuestChatEntry | null) => {
  try {
    if (entry) {
      safeStorage.setItem(
        LocalStorageKeys.brickchatGuest,
        JSON.stringify(entry),
      );
    } else {
      safeStorage.removeItem(LocalStorageKeys.brickchatGuest);
    }
  } catch {}
};

const getOrCreateGuestId = () => {
  const existing = readGuestEntry();
  if (existing?.guestId) return existing.guestId;
  const guestId = uuidV4();
  writeGuestEntry({ guestId });
  return guestId;
};

const hasStoredUser = () => {
  try {
    return !!safeStorage.getItem(LocalStorageKeys.user);
  } catch {
    return false;
  }
};

const GUEST_LOGIN_PROMPT_DELAY_MS = 10000;
// No stream data for this long = give up on the reply. The backend fails a
// stuck step itself well before this; this covers a connection gone quiet.
const CLIENT_STREAM_IDLE_MS = 25000;
// Streamed step ids that only occur when the answer will be a project list
// (directAnswer false) - a discover search (vectorSearch) or paging through
// one's results (formatResults, also "show me more"). See STEPS in the
// backend's brickchat-v2/progress.js.
const PROJECT_LIST_STEP_IDS = ["vectorSearch", "formatResults"];

// Threads open at /app/brickchat/<threadId> (see the [threadId] route).
export const BRICKCHAT_THREAD_PATH_BASE = "/app/brickchat";

interface BrickChatCoreProps {
  /**
   * Keeps the open thread in the URL as `${threadPathBase}/<threadId>` (e.g.
   * "/app/brickchat") and reads it back from there.
   */
  threadPathBase?: string;
  /**
   * When set and there's no thread already open (no thread id, no history),
   * fills the search box with this question on mount, for the user to edit or
   * send - e.g. the landing page's ?q= search.
   */
  initialQuestion?: string;
  /**
   * A project to open in the inline 360 view on load (the /app/<projectRef>
   * route) - an lvnzyProjectId, slug or originalProjectId. Opened straight
   * from the user's pinned projects when it's one of them; otherwise fetched
   * by id/slug and added to their default saved collection.
   */
  projectRef?: string;
}

export function BrickChatCore({
  threadPathBase,
  initialQuestion,
  projectRef,
}: BrickChatCoreProps) {
  // antd's static message.* renders nothing under React 19 (the v5 patch
  // isn't loaded), so toasts go through this hook's contextHolder instead
  const [messageApi, messageContextHolder] = message.useMessage();

  const [form] = Form.useForm();
  const { user, isLoading: userLoading, refetch: refetchUser } = useUser();
  const updateUser = useUpdateUserMutation({ userId: user?._id || "" });
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { isMobile } = useDevice();
  const queryClient = useQueryClient();

  // the current user's own pinned/saved projects - shown in
  // PinnedProjectResults and sent with every turn as userPinnedProjects
  const {
    defaultProjectResults: pinnedProjectResults,
    defaultProjectsDescription: pinnedProjectsDescription,
    isLoading: pinnedProjectsLoading,
  } = usePinnedProjects();

  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string>();
  const [currentQuestion, setCurrentQuestion] = useState<string>();
  const [chatLoading, setChatLoading] = useState(false);
  // the answer shown early (on the stream's "answer" event) whose next step -
  // follow-up or offering - hasn't arrived yet; it gets "Thinking..." until
  // "final" replaces it in chatHistory, or the run ends
  const [nextStepPendingFor, setNextStepPendingFor] =
    useState<ExploreAnswer | null>(null);
  const [steps, setSteps] = useState<TimelineStep[]>([]);
  const [streamingSummary, setStreamingSummary] = useState<string>();
  const [threadyHistoryLoading, setThreadyHistoryLoading] = useState(false);
  const [showMobileMap, setShowMobileMap] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [claimingGuestThread, setClaimingGuestThread] = useState(false);
  // guest is looking at someone's shared thread - follow-ups need a login
  const [sharedGuestPreview, setSharedGuestPreview] = useState(false);
  // set when the open thread is archived (read-only)
  const [archivedThreadId, setArchivedThreadId] = useState<string | null>(null);

  const isGuest = !user?._id && !hasStoredUser();
  // ?asksignin=true: sign-in is required before anything can be asked - the
  // login dialog opens right away (once a stored user, if any, has finished
  // loading) and can't be dismissed, and every query path is blocked until
  // the user signs in
  const askSignIn =
    searchParams.get("asksignin")?.trim().toLowerCase() === "true";
  const signInRequired = askSignIn && !user?._id;
  // undefined until loaded, or if it can't be - the backend enforces the
  // limit either way
  const { data: guestQueries } = useQuery<GuestQueries, Error>({
    queryKey: [queryKeys.brickchatGuestQueries],
    queryFn: fetchGuestQueries,
    enabled: isGuest && !userLoading,
  });
  const guestQueriesUsedUp = isGuest && guestQueries?.left === 0;
  const refreshGuestQueries = () =>
    queryClient.invalidateQueries({
      queryKey: [queryKeys.brickchatGuestQueries],
    });
  // admin-only tools: the thread links button and per-answer feedback
  const isAdmin = user?.role === "admin";

  const loginPromptTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const clearLoginPromptTimer = () => {
    if (loginPromptTimerRef.current) clearTimeout(loginPromptTimerRef.current);
    loginPromptTimerRef.current = null;
  };
  const openLoginPrompt = () => {
    clearLoginPromptTimer();
    setLoginModalOpen(true);
  };

  const scheduleLoginPrompt = () => {
    clearLoginPromptTimer();
    loginPromptTimerRef.current = setTimeout(
      () => setLoginModalOpen(true),
      GUEST_LOGIN_PROMPT_DELAY_MS,
    );
  };
  useEffect(() => clearLoginPromptTimer, []);

  // the last free query is answered (or its chat reopened) - ask the guest to
  // sign in once they've had a moment to read it
  useEffect(() => {
    if (guestQueriesUsedUp && activeThreadId && !chatLoading) {
      scheduleLoginPrompt();
    }
  }, [guestQueriesUsedUp, activeThreadId, chatLoading]);

  // Mobile: the floating map button sits 12px above the chat input, which is
  // pinned to the bottom of the chat column. It is measured from the input's
  // top edge because its height changes (guest sign-in row, multi-line
  // question). The input is hidden while the map is open, and the last
  // position is kept so the button doesn't jump.
  const [mapButtonBottom, setMapButtonBottom] = useState(96);
  useEffect(() => {
    if (!isMobile || showMobileMap) return;
    const searchForm = document.querySelector<HTMLElement>(
      `.${styles.chatSearchForm}`,
    );
    if (!searchForm) return;
    const place = () =>
      setMapButtonBottom(
        Math.max(
          16,
          window.innerHeight - searchForm.getBoundingClientRect().top + 12,
        ),
      );
    place();
    const observer = new ResizeObserver(place);
    observer.observe(searchForm);
    window.addEventListener("resize", place);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
    };
  }, [isMobile, showMobileMap]);

  const [projectResults, setProjectResults] = useState<
    ProjectResult[] | undefined
  >();
  const [mapResultsIndex, setMapResultsIndex] = useState<number | undefined>();
  const [focusedProjectId, setFocusedProjectId] = useState<string | null>(null);

  // What the map plots: the active results list, else - before any answer
  // has put a list on the map (or after "New chat" clears it) - the default
  // map list: the top 200 partner-developer projects completing in 2028 or
  // later and starting at 1 crore or more (see getDefaultMapDisplayCards).
  const { data: defaultMapProjects } = useQuery<ProjectResult[], Error>({
    queryKey: ["default-map-display-cards"],
    queryFn: getDefaultMapDisplayCards,
    refetchOnWindowFocus: false,
    staleTime: 60 * 60 * 1000,
  });
  const mapProjects = projectResults ?? defaultMapProjects;

  // Once projectsList is populated, fetch the deduped neighborhood/
  // connectivity drivers across all of them in one batched call, so the map
  // can plot everything relevant to the current results (tech parks, metro
  // stations, etc) without waiting on a brickfiDriverIds chip click. Not for
  // the default map list - drivers across 200 projects would bury the map.
  const resultsLvnzyProjectIds = useMemo(
    () =>
      Array.from(
        new Set(
          (projectResults || [])
            .map((p) => p.lvnzyProjectId)
            .filter((id): id is string => !!id),
        ),
      ),
    [projectResults],
  );
  const { data: projectResultsDrivers } = useFetchLvnzyProjectDrivers(
    resultsLvnzyProjectIds,
  );

  // historyIndex is the chatHistory index the clicked project card belongs
  // to (undefined for a PinnedProjectResults card,
  // which isn't part of chatHistory) - activates that message's own results
  // list as the active one on the map first (same reasoning as the "N
  // Projects" button fix: a fresh projectResults array reference so
  // MapCenterer's re-centering effect fires even when re-selecting an
  // already-active list), so the focused project is guaranteed to actually
  // be among what's currently plotted rather than possibly belonging to a
  // list that isn't the one currently shown on the map.
  const handleLocateProject = (projectId: string, historyIndex?: number) => {
    setFocusedReferredLocations([]);
    setMapResultsIndex(historyIndex);
    setProjectResults(
      historyIndex !== undefined
        ? [...(chatHistory[historyIndex]?.answer.projectsList || [])]
        : [...(pinnedProjectResults || [])],
    );
    if (isMobile) setShowMobileMap(true);
    setTimeout(
      () => {
        setFocusedProjectId(projectId);
      },
      isMobile ? 300 : 10,
    );
  };

  // A chat answer's referred-location chips, clicked (see
  // ReferredLocationChips/getReferredLocationItems) - narrows the map to
  // just the selected records (drivers, localities, corridors,
  // micropockets; a landmark with no id is a no-op - see
  // ReferredLocationChips's `clickable` check). Multi-select: each click
  // toggles that chip in/out, and deselecting the last one falls back to
  // the default view.
  const [focusedReferredLocations, setFocusedReferredLocations] = useState<
    ReferredLocationChipItem[]
  >([]);
  const hasFocusedReferredLocations = focusedReferredLocations.length > 0;
  const handleToggleReferredLocation = (item: ReferredLocationChipItem) => {
    // selecting only - a click that deselects the chip isn't a map focus
    if (!focusedReferredLocations.some((i) => i.key === item.key)) {
      captureAnalyticsEvent("bkchat-map-focused", {
        type: item.type,
        thread_id: activeThreadId || null,
      });
    }
    setFocusedReferredLocations((prev) => {
      const next = prev.some((i) => i.key === item.key)
        ? prev.filter((i) => i.key !== item.key)
        : [...prev, item];
      if (isMobile) setShowMobileMap(next.length > 0);
      return next;
    });
  };
  // the "See on map" reset icon - drops every other selection and goes back
  // to the answer's default selection (see getDefaultReferredLocations)
  const handleResetReferredLocations = (answer: ExploreAnswer) => {
    setFocusedReferredLocations(getDefaultReferredLocations(answer));
    if (isMobile) setShowMobileMap(true);
  };
  const focusedReferredLocationKeys = focusedReferredLocations.map(
    (i) => i.key,
  );
  const focusedIdsOfType = (type: ReferredLocationType) =>
    focusedReferredLocations.filter((i) => i.type === type).map((i) => i.id);

  const focusedDriverIds = focusedIdsOfType("driver");
  const { data: focusedDrivers } = useFetchAllLivindexPlaces(
    focusedDriverIds.length ? focusedDriverIds : undefined,
    undefined,
    !!focusedDriverIds.length,
  );
  const focusedLocalityIds = focusedIdsOfType("locality");
  const focusedCorridorIds = focusedIdsOfType("corridor");
  const focusedMicroPocketIds = focusedIdsOfType("micropocket");
  // surroundings chips carry their elements inline (item.data) rather than
  // an id to fetch - every selected one's elements are plotted together
  const focusedSurroundingElements = focusedReferredLocations
    .filter((i) => i.type === "surroundings")
    .flatMap((i) => (i.data || []) as ISurroundingElement[]);
  // same for pricing chips - memoized since the map rebuilds its icons and
  // re-frames whenever this array changes. Two selected projects can share
  // comps, and the map keys its markers by project name.
  const focusedProjectsNearby = useMemo(() => {
    const byName = new Map<string, ReferredPricingComp>();
    focusedReferredLocations
      .filter((i) => i.type === "pricing")
      .flatMap((i) => (i.data || []) as ReferredPricingComp[])
      .filter((p) => !!p.sqftCost)
      .forEach((p) => byName.set(p.projectName, p));
    return Array.from(byName.values());
  }, [focusedReferredLocations]);

  // Default to the drivers relevant to the current results list; once any
  // chip is selected the map shows only the selected drivers (none if only
  // locality/corridor/micropocket chips are selected - those layers plot
  // their own thing via focusedLocalityIds/focusedCorridorIds/
  // focusedMicroPocketIds below, no reason to also clutter the map with
  // every result's drivers). Deselecting every chip falls back to the full
  // results-driven set again.
  const mapDisplayDrivers = !hasFocusedReferredLocations
    ? projectResultsDrivers
    : focusedDriverIds.length
    ? focusedDrivers
    : undefined;

  // Set by the "project-details" button on a project card (see
  // brick-chat-results.tsx) - swaps the chat panel for Brick360Inline and
  // switches the already-mounted map to that project's detail view instead
  // of the multi-project search-results view.
  const [selectedProject, setSelectedProject] = useState<ProjectResult | null>(
    null,
  );
  const { data: selectedLvnzyProject, isLoading: selectedLvnzyProjectLoading } =
    useFetchLvnzyProjectBySlug(
      selectedProject?.projectSlug || "",
      !!selectedProject?.projectSlug,
    );
  // The 360 report is for signed-in users only. A guest who picks a project
  // gets the sign-in popup instead, and the project opens once they've
  // signed in (see the effect below). While a stored user is still loading
  // it just waits - no popup for someone who's already signed in.
  const [pendingReportProject, setPendingReportProject] =
    useState<ProjectResult | null>(null);
  const handleSelectProject = (project: ProjectResult) => {
    if (!user?._id) {
      setPendingReportProject(project);
      if (!userLoading) openLoginPrompt();
      return;
    }
    setSelectedProject(project);
    setPillarMapConfig(null);
  };
  useEffect(() => {
    if (!user?._id || !pendingReportProject) return;
    setSelectedProject(pendingReportProject);
    setPillarMapConfig(null);
    setPendingReportProject(null);
  }, [user?._id, pendingReportProject]);
  // signed out with a report open - close it
  useEffect(() => {
    if (!userLoading && !user?._id) setSelectedProject(null);
  }, [userLoading, user?._id]);

  // /app/<projectRef>: open that project once pinned projects have loaded -
  // straight from the pinned list when it's already there, otherwise fetch
  // it by id/slug, open it, and save it to the user's default collection
  // (refetching the user re-derives the pinned list with it included).
  const handledProjectRefRef = useRef<string | undefined>(undefined);
  // Set once projectRef's project is opened (or found missing) - until then
  // the welcome message is held back so it doesn't flash before the
  // project opens. Guests never get projectRef handled, so they don't wait.
  const [resolvedProjectRef, setResolvedProjectRef] = useState<string>();
  const projectRefPending =
    !!projectRef &&
    resolvedProjectRef !== projectRef &&
    (userLoading || !!user?._id);
  // a guest on /app/<projectRef> gets the sign-in popup (once) - the effect
  // below opens the project as soon as they've signed in
  const projectRefPromptedRef = useRef(false);
  useEffect(() => {
    if (!projectRef || userLoading || user?._id) return;
    if (projectRefPromptedRef.current) return;
    projectRefPromptedRef.current = true;
    openLoginPrompt();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectRef, userLoading, user?._id]);
  useEffect(() => {
    if (!projectRef || !user?._id || pinnedProjectsLoading) return;
    if (handledProjectRefRef.current === projectRef) return;
    handledProjectRefRef.current = projectRef;

    const pinned = (pinnedProjectResults || []).find(
      (p) =>
        p.lvnzyProjectId === projectRef ||
        p.projectSlug === projectRef ||
        p.projectId === projectRef,
    );
    if (pinned) {
      handleSelectProject(pinned);
      setResolvedProjectRef(projectRef);
      return;
    }

    const openAndSaveProject = async () => {
      const project = await getLvnzyProjectDisplayCard(projectRef).catch(
        () => undefined,
      );
      setResolvedProjectRef(projectRef);
      if (!project) {
        messageApi.error("Project not found.");
        return;
      }
      handleSelectProject(project);

      if (!project.lvnzyProjectId) return;
      try {
        await updateUser.mutateAsync({
          userData: {
            savedLvnzyProjects: addProjectToDefaultCollection(
              user.savedLvnzyProjects,
              project.lvnzyProjectId,
            ),
          },
        });
        // same cache-bust BrickChatResults' save toggle does, so useUser
        // actually refetches rather than serving the localStorage copy
        const cached = safeStorage.getItem(LocalStorageKeys.user);
        if (cached) {
          const parsed = JSON.parse(cached);
          parsed.updated = new Date(0).toString();
          safeStorage.setItem(LocalStorageKeys.user, JSON.stringify(parsed));
        }
        refetchUser();
      } catch {
        // update failures are already toasted by useUpdateUserMutation
      }
    };

    void openAndSaveProject();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectRef, user?._id, pinnedProjectsLoading, pinnedProjectResults]);

  // Reported by Brick360Pillar (via Brick360Inline) when a data-point panel
  // is expanded/collapsed - narrows the primary map to just that pillar's
  // relevant drivers/surroundings/nearby-pricing instead of the whole
  // project's connectivity. See brick-map-chat.tsx.
  const [pillarMapConfig, setPillarMapConfig] =
    useState<PillarMapConfig | null>(null);

  // Keeps the conversation panel pinned to its latest content - new Q&A
  // pairs and in-flight streaming tokens land at the bottom of this list, so
  // scroll there whenever they change instead of requiring the user to
  // scroll down manually. Skipped entirely while a project is selected (its
  // Brick360Inline view shouldn't yank the panel to the bottom); closing it
  // re-runs this and scrolls back to the latest content. A new turn clears
  // the selection first (see handleSearch), so streaming still auto-scrolls.
  // Debounced because streamingSummary updates on every token - calling
  // scrollIntoView("smooth") that often restarts the animation each time and
  // looks like stutter rather than a scroll.
  const scrollBottomRef = useRef<HTMLDivElement | null>(null);
  const scrollDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (scrollDebounceRef.current) clearTimeout(scrollDebounceRef.current);
    if (selectedProject) return;
    // nothing asked yet - the landing is read from its top
    if (!chatHistory.length && !currentQuestion && !chatLoading) return;
    scrollDebounceRef.current = setTimeout(() => {
      scrollBottomRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "end",
      });
    }, 80);
    return () => {
      if (scrollDebounceRef.current) clearTimeout(scrollDebounceRef.current);
    };
  }, [
    chatHistory.length,
    currentQuestion,
    chatLoading,
    streamingSummary,
    selectedProject,
    selectedLvnzyProjectLoading,
    selectedLvnzyProject,
  ]);

  // When a project is selected, bring its Brick360Inline view's top into view
  // - first the loader while it loads, then the view once loaded. It renders
  // below the chat history, so without this the user may land mid-history or
  // at the view's bottom. The ref sits on whichever of the two is rendered.
  const brick360InlineTopRef = useRef<HTMLDivElement | null>(null);
  const brick360InlineShown =
    !!selectedProject &&
    (selectedLvnzyProjectLoading || !!selectedLvnzyProject);
  useEffect(() => {
    if (!brick360InlineShown) return;
    brick360InlineTopRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }, [
    brick360InlineShown,
    selectedLvnzyProjectLoading,
    selectedProject?.projectId,
  ]);

  const [shareModalOpen, setShareModalOpen] = useState(false);
  // which link the share dialog shows - none until one of its buttons is
  // clicked
  const [shareTarget, setShareTarget] = useState<"conversation" | "project">();
  const [conversationLink, setConversationLink] = useState<string>();
  // the open report's project, linked as /app/<slug> (opens it in the chat
  // page) - only while a report is open
  const shareProjectSlug = brick360InlineShown
    ? selectedProject?.projectSlug
    : undefined;
  const shareLink =
    shareTarget === "conversation"
      ? conversationLink
      : shareTarget === "project" && shareProjectSlug
      ? `${window.location.origin}/app/${encodeURIComponent(shareProjectSlug)}`
      : undefined;

  const initialQuestionFilledRef = useRef(false);

  // With threadPathBase, the open thread lives in the path
  // (/app/brickchat/<threadId>) - read from usePathname rather than the
  // route's params, so URL updates made via history.replaceState (see
  // syncThreadUrl) are picked up without a route change/remount.
  const pathThreadId =
    threadPathBase && pathname.startsWith(`${threadPathBase}/`)
      ? decodeURIComponent(
          pathname.slice(threadPathBase.length + 1).split("/")[0],
        ).trim()
      : undefined;
  const selectedThreadId = pathThreadId || undefined;
  const sharedBy = searchParams.get("sharedBy")?.trim() || undefined;
  // the thread in the URL the page was opened with - its first load is a
  // direct-link open (bkchat-thread-reopened's opened_via), later ones aren't
  const linkedThreadIdRef = useRef(selectedThreadId);
  const threadOpenedVia = (threadId: string) => {
    if (linkedThreadIdRef.current !== threadId) return "app";
    linkedThreadIdRef.current = undefined;
    return "link";
  };
  // Independent of PinnedProjectResults (always rendered above this, see
  // the JSX below) - shows whenever there's no conversation actually in
  // progress, regardless of whether a pinned/default project list exists.
  const isArchivedThread =
    !!archivedThreadId &&
    archivedThreadId === (activeThreadId || selectedThreadId);

  const isIdle =
    !selectedThreadId &&
    !activeThreadId &&
    !chatHistory.length &&
    !threadyHistoryLoading &&
    !chatLoading &&
    !selectedProject &&
    !projectRefPending;

  // Landing content (the advisor's collection description, else the generic
  // welcome) is shown every time the page is opened, but only for the chat
  // it opened with - once "New chat" is clicked (see handleNewChat), fresh
  // chats start blank and the pinned projects strip collapses. A count, not
  // a boolean, so every "New chat" click collapses the strip again.
  const [newChatCount, setNewChatCount] = useState(0);
  const newChatStarted = newChatCount > 0;
  const showLanding = isIdle && !newChatStarted;
  // the first saved collection's description, curated by the user's Brickfi
  // advisor from admin (markdown) - replaces the welcome content when set
  const collectionIntro = showLanding
    ? pinnedProjectsDescription?.trim() || undefined
    : undefined;
  // held back while the user loads, so it doesn't flash before the
  // collection description replaces it
  const showWelcome = showLanding && !collectionIntro && !userLoading;
  // centred loader in the chat panel whenever it would otherwise sit empty
  // waiting on the user lookup:
  // - the landing, for everyone - the welcome waits on it, guests included
  //   (their lookup fails, after retries, before the welcome shows)
  // - a stored user's details otherwise (e.g. a thread about to load) -
  //   but not over a thread's own history, which shows its own "Loading
  //   conversation..." state
  const userDetailsLoading =
    userLoading &&
    !threadyHistoryLoading &&
    !chatHistory.length &&
    ((showLanding && !collectionIntro) || !isGuest);

  // Fill the search box with initialQuestion once, only when landing fresh (no
  // thread selected/active/loading and no history yet).
  useEffect(() => {
    if (initialQuestionFilledRef.current) return;
    if (!initialQuestion || (!user?._id && !isGuest)) return;
    if (
      selectedThreadId ||
      activeThreadId ||
      chatHistory.length ||
      threadyHistoryLoading
    ) {
      return;
    }

    initialQuestionFilledRef.current = true;
    form.setFieldsValue({ question: initialQuestion });
  }, [
    initialQuestion,
    user?._id,
    isGuest,
    selectedThreadId,
    activeThreadId,
    chatHistory.length,
    threadyHistoryLoading,
    form,
  ]);

  // Points the URL at `${threadPathBase}/<threadId>` (or the bare base with no
  // thread). history.replaceState rather than router.replace: going from
  // /app/brickchat to /app/brickchat/<id> crosses into the [threadId] route
  // segment, and a router navigation would remount this component mid-
  // conversation - Next.js syncs replaceState into usePathname/
  // useSearchParams without one. No-op for embedded usages (no base).
  const syncThreadUrl = (
    threadId?: string,
    { dropParams = [] as string[] } = {},
  ) => {
    if (!threadPathBase) return;
    const params = new URLSearchParams(searchParams.toString());
    // ?q= has already been consumed as initialQuestion - drop it so it
    // doesn't linger in (or get shared via) the thread URL.
    params.delete("q");
    dropParams.forEach((p) => params.delete(p));

    const path = threadId
      ? `${threadPathBase}/${encodeURIComponent(threadId)}`
      : threadPathBase;
    const query = params.toString();
    window.history.replaceState(null, "", query ? `${path}?${query}` : path);
  };

  // The "Recent Chats" list itself now lives in the global sidebar drawer
  // (dashboard-layout.tsx), fetched via useFetchChatThreads - invalidate
  // that same query key here whenever this thread list could have changed,
  // so the drawer shows the new/updated thread next time it's opened.
  const refreshChatThreads = () => {
    if (!user?._id) return;
    queryClient.invalidateQueries({
      queryKey: [queryKeys.getChatThreads, user._id],
    });
  };

  // The thread "New chat" just left (see handleNewChat). Its id lingers in
  // the URL for a render after the reset (history.replaceState reaches
  // usePathname a render later), and with history now empty the effect
  // below would otherwise start re-loading that very thread.
  const leavingThreadIdRef = useRef<string | null>(null);

  useEffect(() => {
    // the URL has moved off the thread being left - stop ignoring it, so
    // it can still be reopened normally later (e.g. from the sidebar)
    if (
      leavingThreadIdRef.current &&
      selectedThreadId !== leavingThreadIdRef.current
    ) {
      leavingThreadIdRef.current = null;
    }

    if (!selectedThreadId || sharedBy) {
      return;
    }

    const guestEntry = readGuestEntry();
    let owner: { userId: string } | { guestId: string };
    if (user?._id) {
      if (claimingGuestThread || guestEntry?.threadId) return;
      owner = { userId: user._id };
    } else if (isGuest && guestEntry?.threadId === selectedThreadId) {
      owner = { guestId: guestEntry.guestId };
    } else {
      return;
    }

    if (selectedThreadId === leavingThreadIdRef.current) {
      return;
    }

    if (selectedThreadId === activeThreadId && chatHistory.length > 0) {
      return;
    }

    let cancelled = false;

    const loadThreadHistory = async () => {
      setThreadyHistoryLoading(true);

      try {
        const { history, archived } = await fetchThreadHistory(
          owner,
          selectedThreadId,
        );

        if (cancelled) {
          return;
        }

        setArchivedThreadId(archived ? selectedThreadId : null);

        captureAnalyticsEvent("bkchat-thread-reopened", {
          thread_id: selectedThreadId,
          opened_via: threadOpenedVia(selectedThreadId),
        });

        setChatHistory(history);
        setActiveThreadId(selectedThreadId);
        let lastIdx = -1;
        history.forEach((h, i) => {
          if (h.answer.projectsList && h.answer.projectsList.length) {
            setProjectResults(h.answer.projectsList);
            lastIdx = i;
          }
        });
        if (lastIdx >= 0) setMapResultsIndex(lastIdx);
        const lastAnswer = history[history.length - 1]?.answer;
        setFocusedReferredLocations(
          lastAnswer ? getDefaultReferredLocations(lastAnswer) : [],
        );
      } catch (error) {
        if (cancelled) {
          return;
        }

        console.error("Failed to load thread history:", error);
        messageApi.error("Failed to load thread history.");
        setActiveThreadId(undefined);
        setChatHistory([]);

        setThreadyHistoryLoading(false);
        syncThreadUrl();
      } finally {
        if (!cancelled) {
          setThreadyHistoryLoading(false);
        }
      }
    };

    void loadThreadHistory();

    return () => {
      cancelled = true;
      // a cancelled load never reaches its own finally-reset below, so clear
      // the "Loading conversation..." flag here - otherwise it sticks
      setThreadyHistoryLoading(false);
    };
  }, [
    activeThreadId,
    chatHistory.length,
    selectedThreadId,
    sharedBy,
    user?._id,
    isGuest,
    claimingGuestThread,
  ]);

  useEffect(() => {
    if (!user?._id) return;
    clearLoginPromptTimer();
    const guest = readGuestEntry();
    if (!guest?.threadId) return;

    setClaimingGuestThread(true);
    claimGuestThread(user._id, guest.guestId, guest.threadId)
      .catch((error) => {
        console.error("Failed to save guest thread:", error);
        messageApi.error("Couldn't save this conversation to your account.");
      })
      .finally(() => {
        writeGuestEntry(null);
        queryClient.removeQueries({
          queryKey: [queryKeys.brickchatGuestQueries],
        });
        refreshChatThreads();
        setLoginModalOpen(false);
        setClaimingGuestThread(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?._id]);

  // clone the thread into the current user and swap the URL to it.
  // Guests just get a read-only view; it's cloned once they log in.
  useEffect(() => {
    const viewAsGuest = !user?._id && isGuest;
    if ((!user?._id && !viewAsGuest) || !selectedThreadId || !sharedBy) {
      return;
    }

    let cancelled = false;

    const loadSharedThread = async () => {
      setThreadyHistoryLoading(true);

      try {
        const { history, threadId: newThreadId } = await openSharedThread(
          user?._id,
          sharedBy,
          selectedThreadId,
        );

        if (cancelled) {
          return;
        }

        setChatHistory(history);
        setSharedGuestPreview(viewAsGuest);

        // thread_id is the shared thread; a signed-in user gets their own
        // copy (new_thread_id)
        captureAnalyticsEvent("bkchat-thread-reopened", {
          thread_id: selectedThreadId,
          opened_via: "shared-link",
          ...(newThreadId ? { new_thread_id: newThreadId } : {}),
        });

        if (viewAsGuest) {
          // keep sharedBy in the URL so logging in clones it
          setThreadyHistoryLoading(false);
          scheduleLoginPrompt();
          return;
        }

        if (newThreadId) {
          setActiveThreadId(newThreadId);
        }

        let lastIdx = -1;
        history.forEach((h, i) => {
          if (h.answer.projectsList && h.answer.projectsList.length) {
            setProjectResults(h.answer.projectsList);
            lastIdx = i;
          }
        });
        if (lastIdx >= 0) setMapResultsIndex(lastIdx);
        const lastAnswer = history[history.length - 1]?.answer;
        setFocusedReferredLocations(
          lastAnswer ? getDefaultReferredLocations(lastAnswer) : [],
        );

        refreshChatThreads();

        setThreadyHistoryLoading(false);

        // Drop sharedBy and point the URL at the user's own thread copy.
        syncThreadUrl(newThreadId, { dropParams: ["sharedBy"] });
      } catch (error) {
        if (cancelled) {
          return;
        }

        console.error("Failed to open shared thread:", error);
        messageApi.error("This conversation is not available.");
        setActiveThreadId(undefined);
        setChatHistory([]);

        setThreadyHistoryLoading(false);
        syncThreadUrl(undefined, { dropParams: ["sharedBy"] });
      } finally {
        if (!cancelled) {
          setThreadyHistoryLoading(false);
        }
      }
    };

    void loadSharedThread();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?._id, isGuest, selectedThreadId, sharedBy]);

  const handleSearch = async (values: { question: string }) => {
    const question = values.question?.trim();

    if (!question || !question.length) {
      messageApi.warning("Please enter something");
      return;
    }

    if (claimingGuestThread || isArchivedThread) return;

    if (signInRequired) {
      openLoginPrompt();
      return;
    }

    if (!user?._id && !isGuest) {
      messageApi.info("Loading your account, please try again in a moment.");
      return;
    }

    // guests only get a few free queries, none of them in a shared chat
    if (isGuest && (sharedGuestPreview || guestQueriesUsedUp)) {
      openLoginPrompt();
      return;
    }
    const guestId = isGuest ? getOrCreateGuestId() : undefined;

    setCurrentQuestion(question);
    setChatLoading(true);
    setSteps([]);
    setStreamingSummary(undefined);
    form.resetFields();
    // captured before the reset below - sent with this turn so the planner
    // can resolve "this project"/"it" to whatever was open (see planner.js's
    // "Project open in the user's view")
    const openProjectName = selectedProject?.projectName;
    // a new turn moves the conversation on - close any open 360 view (same
    // reset as Brick360Inline's own onClose) so the new answer isn't hidden
    // behind it and the map goes back to the results
    setSelectedProject(null);
    setPillarMapConfig(null);

    const runStartedAt = Date.now();
    // the answer as shown on the stream's "answer" event, before its next
    // step (follow-up or offering) arrives with "final"
    let shownAnswer: ExploreAnswer | undefined;
    // set when the stream went quiet for CLIENT_STREAM_IDLE_MS - ": ping"
    // keep-alives don't count
    let stalled = false;
    let idleTimer: ReturnType<typeof setTimeout> | undefined;

    try {
      // "New chat" aborts this (see handleNewChat), so a reply still
      // streaming can't land in the fresh conversation afterwards
      searchAbortRef.current?.abort();
      const abortController = new AbortController();
      searchAbortRef.current = abortController;
      const resetIdleTimer = () => {
        clearTimeout(idleTimer);
        idleTimer = setTimeout(() => {
          stalled = true;
          abortController.abort();
        }, CLIENT_STREAM_IDLE_MS);
      };
      resetIdleTimer();
      const res = await fetch(`${baseApiUrl}ai/explore-projects/stream`, {
        signal: abortController.signal,
        method: "POST",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey || "",
        },
        body: JSON.stringify({
          query: question,
          limit: 10,
          ...(guestId ? { guestId } : { userId: user?._id }),
          threadId: activeThreadId,
          // null when nothing's open, so the backend clears last turn's
          selectedProject: openProjectName || null,
          // always sent, every turn - the planner resolves a project
          // reference against these only when it's confident the user
          // means their saved/pinned set (see planner.js's "User's saved/
          // pinned projects" prompt section), not as a default pool.
          ...(pinnedProjectResults?.length
            ? {
                userPinnedProjects: pinnedProjectResults.map(
                  (p) => p.projectName,
                ),
              }
            : {}),
          // a signed-in user's first query is an ad conversion
          ...(guestId ? {} : { attribution: getAttribution() }),
        }),
      });

      if (res.status === 401) {
        const json = await res.json().catch(() => null);
        if (json?.requiresLogin) {
          // put the question back so it's there after they sign in
          form.setFieldsValue({ question });
          refreshGuestQueries();
          openLoginPrompt();
          return;
        }
      }

      // archived while open
      if (res.status === 410) {
        const json = await res.json().catch(() => null);
        if (json?.archived && activeThreadId) {
          setArchivedThreadId(activeThreadId);
          return;
        }
      }

      if (!res.ok || !res.body)
        throw new Error(`explore-projects ${res.status}`);

      // parse SSE events: status/token while the agent runs, final at the end
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let answer: ExploreAnswer | undefined;
      let resolvedThreadId: string | undefined;
      let streamedText = "";

      let stepList: TimelineStep[] = [];

      const upsertStep = (incoming: {
        id: string;
        label?: string;
        detail?: string;
        status: "active" | "done" | "failed";
      }) => {
        const i = stepList.findIndex((s) => s.id === incoming.id);
        if (i === -1) {
          if (incoming.status !== "active") return;
          stepList = [
            ...stepList,
            {
              id: incoming.id,
              label: incoming.label || incoming.id,
              detail: incoming.detail,
              status: incoming.status,
              startedAt: Date.now(),
            },
          ];
        } else {
          stepList = [...stepList];
          stepList[i] = {
            ...stepList[i],
            label: incoming.label ?? stepList[i].label,
            detail: incoming.detail ?? stepList[i].detail,
            status: incoming.status,
            endedAt:
              incoming.status === "done"
                ? stepList[i].endedAt ?? Date.now()
                : stepList[i].endedAt,
          };
        }
        setSteps(stepList);
      };

      // puts the answer in the chat - on the "answer" event, so the cards
      // don't wait for postSynthesize's next step (or on "final" when no
      // "answer" event came)
      const showAnswer = (shown: ExploreAnswer) => {
        shownAnswer = shown;
        if (shown.projectsList && shown.projectsList.length) {
          setProjectResults(shown.projectsList);
          setMapResultsIndex(chatHistory.length);
        }
        setFocusedReferredLocations(getDefaultReferredLocations(shown));

        const completedSteps = stepList.map((s) =>
          s.status === "active"
            ? {
                ...s,
                status: "done" as const,
                endedAt: s.endedAt ?? Date.now(),
              }
            : s,
        );
        setChatHistory((prev) => [
          ...prev,
          {
            question,
            answer: shown,
            steps: completedSteps,
            durationMs: Date.now() - runStartedAt,
          },
        ]);
        // the in-progress block (question, timeline, streamed text) is now
        // the chat entry above; chatLoading stays on until "final"
        setCurrentQuestion(undefined);
        setSteps([]);
        setStreamingSummary(undefined);
      };

      const handleEvent = (raw: string) => {
        if (!raw.startsWith("data: ")) return;
        let event;
        try {
          event = JSON.parse(raw.slice(6));
        } catch {
          return;
        }
        resetIdleTimer();
        if (event.type === "step") {
          upsertStep(event);
        } else if (event.type === "status") {
          stepList = stepList.map((s) =>
            s.status === "active"
              ? { ...s, status: "done" as const, endedAt: Date.now() }
              : s,
          );
          upsertStep({
            id: event.node || event.message,
            label: event.message,
            status: "active",
          });
        } else if (event.type === "conversion") {
          // the user's first query - see trackFirstQuery in the backend
          trackPixelConversion(event.conversion);
        } else if (event.type === "token") {
          streamedText += event.content;
          setStreamingSummary(streamedText);
        } else if (event.type === "answer") {
          if (!shownAnswer) {
            showAnswer(event.payload as ExploreAnswer);
            // its follow-up/offering comes with "final" - "Thinking..."
            // under it until then
            setNextStepPendingFor(event.payload as ExploreAnswer);
          }
        } else if (event.type === "final") {
          answer = event.payload as ExploreAnswer;
          resolvedThreadId = event.meta?.threadId;
          if (guestId && event.meta?.guestQueries) {
            queryClient.setQueryData<GuestQueries>(
              [queryKeys.brickchatGuestQueries],
              event.meta.guestQueries,
            );
          }
        } else if (event.type === "error") {
          throw new Error(event.error || "stream error");
        }
      };

      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let idx;
        while ((idx = buffer.indexOf("\n\n")) !== -1) {
          handleEvent(buffer.slice(0, idx));
          buffer = buffer.slice(idx + 2);
        }
      }

      // an answer already shown still counts if "final" never came - it
      // just goes without its next step
      const finalAnswer: ExploreAnswer | undefined = answer ?? shownAnswer;
      if (!finalAnswer) throw new Error("stream ended without a result");

      if (!shownAnswer) {
        showAnswer(finalAnswer);
      } else if (finalAnswer !== shownAnswer) {
        // the shown answer's entry gets the final one - the same answer
        // plus its follow-up or offering
        const early = shownAnswer;
        setChatHistory((prev) =>
          prev.map((m) =>
            m.answer === early ? { ...m, answer: finalAnswer } : m,
          ),
        );
      }

      // sent once answered, so a new conversation's first question carries
      // the thread id it was just given
      captureAnalyticsEvent("bkchat-query-asked", {
        thread_id: resolvedThreadId || activeThreadId || null,
        query: question,
        is_new_thread: !activeThreadId,
        status: "answered",
      });

      if (!activeThreadId && resolvedThreadId) {
        setActiveThreadId(resolvedThreadId);
        syncThreadUrl(resolvedThreadId);
      }

      if (guestId && resolvedThreadId) {
        writeGuestEntry({ guestId, threadId: resolvedThreadId });
      }

      refreshChatThreads();
    } catch (error) {
      // a failed query isn't counted - a moment later, so the backend has
      // given it back
      if (guestId) setTimeout(refreshGuestQueries, 1000);
      // aborted by "New chat" - expected, not a failure to report (an idle
      // abort sets `stalled` and is reported below)
      if ((error as any)?.name === "AbortError" && !stalled) return;
      // failed after the answer was shown (while picking its next step) -
      // the user has their answer, so no failure toast
      if (shownAnswer) {
        console.error("Search error after the answer was shown:", error);
        return;
      }
      captureAnalyticsEvent("bkchat-query-asked", {
        thread_id: activeThreadId || null,
        query: question,
        is_new_thread: !activeThreadId,
        status: stalled ? "timed_out" : "failed",
      });
      console.error("Search error:", error);
      messageApi.error(
        stalled
          ? "That's taking longer than it should. Please try again."
          : "Oops! Encountered an error. Please try again.",
      );
    } finally {
      clearTimeout(idleTimer);
      setCurrentQuestion(undefined);
      setChatLoading(false);
      setNextStepPendingFor(null);
      setSteps([]);
      setStreamingSummary(undefined);
    }
  };

  // in-flight /explore-projects/stream request, if any (see handleSearch)
  const searchAbortRef = useRef<AbortController | null>(null);

  // Starts a fresh conversation in place (no page reload): stops any reply
  // still streaming, clears the thread and everything shown for it (history,
  // streaming state, open 360 view, map focus/results, search box), and
  // points the URL back at the bare chat path. Pinned projects are kept.
  const handleNewChat = () => {
    searchAbortRef.current?.abort();
    searchAbortRef.current = null;
    // don't let the history effect re-load the thread being left while its
    // id is still in the URL (see leavingThreadIdRef)
    leavingThreadIdRef.current = selectedThreadId || activeThreadId || null;

    setActiveThreadId(undefined);
    setChatHistory([]);
    setCurrentQuestion(undefined);
    setChatLoading(false);
    setNextStepPendingFor(null);
    setSteps([]);
    setStreamingSummary(undefined);
    setThreadyHistoryLoading(false);

    setSelectedProject(null);
    setPillarMapConfig(null);
    setFocusedReferredLocations([]);
    setFocusedProjectId(null);
    setMapResultsIndex(undefined);
    setProjectResults(undefined);

    setSharedGuestPreview(false);
    setNewChatCount((n) => n + 1);

    form.resetFields();
    syncThreadUrl(undefined, { dropParams: ["sharedBy"] });
  };

  const handleOpenShare = () => {
    setShareTarget(undefined);
    setConversationLink(undefined);
    setShareModalOpen(true);
  };

  const handleShareConversation = async () => {
    const threadId = activeThreadId || selectedThreadId;
    if (!threadId || !user?._id) {
      return;
    }

    setShareTarget("conversation");
    if (conversationLink) return;

    try {
      await shareThread(user._id, threadId);
      // always the standalone chat page, even when shared from an embedded
      // usage - that's the only place a thread can be opened from a link
      const link = `${
        window.location.origin
      }/app/brickchat/${encodeURIComponent(threadId)}?sharedBy=${user._id}`;
      setConversationLink(link);
    } catch (error) {
      console.error("Failed to prepare share link:", error);
      messageApi.error("Failed to create share link. Please try again.");
      // back to no link, unless the project's was picked meanwhile
      setShareTarget((target) =>
        target === "conversation" ? undefined : target,
      );
    }
  };

  const handleCopyShareLink = async () => {
    if (!shareLink) {
      return;
    }

    try {
      await navigator.clipboard.writeText(shareLink);
      messageApi.success("Link copied to clipboard");
    } catch {
      messageApi.error("Couldn't copy. Please copy the link manually.");
    }
  };

  // --- Brickfi offerings (see offerings/) ---

  // the CTA flow open in its dialog, if any
  const [activeOfferingFlow, setActiveOfferingFlow] =
    useState<ActiveOfferingFlow | null>(null);

  // each time the offering dialog opens (from an answer's CTA or the
  // header's Expert Help)
  useEffect(() => {
    if (!activeOfferingFlow) return;
    captureAnalyticsEvent("bkchat-offering-opened", {
      offering: activeOfferingFlow.offering.key,
      cta: activeOfferingFlow.cta.ctaId,
      thread_id: activeThreadId || selectedThreadId || null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeOfferingFlow]);
  // Expert Help, opened from the header rather than an answer's CTA - no
  // turnId or offeringContext, it isn't tied to an answer
  const expertHelpCta = useOfferingCtaForFlow("brkfi-expert");

  // ?reachout=request|callback opens Expert Help straight away, with that
  // option shown first and selected - once per page load, as soon as the
  // offering is loaded. The param is then dropped from the URL so a refresh
  // or a shared thread link doesn't reopen it.
  const reachoutParam = searchParams.get("reachout")?.trim().toLowerCase();
  const reachoutHandled = useRef(false);
  useEffect(() => {
    if (reachoutHandled.current || !expertHelpCta) return;
    if (reachoutParam !== "request" && reachoutParam !== "callback") return;
    reachoutHandled.current = true;
    // a signed-out visitor landing straight on this link hasn't chatted yet,
    // so has no guest id - the ticket needs one as its owner (the flow asks
    // for their mobile as its contact, see MobileField)
    if (!user?._id && !hasStoredUser()) getOrCreateGuestId();
    setActiveOfferingFlow({
      ...expertHelpCta,
      preferredRequestOption: reachoutParam === "callback" ? "call" : "task",
    });
    const params = new URLSearchParams(window.location.search);
    params.delete("reachout");
    const query = params.toString();
    window.history.replaceState(
      null,
      "",
      query ? `${window.location.pathname}?${query}` : window.location.pathname,
    );
  }, [expertHelpCta, reachoutParam]);

  // what a flow can prefill from: projects in this conversation (the open
  // one, then the latest answers' cards first, then saved ones) and the
  // signed-in user's contact
  const offeringFlowContext = useMemo<OfferingFlowContext>(() => {
    const seen = new Set<string>();
    const projects: OfferingFlowContext["projects"] = [];
    const add = (p?: { projectId: string; projectName: string } | null) => {
      if (!p?.projectId || !p.projectName || seen.has(p.projectId)) return;
      seen.add(p.projectId);
      projects.push({ projectId: p.projectId, projectName: p.projectName });
    };
    add(selectedProject);
    [...chatHistory]
      .reverse()
      .forEach((m) => (m.answer.projectsList || []).forEach(add));
    (pinnedProjectResults || []).forEach(add);
    return {
      projects,
      mobile: user?.mobile || undefined,
      countryCode: user?.countryCode || undefined,
      name: user?.name || undefined,
    };
  }, [selectedProject, chatHistory, pinnedProjectResults, user]);

  // a ticket is created for the thread's owner - the signed-in user, or the
  // guest who started it
  const offeringTicketOwner = user?._id
    ? { userId: user._id }
    : { guestId: readGuestEntry()?.guestId };

  // this thread's requests with their live status, and the latest one per
  // offering - shown as a card in place of that offering's CTA buttons (see
  // OfferingCtaButtons)
  const offeringThreadId = activeThreadId || selectedThreadId;
  const threadTickets = useThreadTickets(offeringTicketOwner, offeringThreadId);
  const offeringTicketsByKey = useMemo(() => {
    const byKey: Record<string, OfferingTicket> = {};
    // oldest first, so the latest request per offering wins
    (threadTickets || []).forEach((t) => (byKey[t.offeringKey] = t));
    return byKey;
  }, [threadTickets]);

  // requests the Brickfi team has replied to in this thread - their card
  // shows above the reply, so it isn't repeated where the request was raised
  const repliedTicketIds = useMemo(
    () =>
      new Set(
        chatHistory.flatMap(
          (m) => m.answer.ticketUpdates?.map((u) => u.ticketId) || [],
        ),
      ),
    [chatHistory],
  );

  // show the new request straight away - its card replaces the buttons it
  // was raised from
  const handleOfferingSubmitted = (ticket: OfferingTicket) => {
    // a request raised before there's a thread has no thread's list to join
    if (!offeringThreadId) return;
    queryClient.setQueryData<OfferingTicket[]>(
      threadTicketsQueryKey(offeringThreadId),
      (prev) => [...(prev || []), ticket],
    );
  };

  const renderImages = (imagesGroups?: ExploreImagesGroup[]) => {
    const items = (imagesGroups || []).flatMap((group) =>
      group.images.map((image) => ({
        ...image,
        caption: `${image.caption ? image.caption + ", " : ""}${
          group.projectName
        }`,
      })),
    );

    if (!items.length) {
      return null;
    }

    return (
      <Image.PreviewGroup>
        <Flex
          className={styles.scrollContainer}
          gap={12}
          style={{ marginTop: 8 }}
        >
          {items.map((image, index) => (
            <Flex
              key={`${image.url}-${index}`}
              vertical
              gap={4}
              style={{
                width: 160,
                flexShrink: 0,
              }}
            >
              <Image
                src={image.url}
                alt={image.caption || ""}
                width={160}
                height={120}
                style={{
                  objectFit: "cover",
                  borderRadius: 12,
                  border: `1px solid ${COLORS.borderColor}`,
                }}
              />
              {image.caption ? (
                <Typography.Text
                  ellipsis
                  style={{
                    fontSize: FONT_SIZE.NOTE,
                    color: COLORS.textColorLight,
                  }}
                >
                  {image.caption}
                </Typography.Text>
              ) : null}
            </Flex>
          ))}
        </Flex>
      </Image.PreviewGroup>
    );
  };

  const renderQuestion = (question: string) => (
    <Flex>
      <Typography.Text
        style={{
          color: "white",
          fontSize: FONT_SIZE.HEADING_4 * (isMobile ? 1.15 : 1),
          backgroundColor: COLORS.textColorDark,
          borderRadius: 16,
          padding: "4px 12px",
          maxWidth: 575,
          lineHeight: "130%",
        }}
      >
        {question}
      </Typography.Text>
    </Flex>
  );

  return (
    <Flex
      vertical={isMobile}
      className={styles.chatLayout}
      style={{
        width: "100%",
        maxWidth: 2000,
        // fill the dashboard layout's content area (already sized below the header)
        height: "100%",
        // mobile: no side padding here - the search form and chat panel
        // below carry their own 8px gutter instead, so everything (including
        // the inline Brick360 view) gets an even 8px on both sides
        padding: isMobile ? "8px 0" : 8,
        overflowY: "scroll",
      }}
    >
      {messageContextHolder}
      <Flex
        vertical
        className={styles.chatColumn}
        style={{
          margin: "0 auto",
          position: "relative",
          paddingBottom: 100,
          width: isMobile ? "100%" : "56.5%",
          height: "100%",
        }}
      >
        {/* Primary Search Input */}
        {!showMobileMap ? (
          <Form
            form={form}
            onFinish={handleSearch}
            className={styles.chatSearchForm}
            style={{
              marginTop: 8,
              position: "absolute",
              bottom: 8,
              width: "100%",
              padding: isMobile ? "0 8px" : undefined,
              boxSizing: "border-box",
              backgroundColor: "white",
              // just enough to sit above the scrollable chat list behind
              // it - antd Modal's own mask/dialog default to zIndex 1000,
              // so anything >= that renders on top of a modal's backdrop
              zIndex: 2,
            }}
          >
            <Flex justify="flex-end" style={{ marginBottom: 2 }}>
              {/* hidden until the user query settles, so it doesn't flash
                for a signed-in user whose profile is still loading */}
              {isGuest && !userLoading && (
                <Button
                  size="small"
                  type="text"
                  style={{
                    alignSelf: "center",
                    color: COLORS.primaryColor,
                    fontSize: FONT_SIZE.SUB_TEXT,
                    fontWeight: 500,
                  }}
                  icon={
                    <DynamicReactIcon
                      iconName="FaUserAstronaut"
                      iconSet="fa6"
                      color={COLORS.primaryColor}
                      size={12}
                    />
                  }
                  onClick={openLoginPrompt}
                >
                  {guestQueriesUsedUp || sharedGuestPreview
                    ? "Sign In To Continue"
                    : "Sign In"}
                </Button>
              )}
              {isGuest && !userLoading && (
                <Typography.Text
                  style={{
                    alignSelf: "center",
                    // pushes it and Sign In to the left edge, the rest stay
                    // right-aligned
                    marginRight: "auto",
                    fontSize: FONT_SIZE.SUB_TEXT,
                    color: COLORS.textColorMedium,
                  }}
                >
                  {guestQueries && !signInRequired && !sharedGuestPreview
                    ? `${guestQueries.left}/${guestQueries.limit} free queries left`
                    : null}
                </Typography.Text>
              )}
              {/* signed-in users only (so never alongside Sign In above).
                Works with or without a thread - without one, the reply goes
                out by WhatsApp and email (see sendClosedTicketDirectly) */}
              {expertHelpCta && user?._id && (
                <Flex
                  align="center"
                  gap={6}
                  // pushes it to the left edge, the rest stay right-aligned
                  style={{ marginRight: "auto", marginTop: 4 }}
                >
                  <Tooltip title={expertHelpCta.offering.title}>
                    <Button
                      type="text"
                      style={{
                        height: 24,
                        width: 24,
                        lineHeight: 1,
                        backgroundColor: COLORS.textColorDark,
                      }}
                      icon={
                        <DynamicReactIcon
                          iconName="GiAstronautHelmet"
                          iconSet="gi"
                          color={"white"}
                          size={16}
                        />
                      }
                      onClick={() => setActiveOfferingFlow(expertHelpCta)}
                    />
                  </Tooltip>
                </Flex>
              )}

              <BrickchatFeedback
                threadId={activeThreadId || selectedThreadId}
                userId={user?._id}
              />
              {user?._id && (activeThreadId || selectedThreadId) && (
                <BookmarkThreadButton
                  threadId={(activeThreadId || selectedThreadId) as string}
                  userId={user._id}
                />
              )}
              {/* guests can't share - sharing a thread needs a user id */}
              {user?._id && (activeThreadId || selectedThreadId) && (
                <Tooltip title="Share">
                  <Button
                    type="text"
                    style={{
                      padding: "8px 0",
                      height: "auto",
                      width: 32,
                      lineHeight: 1,
                    }}
                    icon={
                      <DynamicReactIcon
                        iconName="IoIosShareAlt"
                        iconSet="io"
                        color={COLORS.textColorMedium}
                        size={18}
                      />
                    }
                    onClick={handleOpenShare}
                  />
                </Tooltip>
              )}
              {isAdmin && (activeThreadId || selectedThreadId) && (
                <ThreadLinksButton
                  threadId={(activeThreadId || selectedThreadId) as string}
                />
              )}
              <Tooltip title="New chat">
                <Button
                  type="text"
                  style={{
                    padding: "8px 0",
                    height: "auto",
                    width: 32,
                    lineHeight: 1,
                  }}
                  icon={
                    <DynamicReactIcon
                      iconName="RiChatAiFill"
                      iconSet="ri"
                      color={COLORS.textColorMedium}
                      size={16}
                    />
                  }
                  onClick={handleNewChat}
                />
              </Tooltip>
            </Flex>
            {isArchivedThread ? (
              <Flex
                align="center"
                gap={8}
                style={{
                  marginBottom: 24,
                  marginTop: 24,
                  paddingTop: 16,
                  borderTop: `1px solid ${COLORS.borderColor}`,
                }}
                vertical
              >
                <Typography.Text
                  style={{
                    fontSize: FONT_SIZE.PARA,
                    color: COLORS.textColorMedium,
                  }}
                >
                  This conversation is archived and can no longer be continued.
                </Typography.Text>
                <Button
                  size="small"
                  onClick={handleNewChat}
                  style={{ fontSize: FONT_SIZE.HEADING_4 }}
                >
                  Start a New Chat
                </Button>
              </Flex>
            ) : (
              <div style={{ position: "relative" }}>
                <Form.Item name="question" style={{ marginBottom: 0 }}>
                  <Input.TextArea
                    placeholder={
                      isArchivedThread
                        ? "Start a new chat to ask more"
                        : selectedProject && selectedLvnzyProject
                        ? "Ask anything about this project or compare it with others."
                        : "Enter what you are looking for"
                    }
                    autoSize={{ minRows: 1, maxRows: 2 }}
                    disabled={
                      signInRequired ||
                      chatLoading ||
                      threadyHistoryLoading ||
                      claimingGuestThread ||
                      isArchivedThread
                    }
                    style={{
                      boxShadow: "0 0 8px rgba(41, 181, 232, 0.3)",
                      // 50px tall on one row, with room for the send button
                      padding: "12px 48px 12px 16px",
                      lineHeight: "24px",
                      resize: "none",
                      backgroundColor: "white",
                      border: "1px solid",
                      borderColor: COLORS.borderColorMedium,
                      borderRadius: 16,
                      fontSize: FONT_SIZE.HEADING_4,
                    }}
                    // Enter sends, Shift+Enter starts a new line
                    onPressEnter={(e) => {
                      if (e.shiftKey) return;
                      e.preventDefault();
                      form.submit();
                    }}
                  />
                </Form.Item>
                <SendButton
                  form={form}
                  disabled={
                    signInRequired ||
                    chatLoading ||
                    threadyHistoryLoading ||
                    claimingGuestThread ||
                    isArchivedThread
                  }
                />
              </div>
            )}
          </Form>
        ) : null}
        <Flex
          vertical
          gap={24}
          className={styles.chatList}
          style={{
            height: "100%",
            overflowY: "scroll",
            scrollbarWidth: "none",
            padding: isMobile ? "0 8px" : "0 8px 0 0",
          }}
        >
          {/* a stored user's details are still loading - everything below
              (pinned projects, the collection description, the welcome)
              waits on them, so the panel would otherwise sit empty */}
          {userDetailsLoading ? (
            <Flex align="center" justify="center" style={{ flex: 1 }}>
              <Loader />
            </Flex>
          ) : null}
          {/* At the top for logged-in users, independent of showWelcome below -
            the component itself renders a placeholder when there's nothing to
            show. */}
          {user?._id && (
            <PinnedProjectResults
              results={pinnedProjectResults || []}
              isLoading={pinnedProjectsLoading}
              onLocateProject={handleLocateProject}
              onSelectProject={handleSelectProject}
              selectedProjectId={selectedProject?.projectId}
              collapseOnSelect={true}
              collapseSignal={newChatCount}
            />
          )}
          {collectionIntro || showWelcome ? (
            <BrickchatLanding
              collectionIntro={collectionIntro}
              disabled={chatLoading}
              // nothing to click while ?asksignin=true is waiting on a
              // sign-in - every query is blocked until then
              hideQueries={signInRequired}
              onAsk={(query) => {
                form.setFieldsValue({ question: query });
                form.submit();
              }}
              onNewChat={
                activeThreadId || selectedThreadId ? handleNewChat : undefined
              }
            />
          ) : projectRefPending && !selectedProject && !userDetailsLoading ? (
            // 40% smaller than the default Loader
            <Loader height={75} style={{ transform: "scale(0.6)" }} />
          ) : null}
          {/* landing only - not once a chat is open or a new one started */}
          {user?._id && showLanding && <PinnedThreads userId={user._id} />}

          {threadyHistoryLoading && !chatHistory.length ? (
            <Flex align="center" gap={12}>
              <Spin size="small" />
              <Typography.Text type="secondary">
                Loading conversation...
              </Typography.Text>
            </Flex>
          ) : null}

          <Flex vertical gap={24} style={{ marginBottom: 24, width: "100%" }}>
            {chatHistory.map((messageItem, index) =>
              messageItem.answer
                .offeringTicket ? // an old "[Submitted: ...]" request record the backend used
              // to add to the thread - the request now shows as a card
              // where its offering's buttons were, so this isn't shown
              null : (
                <Flex
                  key={`${messageItem.question}-${index}`}
                  vertical
                  gap={12}
                >
                  {/* no question on a message posted outside a turn (ticket
                  status updates) */}
                  {messageItem.question
                    ? renderQuestion(messageItem.question)
                    : null}

                  <Flex
                    vertical
                    style={{
                      borderBottom: `${
                        index !== chatHistory.length - 1 ? 1 : 0
                      }px solid ${COLORS.borderColor}`,
                      paddingBottom: 24,
                      marginBottom: 16,
                    }}
                  >
                    {/* a reply to a request - its card above the answer, with
                    the live ticket (status, details) when the thread has it */}
                    {messageItem.answer.ticketUpdates?.length ? (
                      <Flex vertical gap={8} style={{ marginBottom: 8 }}>
                        {messageItem.answer.ticketUpdates.map((update) => {
                          const liveTicket = threadTickets?.find(
                            (t) => t.ticketId === update.ticketId,
                          );
                          // the user's original request, shown like any question
                          const ticketQuery = liveTicket?.query?.trim();
                          return (
                            <Flex key={update.ticketId} vertical gap={12}>
                              <OfferingTicketCard
                                ticket={{
                                  ...update,
                                  status: liveTicket?.status || update.status,
                                }}
                                details={liveTicket}
                              />
                              {ticketQuery ? renderQuestion(ticketQuery) : null}
                            </Flex>
                          );
                        })}
                      </Flex>
                    ) : null}

                    {messageItem.steps?.length ? (
                      <ChatTimeline
                        steps={messageItem.steps}
                        running={false}
                        totalMs={messageItem.durationMs}
                      />
                    ) : null}

                    <Flex vertical gap={4} style={{ marginTop: 8 }}>
                      {/* {!messageItem.answer.directAnswer &&
                    !!messageItem.answer.projectsList.length ? (
                      <Typography.Text
                        style={{
                          fontSize: FONT_SIZE.SUB_TEXT,
                          color: COLORS.textColorLight,
                        }}
                      >
                        Found {messageItem.answer.projectsList.length} matching
                        project
                        {messageItem.answer.projectsList.length !== 1
                          ? "s"
                          : ""}
                      </Typography.Text>
                    ) : null} */}

                      {renderImages(messageItem.answer.images)}

                      {/* earlier turns clamp to 300px behind "See more" so
                      the thread stays scannable; the latest turn always
                      shows in full */}
                      <CollapsibleAnswer
                        collapsible={index < chatHistory.length - 1}
                      >
                        <Markdown
                          className="bkchat-summary"
                          remarkPlugins={[remarkGfm]}
                          components={{
                            p: ({ children }) => (
                              <Typography.Text
                                style={{
                                  // size comes from .bkchat-summary (globals.scss)
                                  fontSize: "inherit",
                                  fontWeight: 400,
                                  marginBottom: 16,
                                  display: "block",
                                  maxWidth: 850,
                                }}
                              >
                                {children}
                              </Typography.Text>
                            ),
                            a: ({ href, children }) => {
                              if (!href?.startsWith(LOCATION_REF_HREF_PREFIX)) {
                                return <a href={href}>{children}</a>;
                              }
                              const id = href.slice(
                                LOCATION_REF_HREF_PREFIX.length,
                              );
                              // reuse the chip row's item (same key, so
                              // selection highlights both); an id the answer
                              // didn't list is treated as a driver - the chip
                              // looks up its name, or renders nothing
                              const item = getReferredLocationItems(
                                messageItem.answer,
                              ).find((i) => i.id === id) || {
                                key: `driver:${id}`,
                                id,
                                type: "driver" as const,
                              };
                              return (
                                <ReferredLocationChips
                                  inline
                                  iconOnly
                                  items={[item]}
                                  selectedKeys={focusedReferredLocationKeys}
                                  onToggle={handleToggleReferredLocation}
                                />
                              );
                            },
                          }}
                        >
                          {linkLocationRefs(messageItem.answer.summary)}
                        </Markdown>
                      </CollapsibleAnswer>

                      {(() => {
                        const referredLocationItems = getReferredLocationItems(
                          messageItem.answer,
                        );
                        // "See All Projects" (or the project's name, when
                        // there's only one) leads the row - plots this answer's
                        // project list (not a referred location, so handled here
                        // rather than in getReferredLocationItems)
                        const projectsList = messageItem.answer.projectsList;
                        const projectsItem: ReferredLocationChipItem | null =
                          projectsList?.length
                            ? {
                                key: ALL_PROJECTS_CHIP_KEY,
                                id: ALL_PROJECTS_CHIP_KEY,
                                type: "project",
                                name:
                                  (projectsList.length === 1 &&
                                    projectsList[0].projectName) ||
                                  "See All Projects",
                                keepLabelCase: true,
                              }
                            : null;
                        const chipItems = projectsItem
                          ? [projectsItem, ...referredLocationItems]
                          : referredLocationItems;
                        if (!chipItems.length) return null;
                        const hasFocusable = referredLocationItems.some(
                          (i) => !!i.id,
                        );
                        // the map always plots the active list's projects, so
                        // this stays selected alongside any location chips
                        // focused on top of it
                        const projectsSelected = mapResultsIndex === index;
                        const handleShowAllProjects = () => {
                          if (isMobile) setShowMobileMap(true);
                          setMapResultsIndex(index);
                          // a fresh array reference even when re-selecting the
                          // same list (e.g. after wandering off to a
                          // driver/locality focus) - MapCenterer's re-centering
                          // effect only re-fires when its `projects` dependency
                          // changes reference, and setting the exact array
                          // React already holds is a no-op, so re-clicking on
                          // an already-selected list would otherwise never
                          // reset the camera back to it.
                          setProjectResults([
                            ...messageItem.answer.projectsList,
                          ]);
                        };
                        return (
                          <Flex vertical gap={4} style={{ marginBottom: 2 }}>
                            <Flex align="center" gap={2}>
                              <Flex gap={4} align="center">
                                <DynamicReactIcon
                                  color={COLORS.textColorMedium}
                                  size={12}
                                  iconName="FaMapMarkedAlt"
                                  iconSet="fa"
                                ></DynamicReactIcon>
                                <Typography.Text
                                  style={{
                                    fontSize: FONT_SIZE.SUB_TEXT,
                                    fontWeight: 400,
                                    color: COLORS.textColorMedium,
                                  }}
                                >
                                  See on Map
                                </Typography.Text>
                              </Flex>
                              {/* {hasFocusable ? (
                              <Tooltip title="Reset">
                                <Button
                                  type="text"
                                  size="small"
                                  aria-label="Reset map selection"
                                  icon={
                                    <DynamicReactIcon
                                      iconName="RxReset"
                                      iconSet="rx"
                                      size={14}
                                      color={COLORS.textColorMedium}
                                    />
                                  }
                                  onClick={() =>
                                    handleResetReferredLocations(
                                      messageItem.answer,
                                    )
                                  }
                                  style={{ height: 20, width: 20 }}
                                />
                              </Tooltip>
                            ) : null} */}
                            </Flex>
                            <Flex
                              style={{
                                width: "100%",
                                overflowX: "scroll",
                                scrollbarWidth: "none",
                              }}
                            >
                              <ReferredLocationChips
                                items={chipItems}
                                selectedKeys={
                                  projectsSelected
                                    ? [
                                        ALL_PROJECTS_CHIP_KEY,
                                        ...focusedReferredLocationKeys,
                                      ]
                                    : focusedReferredLocationKeys
                                }
                                onToggle={(item) => {
                                  if (item.key !== ALL_PROJECTS_CHIP_KEY) {
                                    handleToggleReferredLocation(item);
                                    return;
                                  }
                                  captureAnalyticsEvent("bkchat-map-focused", {
                                    type: "all-projects",
                                    thread_id: activeThreadId || null,
                                  });
                                  handleShowAllProjects();
                                }}
                              />
                            </Flex>
                          </Flex>
                        );
                      })()}

                      {!messageItem.answer.directAnswer ? (
                        <Flex vertical gap={8} style={{}}>
                          {/* nothing at all when the search found no projects
                          - the summary already says so */}
                          {!!messageItem.answer.projectsList?.length &&
                          !skipsProjectResults(messageItem.answer) ? (
                            <BrickChatResults
                              results={messageItem.answer.projectsList}
                              onLocateProject={(projectId) =>
                                handleLocateProject(projectId, index)
                              }
                              onSelectProject={handleSelectProject}
                              selectedProjectId={selectedProject?.projectId}
                            />
                          ) : null}
                          {/* out of the whole result set (shown + still to
                          page through), not totalCount - relaxed matches
                          can push the shown count past it */}
                          <Flex gap={4} vertical align="flex-start">
                            {messageItem.answer.shownCount != null &&
                            !!messageItem.answer.projectsList?.length &&
                            !skipsProjectResults(messageItem.answer) ? (
                              <Typography.Text
                                style={{
                                  fontSize: FONT_SIZE.SUB_TEXT,
                                  color: COLORS.textColorMedium,
                                }}
                              >
                                Showing {messageItem.answer.shownCount} out of{" "}
                                {messageItem.answer.shownCount +
                                  (messageItem.answer.nextSetCount ?? 0)}{" "}
                                projects
                              </Typography.Text>
                            ) : null}
                            {!chatLoading &&
                              (messageItem.answer.nextSetCount ?? 0) > 0 &&
                              index === chatHistory.length - 1 && (
                                <Flex
                                  justify="flex-start"
                                  style={{ marginBottom: 8 }}
                                >
                                  <Button
                                    size="small"
                                    style={{
                                      fontSize: FONT_SIZE.SUB_TEXT,
                                      height: 24,
                                    }}
                                    onClick={() => {
                                      form.setFieldsValue({
                                        question: "show me more",
                                      });
                                      form.submit();
                                    }}
                                  >
                                    Show more
                                  </Button>
                                </Flex>
                              )}
                          </Flex>
                        </Flex>
                      ) : !!messageItem.answer.projectsList?.length &&
                        !skipsProjectResults(messageItem.answer) ? (
                        <Flex vertical gap={8}>
                          <BrickChatResults
                            results={messageItem.answer.projectsList}
                            onLocateProject={(projectId) =>
                              handleLocateProject(projectId, index)
                            }
                            onSelectProject={handleSelectProject}
                            selectedProjectId={selectedProject?.projectId}
                            skipOneLiner
                            skipSort
                          />
                        </Flex>
                      ) : null}

                      {messageItem.answer.followupPrompt ? (
                        <Typography.Text
                          style={{
                            fontSize:
                              FONT_SIZE.HEADING_4 * (isMobile ? 1.15 : 1),
                            marginTop: 8,
                            fontWeight: 600,
                            maxWidth: 800,
                          }}
                        >
                          {messageItem.answer.followupPrompt}
                        </Typography.Text>
                      ) : null}

                      {messageItem.answer === nextStepPendingFor &&
                      !messageItem.answer.followupPrompt &&
                      !messageItem.answer.followupOffering ? (
                        <Typography.Text
                          style={{
                            fontSize:
                              FONT_SIZE.HEADING_4 * (isMobile ? 1.15 : 1),
                            marginTop: 8,
                            color: COLORS.textColorLight,
                          }}
                        >
                          Thinking
                          <span className={styles.thinkingDot}>.</span>
                          <span className={styles.thinkingDot}>.</span>
                          <span className={styles.thinkingDot}>.</span>
                        </Typography.Text>
                      ) : null}

                      {messageItem.answer.followupOffering
                        ? (() => {
                            const offeringKey =
                              messageItem.answer.followupOffering.key;
                            // the request raised from this very answer, if any
                            const notedTicket =
                              messageItem.answer.offeringTickets?.find(
                                (t) => t.offeringKey === offeringKey,
                              );
                            const existingTicket =
                              (notedTicket &&
                                threadTickets?.find(
                                  (t) => t.ticketId === notedTicket.ticketId,
                                )) ||
                              offeringTicketsByKey[offeringKey];
                            const hook =
                              messageItem.answer.followupOffering.hook;
                            return (
                              <>
                                {/* the offering's introduction - only with its
                        buttons, not once a request has been raised */}
                                {hook && !existingTicket ? (
                                  <Typography.Text
                                    style={{
                                      fontSize: FONT_SIZE.HEADING_4,
                                      marginTop: 8,
                                      fontWeight: 600,
                                      maxWidth: 800,
                                    }}
                                  >
                                    {hook}
                                  </Typography.Text>
                                ) : null}
                                <OfferingCtaButtons
                                  offeringKey={offeringKey}
                                  ticketNoted={!!notedTicket}
                                  existingTicket={existingTicket}
                                  hideTicketCard={
                                    !!existingTicket &&
                                    repliedTicketIds.has(
                                      existingTicket.ticketId,
                                    )
                                  }
                                  onStart={(offering, cta) =>
                                    setActiveOfferingFlow({
                                      offering,
                                      cta,
                                      turnId: messageItem.answer.turnId,
                                      offeringContext:
                                        messageItem.answer.followupOffering
                                          ?.context,
                                    })
                                  }
                                  // asked as a new turn, like typing it in - not
                                  // while an answer is still streaming
                                  onLearnMore={(offering) => {
                                    if (chatLoading) return;
                                    handleSearch({
                                      question: `More about ${offering.title} offering`,
                                    });
                                  }}
                                />
                              </>
                            );
                          })()
                        : null}

                      {/* feedback on just this answer, admins only - only once
                      it carries a turnId, so it can be tied to the turn's log */}
                      {isAdmin && messageItem.answer.turnId ? (
                        <Flex justify="flex-end">
                          <BrickchatFeedback
                            threadId={activeThreadId || selectedThreadId}
                            userId={user?._id}
                            turnId={messageItem.answer.turnId}
                          />
                        </Flex>
                      ) : null}
                    </Flex>
                  </Flex>
                </Flex>
              ),
            )}

            {currentQuestion && chatLoading && (
              <Flex vertical gap={12}>
                {renderQuestion(currentQuestion)}
                <ChatTimeline steps={steps} running />
                {/* the summary as it streams - three placeholder lines
                    until its first words arrive */}
                {streamingSummary ? (
                  <Markdown
                    className="bkchat-summary"
                    remarkPlugins={[remarkGfm]}
                  >
                    {stripLocationRefs(streamingSummary)}
                  </Markdown>
                ) : (
                  <Skeleton
                    active
                    title={false}
                    paragraph={{ rows: 2 }}
                    style={{ maxWidth: 800 }}
                  />
                )}
                {/* a project-list answer (directAnswer false) is on its way
                    - placeholder cards until the real ones arrive, below the
                    summary as the answer itself lays them out */}
                {steps.some((s) => PROJECT_LIST_STEP_IDS.includes(s.id)) ? (
                  <BrickChatResultsSkeleton />
                ) : null}
              </Flex>
            )}

            {selectedProject && selectedLvnzyProjectLoading ? (
              // what the card already knows, laid out like the report,
              // while the full report loads
              <Flex vertical gap={32} ref={brick360InlineTopRef}>
                <Brick360InlinePlaceholder
                  projectName={selectedProject.projectName}
                  oneLiner={selectedProject.oneLiner}
                  images={
                    selectedProject.projectImages?.length
                      ? selectedProject.projectImages
                      : selectedProject.projectImage
                      ? [selectedProject.projectImage]
                      : []
                  }
                  onClose={() => {
                    setSelectedProject(null);
                    setPillarMapConfig(null);
                  }}
                />
              </Flex>
            ) : selectedProject && selectedLvnzyProject ? (
              <Flex vertical gap={32} ref={brick360InlineTopRef}>
                <Brick360Inline
                  key={selectedProject.projectId}
                  slug={selectedProject.projectSlug || ""}
                  projectData={selectedLvnzyProject}
                  onClose={() => {
                    setSelectedProject(null);
                    setPillarMapConfig(null);
                  }}
                  onMapConfigChange={(config) => {
                    setPillarMapConfig(config);
                    // a pillar's "See on Map" - on mobile the map lives in
                    // a closed drawer, so open it to actually show this
                    if (config && isMobile) setShowMobileMap(true);
                  }}
                />
              </Flex>
            ) : null}

            <div ref={scrollBottomRef} />
          </Flex>
        </Flex>
      </Flex>

      {/* Map View for Desktop */}
      {!isMobile && (
        <Flex
          className={styles.desktopMap}
          style={{
            width: "40.5%",
            padding: "0 1.5%",
            flexShrink: 0,
            isolation: "isolate",
          }}
        >
          <BrickMapChat
            projects={mapProjects || []}
            focusedProjectId={focusedProjectId}
            onSelectProject={handleSelectProject}
            hideAllFilters={hasFocusedReferredLocations}
            detailedProject={selectedProject ? selectedLvnzyProject : undefined}
            pillarMapConfig={selectedProject ? pillarMapConfig : undefined}
            focusedDrivers={selectedProject ? undefined : mapDisplayDrivers}
            focusedLocalityIds={
              selectedProject ? undefined : focusedLocalityIds
            }
            focusedCorridorIds={
              selectedProject ? undefined : focusedCorridorIds
            }
            focusedMicroPocketIds={
              selectedProject ? undefined : focusedMicroPocketIds
            }
            focusedSurroundingElements={
              selectedProject ? undefined : focusedSurroundingElements
            }
            focusedProjectsNearby={
              selectedProject ? undefined : focusedProjectsNearby
            }
          />
        </Flex>
      )}

      {/* Map View For Mobile in Expandable Drawer */}
      {isMobile && (
        <>
          {/* floating map button, bottom right - same as the public report
              page (/brick360/[slug]): sits just above the chat input. Hidden
              while the map is open - the drawer has its own close button */}
          {!showMobileMap ? (
            <Button
              aria-label="Open map"
              onClick={() => {
                setFocusedReferredLocations([]);
                setShowMobileMap(true);
              }}
              style={{
                position: "fixed",
                right: 16,
                bottom: mapButtonBottom,
                width: 52,
                height: 52,
                borderRadius: 26,
                touchAction: "manipulation",
                zIndex: 1001,
                backgroundColor: COLORS.textColorDark,
                borderColor: COLORS.textColorDark,
                boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
              }}
              icon={
                <DynamicReactIcon
                  color="white"
                  iconName="FaMapLocationDot"
                  iconSet="fa6"
                  size={24}
                />
              }
            />
          ) : null}

          <Drawer
            placement="bottom"
            open={showMobileMap}
            onClose={() => setShowMobileMap(false)}
            closable={false}
            height="80vh"
            styles={{
              header: { display: "none" },
              body: { padding: 0, position: "relative", overflow: "hidden" },
              content: { borderTopLeftRadius: 20, borderTopRightRadius: 20 },
            }}
          >
            {/* close, top right of the map - inside the drawer so it slides
                up and down with it */}
            <Button
              aria-label="Close map"
              onClick={() => setShowMobileMap(false)}
              style={{
                position: "absolute",
                top: 16,
                right: 12,
                width: 40,
                height: 40,
                borderRadius: 20,
                touchAction: "manipulation",
                // above the map's own overlays (filter chips are 1000)
                zIndex: 1100,
                backgroundColor: COLORS.textColorDark,
                borderColor: COLORS.textColorDark,
                boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
              }}
              icon={
                <DynamicReactIcon
                  color="white"
                  iconName="IoClose"
                  iconSet="io5"
                  size={22}
                />
              }
            />
            <Flex
              vertical
              style={{ position: "absolute", inset: 0, zIndex: 0 }}
            >
              <BrickMapChat
                projects={mapProjects || []}
                focusedProjectId={focusedProjectId}
                onSelectProject={handleSelectProject}
                // not tied to showMobileMap: hideAllFilters also disables
                // driver filtering (see useMapFilters), so flipping it on
                // close made every driver render during the slide-out
                hideAllFilters={hasFocusedReferredLocations}
                detailedProject={
                  selectedProject ? selectedLvnzyProject : undefined
                }
                pillarMapConfig={selectedProject ? pillarMapConfig : undefined}
                focusedDrivers={selectedProject ? undefined : mapDisplayDrivers}
                focusedLocalityIds={
                  selectedProject ? undefined : focusedLocalityIds
                }
                focusedCorridorIds={
                  selectedProject ? undefined : focusedCorridorIds
                }
                focusedMicroPocketIds={
                  selectedProject ? undefined : focusedMicroPocketIds
                }
                focusedSurroundingElements={
                  selectedProject ? undefined : focusedSurroundingElements
                }
                focusedProjectsNearby={
                  selectedProject ? undefined : focusedProjectsNearby
                }
              />
            </Flex>
          </Drawer>
        </>
      )}
      <OfferingFlowDialog
        flow={activeOfferingFlow}
        context={offeringFlowContext}
        owner={offeringTicketOwner}
        threadId={activeThreadId || selectedThreadId}
        onClose={() => setActiveOfferingFlow(null)}
        onSubmitted={handleOfferingSubmitted}
      />
      {/* asks for a missing name/email; schedule lives in the modal */}
      <ProfileEditModal autoPrompt />
      <Modal
        open={
          (loginModalOpen || (signInRequired && !userLoading)) && !user?._id
        }
        // dismissable - a guest who closes it gets it back on their next
        // submit (see the free-queries check in handleSearch), or the next
        // project they try to open. Not with ?asksignin=true: signing in is
        // the only way past it.
        closable={!signInRequired}
        maskClosable={!signInRequired}
        keyboard={!signInRequired}
        onCancel={() => {
          if (signInRequired) return;
          setLoginModalOpen(false);
          setPendingReportProject(null);
        }}
        footer={null}
        style={{ padding: 0 }}
        styles={{
          mask: { backgroundColor: "rgba(0,0,0,0.25)" },
        }}
      >
        <Flex vertical>
          <Typography.Text
            style={{ fontSize: FONT_SIZE.HEADING_2, fontWeight: 500 }}
          >
            Sign in to Continue
          </Typography.Text>
          <Typography.Text
            style={{
              fontSize: FONT_SIZE.HEADING_4,
              marginBottom: 24,
              color: COLORS.textColorMedium,
            }}
          >
            {pendingReportProject
              ? `Login or Signup with your mobile to see the full report for ${pendingReportProject.projectName}.`
              : projectRef && !selectedProject
              ? "Login or Signup with your mobile to see this project's full report."
              : "Login or Signup with your mobile to keep this conversation going."}
          </Typography.Text>
          {/* useAuth invalidates a different query client than the app's,
            so refetch the user here to pick up the new sign in */}
          <LoginForm onMobVerified={() => refetchUser()} />
        </Flex>
      </Modal>
      <Modal
        open={shareModalOpen}
        onCancel={() => setShareModalOpen(false)}
        footer={null}
        closable
        title="Share"
        styles={{ content: { padding: 24 } }}
      >
        {/* long project names wrap, cut off after two lines to fit the height;
            the buttons stack when they don't fit side by side (mobile) */}
        <Flex gap={12} wrap>
          <Button
            type={shareTarget === "conversation" ? "primary" : "default"}
            onClick={handleShareConversation}
            style={{
              maxWidth: 250,
              height: 50,
              whiteSpace: "normal",
              lineHeight: 1.25,
              fontSize: 14,
            }}
          >
            Share This Conversation
          </Button>
          {shareProjectSlug && (
            <Button
              type={shareTarget === "project" ? "primary" : "default"}
              onClick={() => setShareTarget("project")}
              style={{
                maxWidth: 250,
                height: 50,
                whiteSpace: "normal",
                lineHeight: 1.25,
                fontSize: 14,
              }}
            >
              <span
                style={{
                  display: "-webkit-box",
                  WebkitBoxOrient: "vertical",
                  WebkitLineClamp: 2,
                  overflow: "hidden",
                }}
              >
                Share {selectedProject?.projectName}
              </span>
            </Button>
          )}
        </Flex>
        {shareTarget && (
          <Typography.Paragraph
            style={{
              color: COLORS.textColorMedium,
              fontSize: FONT_SIZE.HEADING_4,
              lineHeight: "125%",
              marginTop: 16,
            }}
          >
            {shareTarget === "conversation"
              ? "Anyone with this link can open this conversation and continue."
              : "Anyone with this link can open this project on Brickfi."}
          </Typography.Paragraph>
        )}
        {!shareTarget ? null : !shareLink ? (
          <Flex justify="center" style={{ padding: 16 }}>
            <Spin />
          </Flex>
        ) : (
          <Flex gap={12} align="center">
            <Typography.Link
              href={shareLink}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                flex: 1,
                minWidth: 0,
                wordBreak: "break-all",
                fontSize: FONT_SIZE.SUB_TEXT,
                lineHeight: 1.4,
                color: COLORS.textColorDark,
                backgroundColor: COLORS.bgColor,
                padding: "2px 4px",
              }}
            >
              {shareLink}
            </Typography.Link>
            <Tooltip title="Copy link">
              <Button
                aria-label="Copy link"
                icon={<BiCopy size={16} />}
                onClick={handleCopyShareLink}
                size="small"
                style={{
                  flexShrink: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              />
            </Tooltip>
          </Flex>
        )}
      </Modal>
    </Flex>
  );
}

// useSearchParams() (here and inside BrickChatCore) must sit under a
// Suspense boundary, otherwise Next.js can't prerender the pages rendering
// this (/app, /app/brickchat, /app/brickchat/[threadId], /app/[projectRef])
// and fails the build ("missing-suspense-with-csr-bailout").
export default function BrickChatClient(props: { projectRef?: string } = {}) {
  return (
    <Suspense fallback={<Loader />}>
      <BrickChatClientContent {...props} />
    </Suspense>
  );
}

function BrickChatClientContent({ projectRef }: { projectRef?: string }) {
  // ?q= is set by the landing page search input - it fills the search box of
  // a fresh chat, ready to send.
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q")?.trim() || undefined;

  return (
    <BrickChatCore
      initialQuestion={initialQuery}
      threadPathBase={BRICKCHAT_THREAD_PATH_BASE}
      projectRef={projectRef}
    />
  );
}
