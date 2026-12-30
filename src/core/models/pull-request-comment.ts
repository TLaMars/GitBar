import { AccountType } from "./account";

// --- What the card captures at fetch time to load a PR's comments later
// (same idea as MergeRef in models/pull-request.ts).
export type GitHubCommentsRef = {
  provider: AccountType.GitHub;
  pullRequestId: string; // PR node id — also the addComment subjectId
};

export type GitLabCommentsRef = {
  provider: AccountType.GitLab;
  projectPath: string; // target project fullPath
  iid: string;
  mergeRequestId: string; // MR global id (gid://gitlab/MergeRequest/N) — createNote noteableId
};

export type AzureCommentsRef = {
  provider: AccountType.Azure;
  projectId: string;
  repositoryId: string;
  pullRequestId: number;
};

export type CommentsRef =
  | GitHubCommentsRef
  | GitLabCommentsRef
  | AzureCommentsRef;

// --- Everything needed to reply to one existing thread.
export type GitHubReplyRef = {
  provider: AccountType.GitHub;
  threadId: string; // PullRequestReviewThread node id
};

export type GitLabReplyRef = {
  provider: AccountType.GitLab;
  noteableId: string; // MR global id
  discussionId: string; // Discussion.replyId
};

export type AzureReplyRef = {
  provider: AccountType.Azure;
  projectId: string;
  repositoryId: string;
  pullRequestId: number;
  threadId: number;
  parentCommentId: number; // id of the thread's root comment
};

export type ReplyRef = GitHubReplyRef | GitLabReplyRef | AzureReplyRef;

// --- Everything needed to resolve / un-resolve one existing thread (C12).
export type GitHubResolveRef = {
  provider: AccountType.GitHub;
  threadId: string; // PullRequestReviewThread node id
};

export type GitLabResolveRef = {
  provider: AccountType.GitLab;
  discussionId: string; // Discussion.id
};

export type AzureResolveRef = {
  provider: AccountType.Azure;
  projectId: string;
  repositoryId: string;
  pullRequestId: number;
  threadId: number;
};

export type ResolveRef = GitHubResolveRef | GitLabResolveRef | AzureResolveRef;

export enum CommentThreadStatus {
  Unresolved = "unresolved",
  Resolved = "resolved",
  // Not resolvable at all (plain conversation comments) — C3.
  None = "none",
}

export type PullRequestComment = {
  id: string;
  author: { name: string; avatarUrl?: string; isBot: boolean };
  body: string;
  createdAt: string; // ISO
  url?: string;
  isMine: boolean;
};

export type CommentThread = {
  id: string;
  status: CommentThreadStatus;
  // Present only for inline (diff) threads.
  location?: { path: string; line?: number; isOutdated: boolean };
  comments: PullRequestComment[]; // oldest first, never empty
  url?: string;
  // Undefined = this thread cannot be replied to (C11).
  replyRef?: ReplyRef;
  // Undefined = the viewer cannot resolve / un-resolve this thread (C12).
  resolveRef?: ResolveRef;
  lastActivityAt: string; // ISO, createdAt of the newest comment
};

export type PullRequestComments = {
  threads: CommentThread[];
  // The provider reported more data than was fetched (C9).
  isTruncated: boolean;
};
