import LandingFooter from "@/custom-pages/landing/footer";
import LandingHeader from "@/custom-pages/landing/header";
import { COLORS } from "@/theme/style-constants";
import { Metadata } from "next";
import styles from "./brickfi-assist.module.css";

// Same copy as the bkfi-assist email template (admin > Marketing > Email
// Templates), in a layout of its own - wording changes go in both places.

const META_TITLE = "Brickfi Assist | Home Buying Support with 1% Cashback";
const META_DESCR =
  "Buy your dream home with peace of mind. Informed visits, price negotiation, post booking due diligence and 1% guaranteed cashback with Brickfi Assist.";
const META_URL = "https://www.brickfi.in/brickfi-assist";
const IMAGES = "/images/landing/brickfi-assist";

export const metadata: Metadata = {
  title: META_TITLE,
  description: META_DESCR,
  alternates: { canonical: META_URL },
  // kept out of search results - also left out of sitemap.ts
  robots: { index: false },
  openGraph: {
    title: META_TITLE,
    description: META_DESCR,
    url: META_URL,
    siteName: "Brickfi",
    images: [
      {
        url: "/images/brickfi-preview.png",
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
    images: ["/images/brickfi-preview.png"],
  },
};

// title: the small label, oneLiner: the headline under it
const FEATURES: {
  title: string;
  oneLiner: string;
  icon: string;
  text: string;
}[] = [
  {
    title: "Informed Visits",
    oneLiner: "Know the home before you visit.",
    icon: `${IMAGES}/visits.png`,
    text: "Provide detailed 360 info for each project; pre-visit checklist, full inventory clarity and end to end on-ground assistance including builder follow ups.",
  },
  {
    title: "Price Negotiation",
    oneLiner: "The best deal, negotiated for you.",
    icon: `${IMAGES}/negotiation.png`,
    text: "When it’s time to make a decision; we give you full price assessment clarity, negotiate for the best deal as well as payment terms on your behalf.",
  },
  {
    title: "Post Booking Due Diligence",
    oneLiner: "By your side until you sign.",
    icon: `${IMAGES}/diligence.png`,
    text: "Our job doesn’t stop once you book. Until you sign the agreement, we help give you clarity on agreement obligations, soft legal checks, refund & cancellation terms.",
  },
  {
    title: "1% Guaranteed Cashback",
    oneLiner: "Get 1% of your home value back.",
    icon: `${IMAGES}/cashback.png`,
    text: "Brickfi stands for full transparency. We promise 1% guaranteed cashback on total home value within 6 months* of agreement.",
  },
];

const TERMS = [
  "The Brickfi Assist is eligible for customers and projects who have been registered through us",
  "The final pricing negotiation and terms vary with the project and builder",
  "Cashback timelines may occasionally shift based on the builder’s invoicing and payout schedule",
  "Soft checks and risk flagging complement—rather than replace—an independent legal opinion",
];

export default function BrickfiAssistPage() {
  return (
    <>
      <LandingHeader
        bgColor="#fef7f7" // same as .page
        logo="/images/brickfi-logo.png"
        color={COLORS.textColorDark}
      />
      <main className={styles.page}>
        <section className={styles.hero}>
          <div className={styles.intro}>
            <h1>
              <span className={styles.label}>Brickfi Assist</span>
              Get the peace of mind when buying your
              dream home
            </h1>
            <div className={styles.cashback}>
              <img
                src={`${IMAGES}/percent.png`}
                width={28}
                height={28}
                alt=""
              />
              1% Cashback Guarantee
            </div>
          </div>
          <img
            className={styles.photo}
            src="/images/bkfi-assist.png"
            width={1159}
            height={753}
            alt="The Brickfi Assist team"
          />
        </section>

        <div className={styles.content}>
          <ol className={styles.features}>
            {FEATURES.map((feature) => (
              <li key={feature.title} className={styles.feature}>
                <h2>
                  <span className={styles.label}>{feature.title}</span>
                  {feature.oneLiner}
                </h2>
                <div>
                  <img src={feature.icon} width={60} height={60} alt="" />
                  <p>{feature.text}</p>
                </div>
              </li>
            ))}
          </ol>

          <section className={styles.terms}>
            <h2>* TERMS &amp; CONDITIONS</h2>
            <p>{TERMS.join(" · ")}</p>
          </section>
        </div>
      </main>
      <LandingFooter />
    </>
  );
}
