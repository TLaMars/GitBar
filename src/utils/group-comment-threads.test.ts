import {
  CommentThread,
  CommentThreadStatus,
} from "models/pull-request-comment";

import groupCommentThreads from "./group-comment-threads";

const titles = {
  unresolved: "Unresolved",
  general: "Comments",
  resolved: "Resolved",
};

const makeThread = (
  id: string,
  status: CommentThreadStatus,
  lastActivityAt = "2026-01-01T00:00:00Z",
): CommentThread => ({
  id,
  status,
  comments: [
    {
      id: `${id}-comment`,
      author: { name: "Alice", isBot: false },
      body: "body",
      createdAt: lastActivityAt,
      isMine: false,
    },
  ],
  lastActivityAt,
});

const summarize = (threads: CommentThread[], showResolved: boolean) =>
  groupCommentThreads(threads, showResolved, titles).map((section) => [
    section.title,
    section.data.map((thread) => thread.id),
  ]);

describe("groupCommentThreads", () => {
  const threads = [
    makeThread("resolved", CommentThreadStatus.Resolved),
    makeThread("general", CommentThreadStatus.None),
    makeThread("unresolved", CommentThreadStatus.Unresolved),
  ];

  it("orders sections unresolved, general, resolved", () => {
    expect(summarize(threads, true)).toEqual([
      ["Unresolved", ["unresolved"]],
      ["Comments", ["general"]],
      ["Resolved", ["resolved"]],
    ]);
  });

  it("hides resolved threads unless asked to show them", () => {
    expect(summarize(threads, false)).toEqual([
      ["Unresolved", ["unresolved"]],
      ["Comments", ["general"]],
    ]);
  });

  it("omits empty sections", () => {
    expect(
      summarize([makeThread("general", CommentThreadStatus.None)], true),
    ).toEqual([["Comments", ["general"]]]);
    expect(
      summarize([makeThread("resolved", CommentThreadStatus.Resolved)], false),
    ).toEqual([]);
  });

  it("sorts each section by most recent activity first", () => {
    expect(
      summarize(
        [
          makeThread(
            "old",
            CommentThreadStatus.Unresolved,
            "2026-01-01T00:00:00Z",
          ),
          makeThread(
            "newest",
            CommentThreadStatus.Unresolved,
            "2026-01-03T00:00:00Z",
          ),
          makeThread(
            "middle",
            CommentThreadStatus.Unresolved,
            "2026-01-02T00:00:00Z",
          ),
        ],
        false,
      ),
    ).toEqual([["Unresolved", ["newest", "middle", "old"]]]);
  });
});
