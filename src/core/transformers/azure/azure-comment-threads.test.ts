import { AccountType } from "models/account";
import Profile, { AccountState } from "models/profile";
import {
  AzureCommentsRef,
  CommentThreadStatus,
} from "models/pull-request-comment";
import {
  Comment,
  CommentType,
  Thread,
  ThreadStatus,
} from "services/api/azure/models/thread-response";
import transformAzureCommentThreads from "transformers/azure/azure-comment-threads";

const profile: Profile = {
  id: "user-1",
  avatarUrl: "",
  userName: "me@example.com",
  name: "Me",
  type: AccountType.Azure,
  state: AccountState.Valid,
};

const ref: AzureCommentsRef = {
  provider: AccountType.Azure,
  projectId: "project-guid-1",
  repositoryId: "repo-guid-1",
  pullRequestId: 7,
};

const makeComment = (overrides: Partial<Comment> = {}): Comment => ({
  author: { id: "alice-1", displayName: "Alice", descriptor: "" },
  commentType: CommentType.Text,
  content: "Can we rename this?",
  // Azure sends numeric ids even though the response type says string.
  id: 1 as unknown as string,
  isDeleted: false,
  usersLiked: [],
  publishedDate: "2026-01-02T00:00:00Z",
  lastUpdatedDate: "2026-01-02T00:00:00Z",
  parentCommentId: 0,
  lastContentUpdatedDate: "2026-01-02T00:00:00Z",
  ...overrides,
});

const makeThread = (overrides: Partial<Thread> = {}): Thread => ({
  id: 11 as unknown as string,
  comments: [makeComment()],
  identities: [],
  publisedDate: "2026-01-02T00:00:00Z",
  lastUpdatedDate: "2026-01-02T00:00:00Z",
  status: ThreadStatus.Active,
  ...overrides,
});

const transform = (threads: Thread[]) =>
  transformAzureCommentThreads(profile, ref, threads);

describe("transformAzureCommentThreads", () => {
  it.each([
    [ThreadStatus.Active, CommentThreadStatus.Unresolved],
    [ThreadStatus.Pending, CommentThreadStatus.Unresolved],
    [ThreadStatus.Fixed, CommentThreadStatus.Resolved],
    [ThreadStatus.WontFix, CommentThreadStatus.Resolved],
    [ThreadStatus.Closed, CommentThreadStatus.Resolved],
    [ThreadStatus.ByDesign, CommentThreadStatus.Resolved],
    [ThreadStatus.Unknown, CommentThreadStatus.None],
    [undefined, CommentThreadStatus.None],
  ])("maps thread status %s to %s", (status, expected) => {
    const { threads } = transform([
      makeThread({ status: status as ThreadStatus }),
    ]);

    expect(threads[0].status).toBe(expected);
  });

  it("maps a general thread with string ids and a reply ref", () => {
    const { threads, isTruncated } = transform([makeThread()]);

    expect(isTruncated).toBe(false);
    expect(threads[0]).toEqual({
      id: "11",
      status: CommentThreadStatus.Unresolved,
      location: undefined,
      comments: [
        {
          id: "1",
          author: { name: "Alice", avatarUrl: undefined, isBot: false },
          body: "Can we rename this?",
          createdAt: "2026-01-02T00:00:00Z",
          url: undefined,
          isMine: false,
        },
      ],
      url: undefined,
      replyRef: {
        provider: AccountType.Azure,
        projectId: "project-guid-1",
        repositoryId: "repo-guid-1",
        pullRequestId: 7,
        threadId: 11,
        parentCommentId: 1,
      },
      resolveRef: {
        provider: AccountType.Azure,
        projectId: "project-guid-1",
        repositoryId: "repo-guid-1",
        pullRequestId: 7,
        threadId: 11,
      },
      lastActivityAt: "2026-01-02T00:00:00Z",
    });
  });

  it.each([
    [ThreadStatus.Fixed, true],
    [ThreadStatus.Pending, true],
    [ThreadStatus.Unknown, false],
  ])("offers a resolve ref for a %s thread: %s", (status, expected) => {
    const { threads } = transform([makeThread({ status })]);

    expect(threads[0].resolveRef !== undefined).toBe(expected);
  });

  it("builds an inline location from the right side of the diff", () => {
    const { threads } = transform([
      makeThread({
        threadContext: {
          filePath: "/src/foo.ts",
          rightFileStart: { line: 42, offset: 1 },
          leftFileStart: { line: 40, offset: 1 },
        },
      }),
    ]);

    expect(threads[0].location).toEqual({
      path: "/src/foo.ts",
      line: 42,
      isOutdated: false,
    });
  });

  it("falls back to the left side for comments on removed lines", () => {
    const { threads } = transform([
      makeThread({
        threadContext: {
          filePath: "/src/foo.ts",
          rightFileStart: null,
          leftFileStart: { line: 40, offset: 1 },
        },
      }),
    ]);

    expect(threads[0].location?.line).toBe(40);
  });

  it("drops system, code-change and deleted comments, and threads left empty", () => {
    const { threads } = transform([
      makeThread({
        id: "1",
        comments: [
          makeComment({ id: "10", content: "kept" }),
          makeComment({ id: "11", commentType: CommentType.System }),
          makeComment({ id: "12", commentType: CommentType.CodeChange }),
          makeComment({ id: "13", isDeleted: true }),
        ],
      }),
      makeThread({
        id: "2",
        status: ThreadStatus.Unknown,
        comments: [
          makeComment({ commentType: CommentType.System, content: "voted" }),
        ],
      }),
    ]);

    expect(threads.map((t) => t.id)).toEqual(["1"]);
    expect(threads[0].comments.map((c) => c.id)).toEqual(["10"]);
  });

  it("sorts comments oldest-first and replies to the oldest kept comment", () => {
    const { threads } = transform([
      makeThread({
        comments: [
          makeComment({
            id: 3 as unknown as string,
            publishedDate: "2026-01-05T00:00:00Z",
          }),
          makeComment({
            id: 1 as unknown as string,
            isDeleted: true,
            publishedDate: "2026-01-01T00:00:00Z",
          }),
          makeComment({
            id: 2 as unknown as string,
            publishedDate: "2026-01-03T00:00:00Z",
          }),
        ],
      }),
    ]);

    expect(threads[0].comments.map((c) => c.id)).toEqual(["2", "3"]);
    expect(threads[0].lastActivityAt).toBe("2026-01-05T00:00:00Z");
    expect(threads[0].replyRef).toMatchObject({ parentCommentId: 2 });
  });

  it("marks comments by my display name as mine", () => {
    const { threads } = transform([
      makeThread({
        comments: [
          makeComment({
            author: { id: "me-1", displayName: "Me", descriptor: "" },
          }),
        ],
      }),
    ]);

    expect(threads[0].comments[0].isMine).toBe(true);
  });
});
