import { GetGitLabMergeRequestDiscussionsQuery } from "gql/gitlab/codegen/graphql";
import { AccountType } from "models/account";
import Profile, { AccountState } from "models/profile";
import { CommentThreadStatus } from "models/pull-request-comment";
import transformGitLabCommentThreads from "transformers/gitlab/gitlab-comment-threads";

const domain = "https://gitlab.example.com";

const profile: Profile = {
  id: "user-1",
  avatarUrl: "",
  userName: "me",
  name: "Me",
  type: AccountType.GitLab,
  state: AccountState.Valid,
};

const makeNote = (overrides: Record<string, unknown> = {}) => ({
  id: "gid://gitlab/DiffNote/1",
  body: "Can we rename this?",
  system: false,
  url: "https://gitlab.example.com/group/project/-/merge_requests/42#note_1",
  createdAt: "2026-01-02T00:00:00Z",
  author: {
    name: "Alice",
    username: "alice",
    avatarUrl: "https://example.com/alice.png",
    bot: false,
  },
  userPermissions: { resolveNote: true },
  position: null,
  ...overrides,
});

const makeDiscussion = (overrides: Record<string, unknown> = {}) => ({
  id: "gid://gitlab/Discussion/abc",
  replyId: "gid://gitlab/Discussion/abc",
  resolvable: true,
  resolved: false,
  notes: { pageInfo: { hasNextPage: false }, nodes: [makeNote()] },
  ...overrides,
});

const makeData = (
  discussions: unknown[],
  hasNextPage = false,
): GetGitLabMergeRequestDiscussionsQuery =>
  ({
    project: {
      mergeRequest: {
        id: "gid://gitlab/MergeRequest/1",
        discussions: { pageInfo: { hasNextPage }, nodes: discussions },
      },
    },
  }) as unknown as GetGitLabMergeRequestDiscussionsQuery;

const transform = (data: GetGitLabMergeRequestDiscussionsQuery) =>
  transformGitLabCommentThreads({ profile, domain, data });

describe("transformGitLabCommentThreads", () => {
  it("returns nothing when the merge request is missing", () => {
    expect(
      transform({
        project: { mergeRequest: null },
      } as unknown as GetGitLabMergeRequestDiscussionsQuery),
    ).toEqual({ threads: [], isTruncated: false });
  });

  it.each([
    [{ resolvable: false, resolved: false }, CommentThreadStatus.None],
    [{ resolvable: true, resolved: false }, CommentThreadStatus.Unresolved],
    [{ resolvable: true, resolved: true }, CommentThreadStatus.Resolved],
  ])("maps %p to %s", (flags, status) => {
    const { threads } = transform(makeData([makeDiscussion(flags)]));

    expect(threads[0].status).toBe(status);
  });

  it("maps a general discussion with its reply ref", () => {
    const { threads } = transform(makeData([makeDiscussion()]));

    expect(threads[0]).toEqual({
      id: "gid://gitlab/Discussion/abc",
      status: CommentThreadStatus.Unresolved,
      location: undefined,
      comments: [
        {
          id: "gid://gitlab/DiffNote/1",
          author: {
            name: "Alice",
            avatarUrl: "https://example.com/alice.png",
            isBot: false,
          },
          body: "Can we rename this?",
          createdAt: "2026-01-02T00:00:00Z",
          url: "https://gitlab.example.com/group/project/-/merge_requests/42#note_1",
          isMine: false,
        },
      ],
      url: "https://gitlab.example.com/group/project/-/merge_requests/42#note_1",
      replyRef: {
        provider: AccountType.GitLab,
        noteableId: "gid://gitlab/MergeRequest/1",
        discussionId: "gid://gitlab/Discussion/abc",
      },
      resolveRef: {
        provider: AccountType.GitLab,
        discussionId: "gid://gitlab/Discussion/abc",
      },
      lastActivityAt: "2026-01-02T00:00:00Z",
    });
  });

  it("resolves by discussion id, not the reply id", () => {
    const { threads } = transform(
      makeData([makeDiscussion({ replyId: "gid://gitlab/Discussion/reply" })]),
    );

    expect(threads[0].resolveRef).toEqual({
      provider: AccountType.GitLab,
      discussionId: "gid://gitlab/Discussion/abc",
    });
  });

  it("offers no resolve ref for non-resolvable discussions", () => {
    const { threads } = transform(
      makeData([makeDiscussion({ resolvable: false })]),
    );

    expect(threads[0].resolveRef).toBeUndefined();
  });

  it("offers no resolve ref without the resolve permission", () => {
    const { threads } = transform(
      makeData([
        makeDiscussion({
          notes: {
            pageInfo: { hasNextPage: false },
            nodes: [makeNote({ userPermissions: { resolveNote: false } })],
          },
        }),
      ]),
    );

    expect(threads[0].resolveRef).toBeUndefined();
  });

  it("builds an inline location from the first note's position", () => {
    const { threads } = transform(
      makeData([
        makeDiscussion({
          notes: {
            pageInfo: { hasNextPage: false },
            nodes: [
              makeNote({
                position: {
                  filePath: "old/foo.ts",
                  newPath: "src/foo.ts",
                  newLine: 42,
                  oldLine: 40,
                },
              }),
            ],
          },
        }),
      ]),
    );

    expect(threads[0].location).toEqual({
      path: "src/foo.ts",
      line: 42,
      isOutdated: false,
    });
  });

  it("falls back to filePath and oldLine (comment on a removed line)", () => {
    const { threads } = transform(
      makeData([
        makeDiscussion({
          notes: {
            pageInfo: { hasNextPage: false },
            nodes: [
              makeNote({
                position: {
                  filePath: "src/foo.ts",
                  newPath: null,
                  newLine: null,
                  oldLine: 40,
                },
              }),
            ],
          },
        }),
      ]),
    );

    expect(threads[0].location).toEqual({
      path: "src/foo.ts",
      line: 40,
      isOutdated: false,
    });
  });

  it("drops system notes, and discussions with only system notes", () => {
    const { threads } = transform(
      makeData([
        makeDiscussion({
          id: "MIXED",
          notes: {
            pageInfo: { hasNextPage: false },
            nodes: [
              makeNote({ id: "SYSTEM", system: true }),
              makeNote({ id: "HUMAN" }),
            ],
          },
        }),
        makeDiscussion({
          id: "SYSTEM_ONLY",
          resolvable: false,
          notes: {
            pageInfo: { hasNextPage: false },
            nodes: [makeNote({ system: true, body: "added 1 commit" })],
          },
        }),
      ]),
    );

    expect(threads.map((t) => t.id)).toEqual(["MIXED"]);
    expect(threads[0].comments.map((c) => c.id)).toEqual(["HUMAN"]);
  });

  it("sorts notes oldest-first and tracks the newest as last activity", () => {
    const { threads } = transform(
      makeData([
        makeDiscussion({
          notes: {
            pageInfo: { hasNextPage: false },
            nodes: [
              makeNote({ id: "NEW", createdAt: "2026-01-05T00:00:00Z" }),
              makeNote({ id: "OLD", createdAt: "2026-01-01T00:00:00Z" }),
            ],
          },
        }),
      ]),
    );

    expect(threads[0].comments.map((c) => c.id)).toEqual(["OLD", "NEW"]);
    expect(threads[0].lastActivityAt).toBe("2026-01-05T00:00:00Z");
  });

  it("flags my notes and bots, and resolves relative avatar paths", () => {
    const { threads } = transform(
      makeData([
        makeDiscussion({
          notes: {
            pageInfo: { hasNextPage: false },
            nodes: [
              makeNote({
                id: "MINE",
                author: {
                  name: "Me",
                  username: "me",
                  avatarUrl: "/uploads/-/system/user/avatar/1/me.png",
                  bot: false,
                },
              }),
              makeNote({
                id: "BOT",
                author: {
                  name: "CI bot",
                  username: "project_1_bot",
                  avatarUrl: null,
                  bot: true,
                },
              }),
            ],
          },
        }),
      ]),
    );

    const [mine, bot] = threads[0].comments;
    expect(mine.isMine).toBe(true);
    expect(mine.author.avatarUrl).toBe(
      "https://gitlab.example.com/uploads/-/system/user/avatar/1/me.png",
    );
    expect(bot.isMine).toBe(false);
    expect(bot.author.isBot).toBe(true);
    expect(bot.author.avatarUrl).toBeUndefined();
  });

  it("is not truncated when every page was fetched", () => {
    expect(transform(makeData([makeDiscussion()])).isTruncated).toBe(false);
  });

  it("is truncated when more discussions exist", () => {
    expect(transform(makeData([makeDiscussion()], true)).isTruncated).toBe(
      true,
    );
  });

  it("is truncated when a discussion has more notes", () => {
    const { isTruncated } = transform(
      makeData([
        makeDiscussion({
          notes: { pageInfo: { hasNextPage: true }, nodes: [makeNote()] },
        }),
      ]),
    );

    expect(isTruncated).toBe(true);
  });
});
