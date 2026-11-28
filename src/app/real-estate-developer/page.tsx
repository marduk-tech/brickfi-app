import { SEO_CONTENT } from "@/libs/constants";
import { CustomError } from "@/libs/error-handler";
import { getAllDevelopers } from "@/queries/real-estate-developer";
import { Metadata } from "next";
import DevelopersClient, { Developer } from "./developers-client";

const SITE_URL = "https://www.brickfi.in";
const META_TITLE = "Real Estate Developers | Brickfi";
const META_DESCR =
  "Browse all real estate developers listed on Brickfi. Explore developer profiles, track records, and project portfolios to make informed property decisions.";
const META_URL = `${SITE_URL}/real-estate-developer`;

export const metadata: Metadata = {
  title: META_TITLE,
  description: META_DESCR,
  keywords: [
    "real estate developers",
    "property developers",
    "builder profiles",
    "developer track record",
    "real estate builders india",
    "brickfi",
  ],
  openGraph: {
    title: META_TITLE,
    description: META_DESCR,
    type: "website",
    url: META_URL,
  },
  twitter: {
    card: "summary",
    title: META_TITLE,
    description: META_DESCR,
  },
  alternates: {
    canonical: META_URL,
  },
};

// The API returns each developer's full record (scores, reasoning,
// projects...) - ~8.8 MB for the whole list. The page only shows name,
// slug and one-liner, so only those are sent to the browser; and only
// developers that have a page (a slug) and a one-liner, as the list shows.
const toListed = (raw: any[]): Developer[] =>
  (Array.isArray(raw) ? raw : [])
    .filter((d) => d?.slug && d?.info?.oneLiner)
    .map((d) => ({
      _id: String(d._id),
      name: d.name,
      slug: d.slug,
      info: { oneLiner: d.info.oneLiner },
    }));

// CollectionPage + an ItemList of every developer page - rendered as a
// <script type="application/ld+json"> tag (metadata.other would put it in a
// <meta> tag, which search engines ignore)
const buildJsonLd = (developers: Developer[]) => ({
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  "@id": META_URL,
  url: META_URL,
  name: META_TITLE,
  description: META_DESCR,
  inLanguage: "en-IN",
  publisher: {
    "@type": "Organization",
    name: SEO_CONTENT.companyName,
    url: SEO_CONTENT.companyUrl,
    logo: {
      "@type": "ImageObject",
      url: SEO_CONTENT.companyLogo,
    },
  },
  about: {
    "@type": "Thing",
    name: "Real Estate Developers",
    description:
      "Profiles and portfolios of real estate developers and builders in India.",
  },
  mainEntity: {
    "@type": "ItemList",
    numberOfItems: developers.length,
    itemListElement: developers.map((d, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: d.name,
      url: `${META_URL}/${d.slug}`,
    })),
  },
});

export default async function RealEstateDevelopersPage() {
  let developers: Developer[];
  try {
    developers = toListed(await getAllDevelopers());
  } catch {
    throw new CustomError({
      status: 500,
      title: "Something went wrong",
      description: "Unable to load developers listing. Please try again later.",
    });
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(buildJsonLd(developers)).replace(
            /</g,
            "\\u003c",
          ),
        }}
      />
      <DevelopersClient developers={developers} />
    </>
  );
}
