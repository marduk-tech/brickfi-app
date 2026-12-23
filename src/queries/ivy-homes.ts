import { apiKey, baseApiUrl } from "@/libs/constants";

export interface IvyListingImage {
  url: string;
  /** the image's alt (room or file name), else the listing's title */
  caption: string;
}

export interface IvyListingVideo {
  /** HLS master playlist on Ivy's bucket - play it with HlsVideo */
  url: string;
  thumbnail?: string | null;
  /** the video's alt, else its room's title */
  caption: string;
}

export interface IvyListing {
  id: number;
  title?: string;
  url?: string;
  status?: string;
  config?: string;
  bedrooms?: number;
  floor?: number;
  price?: number;
  area?: number;
  areaType?: string;
  /** sq ft */
  superBuiltUpArea?: number;
  /** e.g. "Private Terrace" */
  tags?: string[];
  images: IvyListingImage[];
  videos: IvyListingVideo[];
}

export interface ProjectIvyMedia {
  listings: IvyListing[];
}

const ivyHomesApi = `${baseApiUrl}third-party/ivy-homes`;

// The Ivy Homes listings mapped to a project (by its originalProjectId), each
// with its images and staging videos - see getProjectIvyMedia in the
// backend's ivy-homes.service.js
export const getProjectIvyMedia = async (
  projectId: string
): Promise<ProjectIvyMedia> => {
  const res = await fetch(
    `${ivyHomesApi}/projects/${encodeURIComponent(projectId)}/media`,
    {
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey || "",
      },
    }
  );
  if (!res.ok)
    throw new Error(`Failed to load Ivy Homes media (${res.status})`);
  return res.json();
};

// An Ivy HLS playlist through the backend's relay (Ivy's bucket sends no CORS
// headers, so hls.js can't fetch it directly) - requests to it need the api
// key header (see HlsVideo's xhrSetup)
export const ivyHlsProxyUrl = (url: string) =>
  `${ivyHomesApi}/hls?url=${encodeURIComponent(url)}`;

export const ivyHlsRequestHeaders = { "x-api-key": apiKey || "" };
