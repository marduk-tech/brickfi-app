"use client";

import { ReactNode } from "react";
import { MdLocationOn } from "react-icons/md";
import { PiChartLineUp, PiHouseLine } from "react-icons/pi";
import styles from "./brickchat-landing.module.css";

interface StaticQueriesProps {
  /** Disables clicking while a search is already in flight - matches the sample-prompts tags' own chatLoading guard in brickchat-client.tsx. */
  disabled?: boolean;
  onSelect: (query: string) => void;
}

const QUERY_CARDS: {
  title: string;
  icon: ReactNode;
  prompts: string[];
}[] = [
  {
    title: "Find the Home you Need",
    icon: <PiHouseLine size={20} color="#8a4fd3" />,
    prompts: [
      "3BHK near a forest in Electronic City under 2.5 crore",
      "Plotted projects under 9000 per sq.ft in North Bangalore",
    ],
  },
  {
    title: "Assess A Project",
    icon: <PiChartLineUp size={20} color="#2f9e6e" />,
    prompts: ["Evaluate rental yield for Sumadhura Capitol Residence", "Any red flags to know for Prestige Southern Star ?"],
  },
  {
    title: "Explore an Area",
    icon: <MdLocationOn size={20} color="#e8804a" />,
    prompts: ["How is Sadahalli in terms of metro proximity ?", "Localities which are going to have great metro connection"],
  },
];

// One card per thing BrickChat helps with, each listing its pre-written
// queries as chips; clicking one just fills the search box and submits it
// (see onSelect in brickchat-client.tsx). Rendered right after the welcome
// message (see BrickchatLanding).
export default function StaticQueries({
  disabled,
  onSelect,
}: StaticQueriesProps) {
  return (
    <div className={styles.cards}>
      {QUERY_CARDS.map((card) => (
        <div key={card.title} className={styles.card}>
          <span className={styles.icon}>{card.icon}</span>
          <h2 className={styles.title}>{card.title}</h2>
          <div className={styles.chips}>
            {card.prompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                className={styles.chip}
                disabled={disabled}
                onClick={() => onSelect(prompt)}
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
