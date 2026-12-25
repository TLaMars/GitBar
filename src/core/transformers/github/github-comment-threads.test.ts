import {
  GetGitHubPullRequestCommentsQuery,
  PullRequestReviewCommentState,
  PullRequestReviewState,
} from "gql/github/codegen/graphql";
import { AccountType } from "models/account";
import Profile, { AccountState } from "models/profile";
import { CommentThreadStatus } from "models/pull-request-comment";
import transformGitHubCommentThreads from "transformers/github/github-comment-threads";

const profile: Profile = {
  id: "user-1",
  avatarUrl: "",
  userName: "me",
  name: "Me",
  type: AccountType.GitHub,
  state: AccountState.Valid,
};

const user = (login: string) => ({
  __typename: "User",
  login,
  avatarUrl: `https://avatars.example.com/${login}`,
});

const makeReviewComment = (overrides: Record<string, unknown> = {}) => ({
  id: "RC_1",
  body: "Can we rename this?",
  createdAt: "2026-01-02T00:00:00Z",
  url: "https://github.com/org/repo/pull/1#discussion_r1",
  state: PullRequestReviewCommentState.Submitted,
  isMinimized: false,
  author: user("alice"),
  ...overrides,
});

const makeThread = (overrides: Record<string, unknown> = {}) => ({
  id: "THREAD_1",
  isResolved: false,
  isOutdated: false,
  path: "src/foo.ts",
  line: 42,
  originalLine: 40,
  viewerCanReply: true,
  viewerCanResolve: true,
  viewerCanUnresolve: false,
  comments: { totalCount: 1, nodes: [makeReviewComment()] },
  ...overrides,
});

const makeIssueComment = (overrides: Record<string, unknown> = {}) => ({
  id: "IC_1",
  body: "Looks good overall",
  createdAt: "2026-01-03T00:00:00Z",
  url: "https://github.com/org/repo/pull/1#issuecomment-1",
  isMinimized: false,
  author: user("bob"),
  ...overrides,
});

const makeReview = (overrides: Record<string, unknown> = {}) => ({
  id: "REVIEW_1",
  body: "Some general remarks",
  state: PullRequestReviewState.Commented,
  createdAt: "2026-01-04T00:00:00Z",
  submittedAt: "2026-01-05T00:00:00Z",
  url: "https://github.com/org/repo/pull/1#pullrequestreview-1",
  isMinimized: false,
  author: user("carol"),
  ...overrides,
});

const connection = (nodes: unknown[], totalCount = nodes.length) => ({
  totalCount,
  nodes,
});

const makeData = ({
  threads = [] as unknown[],
  comments = [] as unknown[],
  reviews = [] as unknown[],
  threadsTotal,
  commentsTotal,
  reviewsTotal,
}: {
  threads?: unknown[];
  comments?: unknown[];
  reviews?: unknown[];
  threadsTotal?: number;
  commentsTotal?: number;
  reviewsTotal?: number;
} = {}) =>
  ({
    node: {
      __typename: "PullRequest",
      reviewThreads: connection(threads, threadsTotal),
      comments: connection(comments, commentsTotal),
      reviews: connection(reviews, reviewsTotal),
    },
  }) as unknown as GetGitHubPullRequestCommentsQuery;

describe("transformGitHubCommentThreads", () => {
  it("returns nothing when the node is not a pull request", () => {
    const data = {
      node: { __typename: "Issue" },
    } as unknown as GetGitHubPullRequestCommentsQuery;

    expect(transformGitHubCommentThreads(profile, data)).toEqual({
      threads: [],
      isTruncated: false,
    });
  });

  it("maps review thread resolution to unresolved / resolved", () => {
    const { threads } = transformGitHubCommentThreads(
      profile,
      makeData({
        threads: [
          makeThread({ id: "OPEN", isResolved: false }),
          makeThread({ id: "DONE", isResolved: true }),
        ],
      }),
    );

    expect(threads.map((t) => [t.id, t.status])).toEqual([
      ["OPEN", CommentThreadStatus.Unresolved],
      ["DONE", CommentThreadStatus.Resolved],
    ]);
  });

  it("maps a review thread with its location, url and reply ref", () => {
    const { threads } = transformGitHubCommentThreads(
      profile,
      makeData({ threads: [makeThread({ isOutdated: true })] }),
    );

    expect(threads[0]).toEqual({
      id: "THREAD_1",
      status: CommentThreadStatus.Unresolved,
      location: { path: "src/foo.ts", line: 42, isOutdated: true },
      comments: [
        {
          id: "RC_1",
          author: {
            name: "alice",
            avatarUrl: "https://avatars.example.com/alice",
            isBot: false,
          },
          body: "Can we rename this?",
          createdAt: "2026-01-02T00:00:00Z",
          url: "https://github.com/org/repo/pull/1#discussion_r1",
          isMine: false,
        },
      ],
      url: "https://github.com/org/repo/pull/1#discussion_r1",
      replyRef: { provider: AccountType.GitHub, threadId: "THREAD_1" },
      resolveRef: { provider: AccountType.GitHub, threadId: "THREAD_1" },
      lastActivityAt: "2026-01-02T00:00:00Z",
    });
  });

  it("falls back to originalLine when the line is gone", () => {
    const { threads } = transformGitHubCommentThreads(
      profile,
      makeData({ threads: [makeThread({ line: null, originalLine: 40 })] }),
    );

    expect(threads[0].location?.line).toBe(40);
  });

  it("omits the reply ref when the viewer cannot reply", () => {
    const { threads } = transformGitHubCommentThreads(
      profile,
      makeData({ threads: [makeThread({ viewerCanReply: false })] }),
    );

    expect(threads[0].replyRef).toBeUndefined();
  });

  it.each([
    ["resolve an open thread", false, { viewerCanResolve: true }, true],
    ["resolve an open thread", false, { viewerCanResolve: false }, false],
    ["un-resolve a resolved thread", true, { viewerCanUnresolve: true }, true],
    [
      "un-resolve a resolved thread",
      true,
      { viewerCanResolve: true, viewerCanUnresolve: false },
      false,
    ],
  ])(
    "offers a resolve ref only when the viewer may %s",
    (_, isResolved, permissions, expected) => {
      const { threads } = transformGitHubCommentThreads(
        profile,
        makeData({ threads: [makeThread({ isResolved, ...permissions })] }),
      );

      expect(threads[0].resolveRef !== undefined).toBe(expected);
    },
  );

  it("drops pending and minimized review comments, and threads left empty", () => {
    const { threads } = transformGitHubCommentThreads(
      profile,
      makeData({
        threads: [
          makeThread({
            id: "MIXED",
            comments: connection([
              makeReviewComment({ id: "KEEP" }),
              makeReviewComment({
                id: "PENDING",
                state: PullRequestReviewCommentState.Pending,
              }),
              makeReviewComment({ id: "HIDDEN", isMinimized: true }),
            ]),
          }),
          makeThread({
            id: "ALL_PENDING",
            comments: connection([
              makeReviewComment({
                state: PullRequestReviewCommentState.Pending,
              }),
            ]),
          }),
        ],
      }),
    );

    expect(threads.map((t) => t.id)).toEqual(["MIXED"]);
    expect(threads[0].comments.map((c) => c.id)).toEqual(["KEEP"]);
  });

  it("sorts comments oldest-first and tracks the newest as last activity", () => {
    const { threads } = transformGitHubCommentThreads(
      profile,
      makeData({
        threads: [
          makeThread({
            comments: connection([
              makeReviewComment({
                id: "NEW",
                createdAt: "2026-01-05T00:00:00Z",
              }),
              makeReviewComment({
                id: "OLD",
                createdAt: "2026-01-01T00:00:00Z",
              }),
            ]),
          }),
        ],
      }),
    );

    expect(threads[0].comments.map((c) => c.id)).toEqual(["OLD", "NEW"]);
    expect(threads[0].lastActivityAt).toBe("2026-01-05T00:00:00Z");
    expect(threads[0].url).toBe(threads[0].comments[0].url);
  });

  it("turns each conversation comment into a flat, non-resolvable thread", () => {
    const { threads } = transformGitHubCommentThreads(
      profile,
      makeData({
        comments: [
          makeIssueComment(),
          makeIssueComment({ id: "IC_HIDDEN", isMinimized: true }),
        ],
      }),
    );

    expect(threads).toHaveLength(1);
    expect(threads[0]).toMatchObject({
      id: "IC_1",
      status: CommentThreadStatus.None,
      url: "https://github.com/org/repo/pull/1#issuecomment-1",
      lastActivityAt: "2026-01-03T00:00:00Z",
    });
    expect(threads[0].location).toBeUndefined();
    expect(threads[0].replyRef).toBeUndefined();
    expect(threads[0].resolveRef).toBeUndefined();
  });

  it("shows submitted reviews with a body, dated by submission", () => {
    const { threads } = transformGitHubCommentThreads(
      profile,
      makeData({
        reviews: [
          makeReview(),
          makeReview({ id: "PENDING", state: PullRequestReviewState.Pending }),
          makeReview({ id: "HIDDEN", isMinimized: true }),
          makeReview({
            id: "EMPTY",
            state: PullRequestReviewState.Approved,
            body: "",
          }),
          makeReview({ id: "ONLY_META", body: "<!-- bot metadata -->\n" }),
        ],
      }),
    );

    expect(threads.map((t) => t.id)).toEqual(["REVIEW_1"]);
    expect(threads[0].status).toBe(CommentThreadStatus.None);
    expect(threads[0].replyRef).toBeUndefined();
    expect(threads[0].comments[0].createdAt).toBe("2026-01-05T00:00:00Z");
  });

  it("dates a review by createdAt when submittedAt is missing", () => {
    const { threads } = transformGitHubCommentThreads(
      profile,
      makeData({ reviews: [makeReview({ submittedAt: null })] }),
    );

    expect(threads[0].lastActivityAt).toBe("2026-01-04T00:00:00Z");
  });

  it("flags my comments, bots and deleted users", () => {
    const { threads } = transformGitHubCommentThreads(
      profile,
      makeData({
        comments: [
          makeIssueComment({ id: "MINE", author: user("me") }),
          makeIssueComment({
            id: "BOT",
            author: { __typename: "Bot", login: "ci", avatarUrl: "x" },
          }),
          makeIssueComment({ id: "APP", author: user("renovate[bot]") }),
          makeIssueComment({ id: "GHOST", author: null }),
        ],
      }),
    );

    const authors = Object.fromEntries(
      threads.map((t) => [t.id, t.comments[0]]),
    );
    expect(authors.MINE.isMine).toBe(true);
    expect(authors.MINE.author.isBot).toBe(false);
    expect(authors.BOT.author.isBot).toBe(true);
    expect(authors.APP.author.isBot).toBe(true);
    expect(authors.GHOST.author).toEqual({
      name: "ghost",
      avatarUrl: undefined,
      isBot: false,
    });
    expect(authors.GHOST.isMine).toBe(false);
  });

  it("strips HTML comments from bodies", () => {
    const { threads } = transformGitHubCommentThreads(
      profile,
      makeData({
        comments: [makeIssueComment({ body: "<!-- meta -->\nCoverage 80%" })],
      }),
    );

    expect(threads[0].comments[0].body).toBe("Coverage 80%");
  });

  it("is not truncated when every connection was fetched in full", () => {
    const result = transformGitHubCommentThreads(
      profile,
      makeData({
        threads: [makeThread()],
        comments: [makeIssueComment()],
        reviews: [makeReview()],
      }),
    );

    expect(result.isTruncated).toBe(false);
  });

  it.each([
    ["review threads", { threads: [makeThread()], threadsTotal: 101 }],
    [
      "conversation comments",
      { comments: [makeIssueComment()], commentsTotal: 101 },
    ],
    ["reviews", { reviews: [makeReview()], reviewsTotal: 51 }],
    [
      "comments of a thread",
      {
        threads: [
          makeThread({ comments: connection([makeReviewComment()], 51) }),
        ],
      },
    ],
  ])("is truncated when more %s exist than were fetched", (_, input) => {
    expect(
      transformGitHubCommentThreads(profile, makeData(input)).isTruncated,
    ).toBe(true);
  });

  it("counts filtered-out comments when checking truncation", () => {
    const result = transformGitHubCommentThreads(
      profile,
      makeData({
        comments: [makeIssueComment({ isMinimized: true })],
        commentsTotal: 1,
      }),
    );

    expect(result).toEqual({ threads: [], isTruncated: false });
  });
});
