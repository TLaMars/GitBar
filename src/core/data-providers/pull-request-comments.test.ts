import MutationAddGitHubComment from "gql/github/mutations/add-comment";
import MutationAddGitHubPullRequestReviewThreadReply from "gql/github/mutations/add-pull-request-review-thread-reply";
import MutationResolveGitHubReviewThread from "gql/github/mutations/resolve-review-thread";
import MutationUnresolveGitHubReviewThread from "gql/github/mutations/unresolve-review-thread";
import QueryGetGitHubPullRequestComments from "gql/github/queries/pull-request-comments";
import MutationCreateGitLabNote from "gql/gitlab/mutations/create-note";
import MutationToggleGitLabDiscussionResolve from "gql/gitlab/mutations/discussion-toggle-resolve";
import QueryGetGitLabMergeRequestDiscussions from "gql/gitlab/queries/merge-request-discussions";
import { AccountType } from "models/account";
import {
  AzureCommentsRef,
  CommentsRef,
  CommentThreadStatus,
  ReplyRef,
  ResolveRef,
} from "models/pull-request-comment";
import azureApi from "services/api/azure/api";
import {
  createGitHubGqlClient,
  createGitLabGqlClient,
} from "utils/graphql-client";

import AzureProvider from "./azure-provider";
import GitHubProvider from "./github-provider";
import GitLabProvider from "./gitlab-provider";

jest.mock("utils/graphql-client", () => ({
  createGitHubGqlClient: jest.fn(),
  createGitLabGqlClient: jest.fn(),
}));

jest.mock("services/api/azure/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), patch: jest.fn(), post: jest.fn() },
}));

const githubCommentsRef: CommentsRef = {
  provider: AccountType.GitHub,
  pullRequestId: "PR_node_1",
};

const gitlabCommentsRef: CommentsRef = {
  provider: AccountType.GitLab,
  projectPath: "group/project",
  iid: "42",
  mergeRequestId: "gid://gitlab/MergeRequest/1",
};

const azureCommentsRef: AzureCommentsRef = {
  provider: AccountType.Azure,
  projectId: "project-guid-1",
  repositoryId: "repo-guid-1",
  pullRequestId: 7,
};

const githubReplyRef: ReplyRef = {
  provider: AccountType.GitHub,
  threadId: "THREAD_1",
};

const gitlabReplyRef: ReplyRef = {
  provider: AccountType.GitLab,
  noteableId: "gid://gitlab/MergeRequest/1",
  discussionId: "gid://gitlab/Discussion/abc",
};

const azureReplyRef: ReplyRef = {
  provider: AccountType.Azure,
  projectId: "project-guid-1",
  repositoryId: "repo-guid-1",
  pullRequestId: 7,
  threadId: 11,
  parentCommentId: 1,
};

const githubResolveRef: ResolveRef = {
  provider: AccountType.GitHub,
  threadId: "THREAD_1",
};

const gitlabResolveRef: ResolveRef = {
  provider: AccountType.GitLab,
  discussionId: "gid://gitlab/Discussion/abc",
};

const azureResolveRef: ResolveRef = {
  provider: AccountType.Azure,
  projectId: "project-guid-1",
  repositoryId: "repo-guid-1",
  pullRequestId: 7,
  threadId: 11,
};

describe("GitHubProvider comments", () => {
  const mockClient = { query: jest.fn(), mutate: jest.fn() };

  const makeProvider = () => {
    (createGitHubGqlClient as jest.Mock).mockReturnValue(mockClient);
    return new GitHubProvider("account-1", {
      accessToken: "token",
      userName: "me",
    });
  };

  beforeEach(() => jest.clearAllMocks());

  it("loads the threads of the pull request node", async () => {
    mockClient.query
      .mockResolvedValueOnce({
        data: {
          viewer: { id: "user-1", avatarUrl: "", login: "me", name: "Me" },
        },
      })
      .mockResolvedValueOnce({
        data: {
          node: {
            __typename: "PullRequest",
            reviewThreads: { totalCount: 0, nodes: [] },
            comments: {
              totalCount: 1,
              nodes: [
                {
                  id: "IC_1",
                  body: "Hello",
                  createdAt: "2026-01-02T00:00:00Z",
                  url: "https://github.com/org/repo/pull/1#issuecomment-1",
                  isMinimized: false,
                  author: { __typename: "User", login: "me", avatarUrl: "" },
                },
              ],
            },
            reviews: { totalCount: 0, nodes: [] },
          },
        },
      });

    const result =
      await makeProvider().getPullRequestComments(githubCommentsRef);

    expect(mockClient.query).toHaveBeenLastCalledWith(
      expect.objectContaining({
        query: QueryGetGitHubPullRequestComments,
        variables: { id: "PR_node_1" },
        fetchPolicy: "no-cache",
      }),
    );
    expect(result.threads).toHaveLength(1);
    expect(result.threads[0].status).toBe(CommentThreadStatus.None);
    expect(result.threads[0].comments[0].isMine).toBe(true);
  });

  it("replies to a review thread", async () => {
    mockClient.mutate.mockResolvedValue({
      data: { addPullRequestReviewThreadReply: { comment: { id: "RC_2" } } },
    });

    await makeProvider().replyToCommentThread(githubReplyRef, "Done");

    expect(mockClient.mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        mutation: MutationAddGitHubPullRequestReviewThreadReply,
        variables: {
          input: { pullRequestReviewThreadId: "THREAD_1", body: "Done" },
        },
      }),
    );
  });

  it("adds a conversation comment on the pull request", async () => {
    mockClient.mutate.mockResolvedValue({
      data: { addComment: { commentEdge: { node: { id: "IC_2" } } } },
    });

    await makeProvider().addPullRequestComment(githubCommentsRef, "Hi");

    expect(mockClient.mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        mutation: MutationAddGitHubComment,
        variables: { input: { subjectId: "PR_node_1", body: "Hi" } },
      }),
    );
  });

  it.each([
    [true, MutationResolveGitHubReviewThread],
    [false, MutationUnresolveGitHubReviewThread],
  ])("sets the thread resolved=%s", async (resolved, mutation) => {
    mockClient.mutate.mockResolvedValue({ data: {} });

    await makeProvider().setCommentThreadResolved(githubResolveRef, resolved);

    expect(mockClient.mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        mutation,
        variables: { input: { threadId: "THREAD_1" } },
      }),
    );
  });

  it("rejects refs from another provider without making a request", async () => {
    const provider = makeProvider();

    await expect(
      provider.setCommentThreadResolved(gitlabResolveRef, true),
    ).rejects.toThrow("cannot resolve threads on this pull request");
    await expect(
      provider.getPullRequestComments(gitlabCommentsRef),
    ).rejects.toThrow("pull request comments cannot be loaded");
    await expect(
      provider.replyToCommentThread(azureReplyRef, "x"),
    ).rejects.toThrow("cannot comment on this pull request");
    await expect(
      provider.addPullRequestComment(azureCommentsRef, "x"),
    ).rejects.toThrow("cannot comment on this pull request");
    expect(mockClient.query).not.toHaveBeenCalled();
    expect(mockClient.mutate).not.toHaveBeenCalled();
  });
});

describe("GitLabProvider comments", () => {
  const mockClient = { query: jest.fn(), mutate: jest.fn() };

  const makeProvider = () => {
    (createGitLabGqlClient as jest.Mock).mockReturnValue(mockClient);
    return new GitLabProvider("account-2", {
      privateToken: "token",
      domain: "https://gitlab.com",
      userName: "me",
    });
  };

  const currentUserResponse = {
    data: {
      currentUser: {
        id: "gid://gitlab/User/1",
        avatarUrl: "",
        username: "me",
        name: "Me",
      },
    },
  };

  beforeEach(() => jest.clearAllMocks());

  it("loads the discussions of the merge request", async () => {
    mockClient.query
      .mockResolvedValueOnce(currentUserResponse)
      .mockResolvedValueOnce({
        data: {
          project: {
            mergeRequest: {
              id: "gid://gitlab/MergeRequest/1",
              discussions: {
                pageInfo: { hasNextPage: true },
                nodes: [],
              },
            },
          },
        },
      });

    const result =
      await makeProvider().getPullRequestComments(gitlabCommentsRef);

    expect(mockClient.query).toHaveBeenLastCalledWith(
      expect.objectContaining({
        query: QueryGetGitLabMergeRequestDiscussions,
        variables: { projectPath: "group/project", iid: "42" },
      }),
    );
    expect(result).toEqual({ threads: [], isTruncated: true });
  });

  it("throws when the merge request cannot be found", async () => {
    mockClient.query
      .mockResolvedValueOnce(currentUserResponse)
      .mockResolvedValueOnce({ data: { project: { mergeRequest: null } } });

    await expect(
      makeProvider().getPullRequestComments(gitlabCommentsRef),
    ).rejects.toThrow("merge request not found");
  });

  it("replies inside the discussion", async () => {
    mockClient.mutate.mockResolvedValue({
      data: { createNote: { errors: [], note: { id: "gid://gitlab/Note/2" } } },
    });

    await makeProvider().replyToCommentThread(gitlabReplyRef, "Done");

    expect(mockClient.mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        mutation: MutationCreateGitLabNote,
        variables: {
          input: {
            noteableId: "gid://gitlab/MergeRequest/1",
            discussionId: "gid://gitlab/Discussion/abc",
            body: "Done",
          },
        },
      }),
    );
  });

  it("adds a top-level note on the merge request", async () => {
    mockClient.mutate.mockResolvedValue({
      data: { createNote: { errors: [], note: { id: "gid://gitlab/Note/3" } } },
    });

    await makeProvider().addPullRequestComment(gitlabCommentsRef, "Hi");

    expect(mockClient.mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        mutation: MutationCreateGitLabNote,
        variables: {
          input: { noteableId: "gid://gitlab/MergeRequest/1", body: "Hi" },
        },
      }),
    );
  });

  it("surfaces payload errors as thrown errors", async () => {
    mockClient.mutate.mockResolvedValue({
      data: { createNote: { errors: ["Note can't be blank"], note: null } },
    });

    await expect(
      makeProvider().addPullRequestComment(gitlabCommentsRef, "Hi"),
    ).rejects.toThrow("Note can't be blank");
    await expect(
      makeProvider().replyToCommentThread(gitlabReplyRef, "Hi"),
    ).rejects.toThrow("Note can't be blank");
  });

  it.each([true, false])(
    "toggles the discussion resolved=%s",
    async (resolved) => {
      mockClient.mutate.mockResolvedValue({
        data: { discussionToggleResolve: { errors: [], discussion: null } },
      });

      await makeProvider().setCommentThreadResolved(gitlabResolveRef, resolved);

      expect(mockClient.mutate).toHaveBeenCalledWith(
        expect.objectContaining({
          mutation: MutationToggleGitLabDiscussionResolve,
          variables: {
            input: { id: "gid://gitlab/Discussion/abc", resolve: resolved },
          },
        }),
      );
    },
  );

  it("surfaces resolve payload errors as thrown errors", async () => {
    mockClient.mutate.mockResolvedValue({
      data: {
        discussionToggleResolve: {
          errors: ["Discussion can't be resolved"],
          discussion: null,
        },
      },
    });

    await expect(
      makeProvider().setCommentThreadResolved(gitlabResolveRef, true),
    ).rejects.toThrow("Discussion can't be resolved");
  });

  it("rejects refs from another provider without making a request", async () => {
    const provider = makeProvider();

    await expect(
      provider.setCommentThreadResolved(azureResolveRef, true),
    ).rejects.toThrow("cannot resolve threads on this merge request");
    await expect(
      provider.getPullRequestComments(azureCommentsRef),
    ).rejects.toThrow("pull request comments cannot be loaded");
    await expect(
      provider.replyToCommentThread(githubReplyRef, "x"),
    ).rejects.toThrow("cannot comment on this merge request");
    await expect(
      provider.addPullRequestComment(githubCommentsRef, "x"),
    ).rejects.toThrow("cannot comment on this merge request");
    expect(mockClient.query).not.toHaveBeenCalled();
    expect(mockClient.mutate).not.toHaveBeenCalled();
  });
});

describe("AzureProvider comments", () => {
  const makeProvider = () =>
    new AzureProvider("account-3", { token: "token", organization: "org" });

  beforeEach(() => jest.clearAllMocks());

  it("loads the pull request threads", async () => {
    (azureApi.get as jest.Mock)
      .mockResolvedValueOnce({
        data: { id: "me-1", emailAddress: "me@example.com", displayName: "Me" },
      })
      .mockResolvedValueOnce({ data: { value: [], count: 0 } });

    const result =
      await makeProvider().getPullRequestComments(azureCommentsRef);

    expect(azureApi.get).toHaveBeenLastCalledWith(
      "/:organization/:projectId/_apis/git/repositories/:repositoryId/pullrequests/:pullRequesId/threads",
      expect.objectContaining({
        params: expect.objectContaining({
          organization: "org",
          projectId: "project-guid-1",
          repositoryId: "repo-guid-1",
          pullRequesId: "7",
          "api-version": "7.1",
        }),
      }),
    );
    expect(result).toEqual({ threads: [], isTruncated: false });
  });

  it("replies to the thread's root comment", async () => {
    (azureApi.post as jest.Mock).mockResolvedValue({
      data: {},
      status: 200,
      redirected: false,
    });

    await makeProvider().replyToCommentThread(azureReplyRef, "Done");

    expect(azureApi.post).toHaveBeenCalledWith(
      "/:organization/:projectId/_apis/git/repositories/:repositoryId/pullrequests/:pullRequestId/threads/:threadId/comments",
      { content: "Done", parentCommentId: 1, commentType: 1 },
      expect.objectContaining({
        params: expect.objectContaining({
          organization: "org",
          projectId: "project-guid-1",
          repositoryId: "repo-guid-1",
          pullRequestId: "7",
          threadId: "11",
          "api-version": "7.1",
        }),
      }),
    );
  });

  it("creates a new active thread for a new comment", async () => {
    (azureApi.post as jest.Mock).mockResolvedValue({
      data: {},
      status: 200,
      redirected: false,
    });

    await makeProvider().addPullRequestComment(azureCommentsRef, "Hi");

    expect(azureApi.post).toHaveBeenCalledWith(
      "/:organization/:projectId/_apis/git/repositories/:repositoryId/pullrequests/:pullRequestId/threads",
      {
        comments: [{ parentCommentId: 0, content: "Hi", commentType: 1 }],
        status: 1,
      },
      expect.objectContaining({
        params: expect.objectContaining({
          organization: "org",
          projectId: "project-guid-1",
          repositoryId: "repo-guid-1",
          pullRequestId: "7",
          "api-version": "7.1",
        }),
      }),
    );
  });

  it("surfaces Azure's own reason for refusing the comment", async () => {
    (azureApi.post as jest.Mock).mockRejectedValue({
      statusCode: 403,
      message: "POST https://dev.azure.com/… failed: 403 Forbidden",
      apiMessage:
        "TF401027: You need the Git 'PullRequestContribute' permission to perform this action.",
    });

    await expect(
      makeProvider().addPullRequestComment(azureCommentsRef, "Hi"),
    ).rejects.toThrow("TF401027");
  });

  it("maps API failures without a body to a readable error", async () => {
    (azureApi.post as jest.Mock).mockRejectedValue({
      statusCode: 500,
      message: "500 Internal Server Error",
    });

    await expect(
      makeProvider().replyToCommentThread(azureReplyRef, "Done"),
    ).rejects.toThrow("failed with a 500");
  });

  it.each([
    [true, 2],
    [false, 1],
  ])(
    "patches the thread resolved=%s to status %d",
    async (resolved, status) => {
      (azureApi.patch as jest.Mock).mockResolvedValue({
        data: {},
        status: 200,
        redirected: false,
      });

      await makeProvider().setCommentThreadResolved(azureResolveRef, resolved);

      expect(azureApi.patch).toHaveBeenCalledWith(
        "/:organization/:projectId/_apis/git/repositories/:repositoryId/pullrequests/:pullRequestId/threads/:threadId",
        { status },
        expect.objectContaining({
          params: expect.objectContaining({
            organization: "org",
            projectId: "project-guid-1",
            repositoryId: "repo-guid-1",
            pullRequestId: "7",
            threadId: "11",
            "api-version": "7.1",
          }),
        }),
      );
    },
  );

  it("rejects refs from another provider without making a request", async () => {
    const provider = makeProvider();

    await expect(
      provider.setCommentThreadResolved(githubResolveRef, true),
    ).rejects.toThrow("cannot resolve threads on this pull request");
    await expect(
      provider.getPullRequestComments(githubCommentsRef),
    ).rejects.toThrow("pull request comments cannot be loaded");
    await expect(
      provider.replyToCommentThread(gitlabReplyRef, "x"),
    ).rejects.toThrow("cannot comment on this pull request");
    await expect(
      provider.addPullRequestComment(gitlabCommentsRef, "x"),
    ).rejects.toThrow("cannot comment on this pull request");
    expect(azureApi.get).not.toHaveBeenCalled();
    expect(azureApi.post).not.toHaveBeenCalled();
    expect(azureApi.patch).not.toHaveBeenCalled();
  });
});
