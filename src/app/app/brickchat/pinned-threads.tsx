"use client";

import { useFetchChatThreads } from "@/hooks/use-chat-threads";
import { COLORS } from "@/theme/style-constants";
import Link from "next/link";
import { IoBookmark } from "react-icons/io5";
import styles from "./pinned-threads.module.css";

// The user's bookmarked chats (see BookmarkThreadButton), shown on the chat's
// landing below the welcome. Nothing at all until there is one - the same list
// is always in the sidebar, under "Saved".
export default function PinnedThreads({ userId }: { userId: string }) {
  const { data: chatThreads } = useFetchChatThreads(userId);
  const threads = chatThreads?.filter((t) => t.isBookmarked) ?? [];
  if (!threads.length) return null;

  return (
    <nav aria-label="Your saved chats" className={styles.container}>
      <div className={styles.divider}>YOUR SAVED CHATS</div>
      <div className={styles.list}>
        {threads.map((thread) => (
          <Link
            key={thread.thread_id}
            href={`/app/brickchat/${encodeURIComponent(thread.thread_id)}`}
            prefetch={false}
            className={styles.thread}
            style={{ backgroundColor: COLORS.textColorDark }}
            title={thread.thread_title}
          >
            <IoBookmark size={16} color={COLORS.primaryColor} />
            <span className={styles.title}>{thread.thread_title}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
