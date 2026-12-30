import {
  CommentThread,
  CommentThreadStatus,
} from "models/pull-request-comment";
import { Section } from "models/section";

type Titles = { unresolved: string; general: string; resolved: string };

const byMostRecentActivity = (a: CommentThread, b: CommentThread) =>
  Date.parse(b.lastActivityAt) - Date.parse(a.lastActivityAt);

/**
 * Unresolved → general (non-resolvable) → resolved, most recent activity first
 * inside each section (C4, C5). Resolved threads only appear on request.
 */
const groupCommentThreads = (
  threads: CommentThread[],
  showResolved: boolean,
  titles: Titles,
): Section<CommentThread>[] => {
  const sections: Section<CommentThread>[] = [
    {
      title: titles.unresolved,
      data: threads.filter((t) => t.status === CommentThreadStatus.Unresolved),
    },
    {
      title: titles.general,
      data: threads.filter((t) => t.status === CommentThreadStatus.None),
    },
  ];

  if (showResolved) {
    sections.push({
      title: titles.resolved,
      data: threads.filter((t) => t.status === CommentThreadStatus.Resolved),
    });
  }

  return sections
    .filter((section) => section.data.length > 0)
    .map((section) => ({
      ...section,
      data: [...section.data].sort(byMostRecentActivity),
    }));
};

export default groupCommentThreads;
