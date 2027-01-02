import { apiKey, baseApiUrl, sitemapApiKey } from "@/libs/constants";
import { CustomError } from "@/libs/error-handler";
import { LvnzyProject } from "@/types/LvnzyProject";
import { ProjectResult } from "@/app/app/brickchat/brickchat-client";

// Get project by ObjectId (for internal operations)
export const getLvnzyProjectById = async (
  id: string,
  throwError = true,
  runOnServer = false,
) => {
  const res = await fetch(`${baseApiUrl}lvnzy-projects/${id}`, {
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": (runOnServer ? sitemapApiKey : apiKey) || "",
    },
  });

  if (!res.ok) {
    if (throwError) {
      throw new CustomError({
        status: res.status,
        title:
          res.status === 404 ? "Project Not Found" : "Something went wrong",
        description:
          res.status === 404
            ? "The requested Brick360 project could not be found."
            : "An unexpected error occurred.",
      });
    }
    return null;
  }

  const data = await res.json();
  return data;
};

// How long a server-side report fetch is served from Next's data cache before
// it's fetched again - the same 1h as the backend's own report cache
// (PROJECT_REPORT_CACHE_TTL_MS), so a report is at most ~1h behind an edit.
const REPORT_REVALIDATE_SECONDS = 60 * 60;

// Data-cache tag of one report - revalidateTag(brick360ReportTag(slug))
// refetches it on the next request.
export const brick360ReportTag = (slug: string) =>
  `brick360-report:${slug.toLowerCase()}`;

// Get project by slug (for public pages). runOnServer: called from a server
// component (e.g. /brick360/[slug]) - server requests carry no Origin header,
// which the backend requires for the public key in production, so they use
// the sitemap key instead (same as getLvnzyProjectById / getDeveloper).
// Server fetches are cached (the report is 0.5-3 MB, and every page view,
// crawlers included, used to download it from the backend again); browser
// fetches stay uncached.
export const getLvnzyProjectBySlug = async (
  slug: string,
  throwError = true,
  runOnServer = false,
) => {
  const res = await fetch(
    `${baseApiUrl}lvnzy-projects/slug/${slug.toLowerCase()}`,
    {
      ...(runOnServer
        ? {
            next: {
              revalidate: REPORT_REVALIDATE_SECONDS,
              tags: [brick360ReportTag(slug)],
            },
          }
        : { cache: "no-store" as const }),
      headers: {
        "Content-Type": "application/json",
        "x-api-key": (runOnServer ? sitemapApiKey || apiKey : apiKey) || "",
      },
    },
  );

  if (!res.ok) {
    if (throwError) {
      throw new CustomError({
        status: res.status,
        title:
          res.status === 404 ? "Project Not Found" : "Something went wrong",
        description:
          res.status === 404
            ? "The requested Brick360 project could not be found."
            : "An unexpected error occurred.",
      });
    }
    return null;
  }

  const data = await res.json();
  return data;
};

// Slugs of every project with a verified Brick360 report - the ones the
// public /brick360/[slug] pages index (see sitemap.ts). Server only: uses
// the sitemap key.
// Projects whose public /brick360/<slug> page is indexable - report ready
// or verified (see isIndexable in app/brick360/[slug]/page.tsx).
export const getIndexableLvnzyProjectSlugs = async (): Promise<
  { slug: string }[]
> => {
  const res = await fetch(
    `${baseApiUrl}lvnzy-projects?onlyIndexableReports=true`,
    {
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": sitemapApiKey || apiKey || "",
      },
    },
  );
  if (!res.ok) {
    throw new Error(`Failed to fetch indexable projects: ${res.status}`);
  }
  const projects = await res.json();
  return (Array.isArray(projects) ? projects : [])
    .filter((p: any) => p?.slug)
    .map((p: any) => ({ slug: p.slug as string }));
};

// Project "card" display data (same shape as any other brickchat project
// result - see buildProjectListItem in the backend's
// project-display-cache.service.js) for a batch of projectIds - used for
// user.savedLvnzyProjects[0].projects (see usePinnedProjects), which only
// ever stores a lightweight {projectId} reference, not a full project
// object the client could map itself. Order of projectIds is preserved by
// the backend; an id with no matching project is simply dropped.
export const getLvnzyProjectsDisplayCards = async (
  projectIds: string[],
): Promise<ProjectResult[]> => {
  if (!projectIds.length) return [];

  const res = await fetch(`${baseApiUrl}lvnzy-projects/display-cache`, {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey || "",
    },
    body: JSON.stringify({ projectIds }),
  });

  if (!res.ok) return [];

  const data: ProjectResult[] = await res.json();
  // buildProjectListItem omits oneLiner/rankScore entirely when neither
  // applies (dropped by JSON.stringify) - default them here so this still
  // satisfies ProjectResult's (non-optional) shape.
  return (data || []).map((p) => ({
    ...p,
    oneLiner: p.oneLiner || "",
    rankScore: p.rankScore || 0,
  }));
};

// /app's default map: the top 200 partner-developer projects completing in
// 2028 or later and starting at 1 crore or more (see
// getDefaultMapDisplayCards in the backend's lvnzy-project.controller.js).
export const getDefaultMapDisplayCards = async (): Promise<ProjectResult[]> => {
  const res = await fetch(
    `${baseApiUrl}lvnzy-projects/display-cache/map-default`,
    {
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey || "",
      },
    },
  );

  if (!res.ok) return [];

  const data: ProjectResult[] = await res.json();
  return (data || []).map((p) => ({
    ...p,
    oneLiner: p.oneLiner || "",
    rankScore: p.rankScore || 0,
  }));
};

// One project card (same shape as getLvnzyProjectsDisplayCards' entries) by
// any of its identifiers - originalProjectId, lvnzyProjectId or slug, all
// resolved server-side (see resolveProjectId in the backend's
// project-display-cache.service.js). null when nothing matches. runOnServer:
// see getLvnzyProjectBySlug - uses the sitemap key, and Next's data cache.
export const getLvnzyProjectDisplayCard = async (
  idOrSlug: string,
  runOnServer = false,
): Promise<ProjectResult | null> => {
  const res = await fetch(
    `${baseApiUrl}lvnzy-projects/display-cache/${encodeURIComponent(idOrSlug)}`,
    {
      ...(runOnServer
        ? { next: { revalidate: REPORT_REVALIDATE_SECONDS } }
        : { cache: "no-store" as const }),
      headers: {
        "Content-Type": "application/json",
        "x-api-key": (runOnServer ? sitemapApiKey || apiKey : apiKey) || "",
      },
    },
  );

  if (!res.ok) return null;

  const p: ProjectResult = await res.json();
  return { ...p, oneLiner: p.oneLiner || "", rankScore: p.rankScore || 0 };
};

// Query for ObjectId-based operations (internal)
export const getLvnzyProjectByIdQuery = (id: string) => {
  return {
    queryKey: ["lvnzy-project", id],
    queryFn: () => getLvnzyProjectById(id),
    throwOnError: true,
    staleTime: 60000,
    gcTime: 300000,
  };
};

// Query for slug-based operations (public pages)
export const getLvnzyProjectBySlugQuery = (slug: string) => {
  return {
    queryKey: ["lvnzy-project-slug", slug],
    queryFn: () => getLvnzyProjectBySlug(slug),
    throwOnError: true,
    staleTime: 60000,
    gcTime: 300000,
  };
};
