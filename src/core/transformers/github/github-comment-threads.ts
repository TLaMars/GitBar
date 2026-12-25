/* eslint-disable no-underscore-dangle */
import {
  GetGitHubPullRequestCommentsQuery,
  PullRequestReviewCommentState,
  PullRequestReviewState,
} from "gql/github/codegen/graphql";
import { AccountType } from "models/account";
import Profile from "models/profile";
import {
  CommentThread,
  CommentThreadStatus,
  PullRequestComment,
  PullRequestComments,
} from "models/pull-request-comment";
import cleanCommentBody from "utils/clean-comment-body";

type RawAuthor = {
  __typename: string;
  login: string;
  avatarUrl: unknown;
} | null;

type RawComment = {
  id: string;
  body: string;
  createdAt: unknown;
  url: unknown;
  author?: RawAuthor;
};

const transformComment = (
  profile: Profile,
  comment: RawComment,
  createdAt: unknown = comment.createdAt,
): PullRequestComment => {
  const login = comment.author?.login;

  return {
    id: comment.id,
    author: {
      // A null author is a deleted account; GitHub itself shows it as "ghost".
      name: login ?? "ghost",
      avatarUrl: comment.author?.avatarUrl
        ? String(comment.author.avatarUrl)
        : undefined,
      isBot:
        comment.author?.__typename === "Bot" || (login ?? "").endsWith("[bot]"),
    },
    body: cleanCommentBody(comment.body),
    createdAt: String(createdAt),
    url: comment.url ? String(comment.url) : undefined,
    isMine: login !== undefined && login === profile.userName,
  };
};

const sortOldestFirst = (comments: PullRequestComment[]) =>
  [...comments].sort(
    (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt),
  );

const lastActivity = (comments: PullRequestComment[]) =>
  comments[comments.length - 1].createdAt;

const isTruncatedConnection = (
  connection?: {
    totalCount: number;
    nodes?: unknown[] | null;
  } | null,
) => !!connection && connection.totalCount > (connection.nodes ?? []).length;

const transformGitHubCommentThreads = (
  profile: Profile,
  data: GetGitHubPullRequestCommentsQuery,
): PullRequestComments => {
  const pr = data.node?.__typename === "PullRequest" ? data.node : null;
  if (!pr) return { threads: [], isTruncated: false };

  const reviewThreads = (pr.reviewThreads.nodes ?? []).reduce<CommentThread[]>(
    (acc, thread) => {
      if (!thread) return acc;

      // Pending comments belong to a review the author hasn't submitted yet —
      // nobody else can see them (C6).
      const comments = sortOldestFirst(
        (thread.comments.nodes ?? []).flatMap((comment) =>
          comment &&
          comment.state !== PullRequestReviewCommentState.Pending &&
          !comment.isMinimized
            ? [transformComment(profile, comment)]
            : [],
        ),
      );
      if (comments.length === 0) return acc;

      return [
        ...acc,
        {
          id: thread.id,
          status: thread.isResolved
            ? CommentThreadStatus.Resolved
            : CommentThreadStatus.Unresolved,
          location: {
            path: thread.path,
            // `line` is null once the diff moved past the comment (outdated).
            line: thread.line ?? thread.originalLine ?? undefined,
            isOutdated: thread.isOutdated,
          },
          comments,
          url: comments[0].url,
          replyRef: thread.viewerCanReply
            ? { provider: AccountType.GitHub, threadId: thread.id }
            : undefined,
          resolveRef: (
            thread.isResolved
              ? thread.viewerCanUnresolve
              : thread.viewerCanResolve
          )
            ? { provider: AccountType.GitHub, threadId: thread.id }
            : undefined,
          lastActivityAt: lastActivity(comments),
        },
      ];
    },
    [],
  );

  const conversationThreads = (pr.comments.nodes ?? []).reduce<CommentThread[]>(
    (acc, raw) => {
      if (!raw || raw.isMinimized) return acc;

      const comment = transformComment(profile, raw);
      return [
        ...acc,
        {
          id: comment.id,
          status: CommentThreadStatus.None,
          comments: [comment],
          url: comment.url,
          // GitHub conversations are flat — there is nothing to reply to (C11).
          replyRef: undefined,
          lastActivityAt: comment.createdAt,
        },
      ];
    },
    [],
  );

  const reviewSummaries = (pr.reviews?.nodes ?? []).reduce<CommentThread[]>(
    (acc, review) => {
      if (
        !review ||
        review.state === PullRequestReviewState.Pending ||
        review.isMinimized
      ) {
        return acc;
      }

      // A review's createdAt is when it was started; submittedAt is when
      // others could first see it.
      const comment = transformComment(
        profile,
        review,
        review.submittedAt ?? review.createdAt,
      );
      // Approvals without a message carry no text (C8).
      if (!comment.body) return acc;

      return [
        ...acc,
        {
          id: comment.id,
          status: CommentThreadStatus.None,
          comments: [comment],
          url: comment.url,
          replyRef: undefined,
          lastActivityAt: comment.createdAt,
        },
      ];
    },
    [],
  );

  const isTruncated =
    isTruncatedConnection(pr.reviewThreads) ||
    isTruncatedConnection(pr.comments) ||
    isTruncatedConnection(pr.reviews) ||
    (pr.reviewThreads.nodes ?? []).some((thread) =>
      isTruncatedConnection(thread?.comments),
    );

  return {
    threads: [...reviewThreads, ...conversationThreads, ...reviewSummaries],
    isTruncated,
  };
};

export default transformGitHubCommentThreads;
