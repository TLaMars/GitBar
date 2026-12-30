import { GetGitLabMergeRequestDiscussionsQuery } from "gql/gitlab/codegen/graphql";
import { AccountType } from "models/account";
import Profile from "models/profile";
import {
  CommentThread,
  CommentThreadStatus,
  PullRequestComment,
  PullRequestComments,
} from "models/pull-request-comment";
import cleanCommentBody from "utils/clean-comment-body";

// Self-hosted instances return avatar paths relative to the instance domain.
const getAvatarUrl = (domain: string, avatarUrl?: string | null) => {
  if (!avatarUrl) return undefined;
  return avatarUrl.includes("http") ? avatarUrl : `${domain}${avatarUrl}`;
};

const getStatus = (discussion: {
  resolvable: boolean;
  resolved: boolean;
}): CommentThreadStatus => {
  if (!discussion.resolvable) return CommentThreadStatus.None;
  return discussion.resolved
    ? CommentThreadStatus.Resolved
    : CommentThreadStatus.Unresolved;
};

const transformGitLabCommentThreads = ({
  profile,
  domain,
  data,
}: {
  profile: Profile;
  domain: string;
  data: GetGitLabMergeRequestDiscussionsQuery;
}): PullRequestComments => {
  const mr = data.project?.mergeRequest;
  if (!mr) return { threads: [], isTruncated: false };

  const discussions = mr.discussions.nodes ?? [];

  const threads = discussions.reduce<CommentThread[]>((acc, discussion) => {
    if (!discussion) return acc;

    // System notes ("added 1 commit", "changed the description") are not
    // written by a person (C6).
    const notes = (discussion.notes.nodes ?? [])
      .flatMap((note) => (note && !note.system ? [note] : []))
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
    if (notes.length === 0) return acc;

    const comments = notes.map<PullRequestComment>((note) => ({
      id: String(note.id),
      author: {
        name: note.author?.name ?? "",
        avatarUrl: getAvatarUrl(domain, note.author?.avatarUrl),
        isBot: note.author?.bot ?? false,
      },
      body: cleanCommentBody(note.body),
      createdAt: String(note.createdAt),
      url: note.url ?? undefined,
      isMine:
        note.author?.username !== undefined &&
        note.author.username === profile.userName,
    }));

    const { position } = notes[0];
    const status = getStatus(discussion);

    return [
      ...acc,
      {
        id: String(discussion.id),
        status,
        location: position
          ? {
              path: position.newPath ?? position.filePath,
              line: position.newLine ?? position.oldLine ?? undefined,
              isOutdated: false,
            }
          : undefined,
        comments,
        url: comments[0].url,
        replyRef: {
          provider: AccountType.GitLab,
          noteableId: mr.id,
          discussionId: String(discussion.replyId),
        },
        // GitLab grants resolve per note; the first note stands for the thread.
        resolveRef:
          status !== CommentThreadStatus.None &&
          notes[0].userPermissions.resolveNote
            ? {
                provider: AccountType.GitLab,
                discussionId: String(discussion.id),
              }
            : undefined,
        lastActivityAt: comments[comments.length - 1].createdAt,
      },
    ];
  }, []);

  const isTruncated =
    mr.discussions.pageInfo.hasNextPage ||
    discussions.some((discussion) => discussion?.notes.pageInfo.hasNextPage);

  return { threads, isTruncated };
};

export default transformGitLabCommentThreads;
