import Issue from "models/issue";
import Profile from "models/profile";
import { MergeRef, PullRequest } from "models/pull-request";
import {
  CommentsRef,
  PullRequestComments,
  ReplyRef,
  ResolveRef,
} from "models/pull-request-comment";

interface Provider {
  id: string;
  auth: Record<string, string>;

  getProfile(): Promise<Profile>;
  getPullRequests(): Promise<PullRequest[]>;
  getIssues(): Promise<Issue[]>;
  getValidatedProfile(): Promise<Profile>;
  mergePullRequest(mergeRef: MergeRef): Promise<void>;
  getPullRequestComments(ref: CommentsRef): Promise<PullRequestComments>;
  replyToCommentThread(ref: ReplyRef, body: string): Promise<void>;
  addPullRequestComment(ref: CommentsRef, body: string): Promise<void>;
  setCommentThreadResolved(ref: ResolveRef, resolved: boolean): Promise<void>;
}

export default Provider;
