import { PullRequestMergeMethod } from "gql/github/codegen/graphql";
import MutationAddGitHubComment from "gql/github/mutations/add-comment";
import MutationAddGitHubPullRequestReviewThreadReply from "gql/github/mutations/add-pull-request-review-thread-reply";
import MutationMergeGitHubPullRequest from "gql/github/mutations/merge-pull-request";
import MutationResolveGitHubReviewThread from "gql/github/mutations/resolve-review-thread";
import MutationUnresolveGitHubReviewThread from "gql/github/mutations/unresolve-review-thread";
import QueryGetGithubIssues from "gql/github/queries/issues";
import QueryGetGitHubPullRequestComments from "gql/github/queries/pull-request-comments";
import QueryGetGithubPullRequests from "gql/github/queries/pull-requests";
import QueryGetGitHubViewer from "gql/github/queries/viewer";
import { AccountType } from "models/account";
import { GitHubAuth } from "models/auth";
import { AccountState } from "models/profile";
import { MergeRef } from "models/pull-request";
import { CommentsRef, ReplyRef, ResolveRef } from "models/pull-request-comment";
import transformGitHubCommentThreads from "transformers/github/github-comment-threads";
import transformGithubIssue from "transformers/github/github-issue";
import transformGithubPullRequest from "transformers/github/github-pull-request";
import { createGitHubGqlClient } from "utils/graphql-client";

import BaseProvider from "./base-provider";

class GitHubProvider extends BaseProvider {
  auth: GitHubAuth;

  constructor(id: string, auth: GitHubAuth) {
    super(id, auth, auth.userName, AccountType.GitHub);
    this.auth = auth;
    this.client = createGitHubGqlClient(this.auth.accessToken);
  }

  async getProfile() {
    if (!this.profile) {
      const data = await this.query(QueryGetGitHubViewer);

      this.profile = {
        id: data.viewer.id,
        avatarUrl: data.viewer.avatarUrl,
        userName: data.viewer.login,
        name: data.viewer.name ?? "",
        type: this.accountType,
        state: AccountState.Valid,
      };
    }

    return this.profile;
  }

  async getPullRequests() {
    const profile = await this.getProfile();
    const data = await this.query(QueryGetGithubPullRequests);

    return transformGithubPullRequest(profile, data)
      .filter(
        (pr, index, self) => index === self.findIndex((p) => p.id === pr.id),
      )
      .map((pr) => ({ ...pr, accountId: this.id }));
  }

  async mergePullRequest(mergeRef: MergeRef) {
    if (mergeRef.provider !== AccountType.GitHub) {
      throw new Error(
        `${this.accountType} ${this.userIdentifier}: pull request cannot be merged by this account`,
      );
    }

    await this.mutate(MutationMergeGitHubPullRequest, {
      input: {
        pullRequestId: mergeRef.pullRequestId,
        mergeMethod: mergeRef.mergeMethod as PullRequestMergeMethod,
        expectedHeadOid: mergeRef.expectedHeadOid,
      },
    });
  }

  async getPullRequestComments(ref: CommentsRef) {
    if (ref.provider !== AccountType.GitHub) {
      throw new Error(
        `${this.accountType} ${this.userIdentifier}: pull request comments cannot be loaded by this account`,
      );
    }

    const profile = await this.getProfile();
    const data = await this.queryWithVariables(
      QueryGetGitHubPullRequestComments,
      { id: ref.pullRequestId },
    );

    return transformGitHubCommentThreads(profile, data);
  }

  async replyToCommentThread(ref: ReplyRef, body: string) {
    if (ref.provider !== AccountType.GitHub) {
      throw new Error(
        `${this.accountType} ${this.userIdentifier}: cannot comment on this pull request with this account`,
      );
    }

    await this.mutate(MutationAddGitHubPullRequestReviewThreadReply, {
      input: { pullRequestReviewThreadId: ref.threadId, body },
    });
  }

  async addPullRequestComment(ref: CommentsRef, body: string) {
    if (ref.provider !== AccountType.GitHub) {
      throw new Error(
        `${this.accountType} ${this.userIdentifier}: cannot comment on this pull request with this account`,
      );
    }

    await this.mutate(MutationAddGitHubComment, {
      input: { subjectId: ref.pullRequestId, body },
    });
  }

  async setCommentThreadResolved(ref: ResolveRef, resolved: boolean) {
    if (ref.provider !== AccountType.GitHub) {
      throw new Error(
        `${this.accountType} ${this.userIdentifier}: cannot resolve threads on this pull request with this account`,
      );
    }

    const input = { threadId: ref.threadId };
    if (resolved) {
      await this.mutate(MutationResolveGitHubReviewThread, { input });
    } else {
      await this.mutate(MutationUnresolveGitHubReviewThread, { input });
    }
  }

  async getIssues() {
    const data = await this.query(QueryGetGithubIssues);

    const repoIssues =
      data.viewer.repositories.nodes
        ?.flatMap((repo) => repo?.issues.nodes)
        .filter((issue) => issue != null)
        .map((issue) => transformGithubIssue(issue)) ?? [];

    const viewerIssues =
      data.viewer.issues.nodes
        ?.filter((issue) => issue != null)
        .map((issue) => transformGithubIssue(issue)) ?? [];

    return [...repoIssues, ...viewerIssues]
      .filter(
        (issue, index, self) =>
          index === self.findIndex((i) => i.id === issue.id),
      )
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );
  }
}

export default GitHubProvider;
