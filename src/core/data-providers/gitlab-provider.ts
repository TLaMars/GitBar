import { CreateNoteInput } from "gql/gitlab/codegen/graphql";
import MutationCreateGitLabNote from "gql/gitlab/mutations/create-note";
import MutationToggleGitLabDiscussionResolve from "gql/gitlab/mutations/discussion-toggle-resolve";
import MutationAcceptGitLabMergeRequest from "gql/gitlab/mutations/merge-request-accept";
import QueryGetGitLabCurrentUser from "gql/gitlab/queries/current-user";
import QueryGetGitLabMergeRequestDiscussions from "gql/gitlab/queries/merge-request-discussions";
import QueryGetGitLabPullRequests from "gql/gitlab/queries/pull-requests";
import { AccountType } from "models/account";
import { GitLabAuth } from "models/auth";
import { AccountState } from "models/profile";
import { MergeRef } from "models/pull-request";
import { CommentsRef, ReplyRef, ResolveRef } from "models/pull-request-comment";
import transformGitLabCommentThreads from "transformers/gitlab/gitlab-comment-threads";
import transformGitLabPullRequest from "transformers/gitlab/gitlab-pull-request";
import { createGitLabGqlClient } from "utils/graphql-client";

import BaseProvider from "./base-provider";

class GitLabProvider extends BaseProvider {
  auth: GitLabAuth;

  constructor(id: string, auth: GitLabAuth) {
    super(id, auth, auth.userName, AccountType.GitLab);
    this.auth = auth;
    this.client = createGitLabGqlClient(auth.domain, auth.privateToken);
  }

  async getProfile() {
    if (!this.profile) {
      const data = await this.query(QueryGetGitLabCurrentUser);

      const avatarUrl = data.currentUser?.avatarUrl?.includes("https")
        ? data.currentUser.avatarUrl
        : `${this.auth.domain}${data.currentUser?.avatarUrl}`;

      this.profile = {
        id: data.currentUser?.id ?? "",
        avatarUrl,
        userName: data.currentUser?.username ?? "",
        name: data.currentUser?.name ?? "",
        type: this.accountType,
        state: AccountState.Valid,
        provider: this.auth.domain.replace("https://", ""),
      };
    }

    return this.profile;
  }

  async getPullRequests() {
    const profile = await this.getProfile();
    const data = await this.query(QueryGetGitLabPullRequests);

    return transformGitLabPullRequest({
      profile,
      domain: this.auth.domain,
      data,
    })
      .filter(
        (pr, index, self) => index === self.findIndex((p) => p.id === pr.id),
      )
      .map((pr) => ({ ...pr, accountId: this.id }));
  }

  async mergePullRequest(mergeRef: MergeRef) {
    if (mergeRef.provider !== AccountType.GitLab) {
      throw new Error(
        `${this.accountType} ${this.userIdentifier}: merge request cannot be merged by this account`,
      );
    }

    const data = await this.mutate(MutationAcceptGitLabMergeRequest, {
      input: {
        projectPath: mergeRef.projectPath,
        iid: mergeRef.iid,
        sha: mergeRef.sha,
      },
    });

    const errors = data.mergeRequestAccept?.errors ?? [];
    if (errors.length > 0) {
      throw new Error(
        `${this.accountType} ${this.userIdentifier}: ${errors.join(", ")}`,
      );
    }
  }

  async getPullRequestComments(ref: CommentsRef) {
    if (ref.provider !== AccountType.GitLab) {
      throw new Error(
        `${this.accountType} ${this.userIdentifier}: pull request comments cannot be loaded by this account`,
      );
    }

    const profile = await this.getProfile();
    const data = await this.queryWithVariables(
      QueryGetGitLabMergeRequestDiscussions,
      { projectPath: ref.projectPath, iid: ref.iid },
    );

    if (!data.project?.mergeRequest) {
      throw new Error(
        `${this.accountType} ${this.userIdentifier}: merge request not found`,
      );
    }

    return transformGitLabCommentThreads({
      profile,
      domain: this.auth.domain,
      data,
    });
  }

  async replyToCommentThread(ref: ReplyRef, body: string) {
    if (ref.provider !== AccountType.GitLab) {
      throw new Error(
        `${this.accountType} ${this.userIdentifier}: cannot comment on this merge request with this account`,
      );
    }

    await this.#createNote({
      noteableId: ref.noteableId,
      discussionId: ref.discussionId,
      body,
    });
  }

  async addPullRequestComment(ref: CommentsRef, body: string) {
    if (ref.provider !== AccountType.GitLab) {
      throw new Error(
        `${this.accountType} ${this.userIdentifier}: cannot comment on this merge request with this account`,
      );
    }

    await this.#createNote({ noteableId: ref.mergeRequestId, body });
  }

  async setCommentThreadResolved(ref: ResolveRef, resolved: boolean) {
    if (ref.provider !== AccountType.GitLab) {
      throw new Error(
        `${this.accountType} ${this.userIdentifier}: cannot resolve threads on this merge request with this account`,
      );
    }

    const data = await this.mutate(MutationToggleGitLabDiscussionResolve, {
      input: { id: ref.discussionId, resolve: resolved },
    });

    const errors = data.discussionToggleResolve?.errors ?? [];
    if (errors.length > 0) {
      throw new Error(
        `${this.accountType} ${this.userIdentifier}: ${errors.join(", ")}`,
      );
    }
  }

  async #createNote(input: CreateNoteInput) {
    const data = await this.mutate(MutationCreateGitLabNote, { input });

    const errors = data.createNote?.errors ?? [];
    if (errors.length > 0) {
      throw new Error(
        `${this.accountType} ${this.userIdentifier}: ${errors.join(", ")}`,
      );
    }
  }

  async getIssues() {
    // TODO: Implement GitLab issues
    return [];
  }
}

export default GitLabProvider;
