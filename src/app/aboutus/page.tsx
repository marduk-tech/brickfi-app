import AboutUs from "@/custom-pages/landing/about-us";
import { Metadata } from "next";
import { headers } from "next/headers";

export const metadata: Metadata = {
  title: "About Brickfi | The Smartest Way to Buy your Next Property",
  // its own canonical - it used to inherit the home page's from the root
  // layout, so it claimed to be a duplicate of the home page. (No openGraph
  // here: Next replaces the layout's openGraph wholesale rather than merging.)
  alternates: { canonical: "https://www.brickfi.in/aboutus" },
};

export default async function AboutUsPage() {
  const headersList = await headers();
  const ua = headersList.get("user-agent") ?? "";
  const isMobileSSR = /Mobi|Android|iPhone|iPad|iPod/i.test(ua);
  return <AboutUs initialIsMobile={isMobileSSR} />;
}