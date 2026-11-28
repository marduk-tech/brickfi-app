// TEMP: maintenance - restore BrickChatv2 below when it's over
// import BrickChatv2 from "@/custom-pages/landing/brick-chat-v2";
import { SEO_CONTENT } from "@/libs/constants";
import { Metadata } from "next";
// import { headers } from "next/headers";
import Maintenance from "./maintenance";
import BrickChatv2 from "@/custom-pages/landing/brick-chat-v2";
import { headers } from "next/headers";

const META_DESCR =
  "Tell Brickfi what you're looking for. Discover matching properties across Bangalore and get 360 assessment around builder, property, location and pricing.";
const META_TITLE =
  "Brickfi AI | Find The Home You Need Without Brokers or Spam.";
// the home page itself - it used to be /brickassist, which now redirects
// into the app, so a canonical there pointed Google at a redirect
const META_URL = "https://www.brickfi.in/";

// rendered as a <script type="application/ld+json"> tag in the page -
// metadata.other would put it in a <meta> tag, which search engines ignore
const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  url: META_URL,
  name: META_TITLE,
  description: META_DESCR,
  publisher: {
    "@type": "Organization",
    name: SEO_CONTENT.companyName,
    url: SEO_CONTENT.companyUrl,
    logo: {
      "@type": "ImageObject",
      url: SEO_CONTENT.companyLogo,
    },
  },
  inLanguage: "en-IN",
};

export const metadata: Metadata = {
  title: META_TITLE,
  description: META_DESCR,
  keywords: [
    "real estate",
    "property",
    "bangalore",
    "investment",
    "brick360",
    "brickfi",
    "home buying",
    "property analysis",
  ],
  authors: [{ name: "Brickfi" }],
  creator: "Brickfi",
  publisher: "Brickfi",
  formatDetection: {
    telephone: false,
  },
  alternates: {
    canonical: META_URL,
  },
  openGraph: {
    title: META_TITLE,
    description: META_DESCR,
    url: META_URL,
    siteName: "Brickfi",
    images: [
      {
        url: "/images/brickassist-preview.png",
        width: 1200,
        height: 630,
        alt: META_TITLE,
      },
    ],
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: META_TITLE,
    description: META_DESCR,
    images: ["/images/brickassist-preview.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export default async function BrickAssistPage() {
  const headersList = await headers();
  const ua = headersList.get("user-agent") ?? "";
  const isMobileSSR = /Mobi|Android|iPhone|iPad|iPod/i.test(ua);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(JSON_LD).replace(/</g, "\\u003c"),
        }}
      />
      <BrickChatv2 initialIsMobile={isMobileSSR} />
    </>
  );
  // return <Maintenance />;
}
