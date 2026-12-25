# PR comments

Read a pull request's comment threads in the popover, reply to them, post a new
comment, and resolve or un-resolve threads, without opening the browser. Works
for GitHub, GitLab and Azure DevOps. Design and decision ids (`C1`…`C16`):
[pr-comments-spec.md](../design/pr-comments-spec.md).

## Opening the screen

Hover a full-size PR card: the hover actions read **Comments (N)**, **Snooze**,
**Hide**. **Comments** opens the *PR comments* screen inside the popover; the
sidebar stays visible and clicking anywhere else on the card still opens the PR
in the browser. Compact cards have no entry point yet.

The card captures a `commentsRef` at fetch time (same idea as `mergeRef`, see
[merge.md](merge.md)). When a provider can't supply one (GitLab without a target
project path), the **Comments** action isn't offered.

## What is shown

Threads are grouped into **Unresolved**, **Comments** (not resolvable, e.g.
GitHub conversation comments) and, after switching the header toggle to
**All**, **Resolved**
([group-comment-threads.ts](../../src/utils/group-comment-threads.ts)). The
default **Active** view therefore shows everything that is unresolved *or* not
resolvable at all. Inside a section the most recently active thread comes first;
comments inside a thread are oldest-first.

Only human-written text appears. Excluded: GitLab system notes, Azure system /
code-change / deleted comments, GitHub minimized comments, comments of a
pending (unsubmitted) GitHub review, and GitHub reviews without a body. Bot
comments are shown. Bodies are plain, selectable text with HTML comments
(`<!-- … -->`, where bots hide metadata) stripped
([clean-comment-body.ts](../../src/utils/clean-comment-body.ts)); there is no
markdown rendering.

Your own comments show "You": GitHub/GitLab match the username, Azure matches
the display name (same caveat as KI-5 in
[known-issues.md](../known-issues.md)).

The screen fetches when it opens, every 60 s while open, and right after you
post or resolve.

## Replying, new comments and resolving

- **Reply** opens an inline composer under the thread. GitHub conversation
  comments have no Reply (GitHub conversations are flat); use **New comment**
  at the bottom instead.
- Only one composer is open at a time; switching discards the other draft.
  `⌘↩` sends, `↩` inserts a newline.
- **Resolve** sits next to **Reply** on unresolved threads; resolved threads
  (under **All**) get **Unresolve**. It only appears when the provider says you
  may: GitHub `viewerCanResolve` / `viewerCanUnresolve`, GitLab the first note's
  `resolveNote` permission. Azure has no such flag, so the button shows on every
  resolvable thread and a refusal comes back as an error toast.
- On success a toast confirms, the comments re-fetch and the account's PR list
  is invalidated, so the card's comment and open-thread counts update. On
  failure the provider's message is shown as a toast and the draft is kept.

## Provider mapping

| | GitHub (GraphQL) | GitLab (GraphQL) | Azure DevOps (REST 7.1) |
| --- | --- | --- | --- |
| Fetch | `node(id)` → `reviewThreads`, `comments`, `reviews` | `project.mergeRequest.discussions` | `GET …/pullrequests/:id/threads` |
| Status | review threads: `isResolved`; conversation + review summaries: none | `resolvable` / `resolved` | `active`/`pending` → unresolved; `fixed`/`wontFix`/`closed`/`byDesign` → resolved; else none |
| Reply | `addPullRequestReviewThreadReply` | `createNote` with `discussionId` = `Discussion.replyId` | `POST …/threads/:threadId/comments` to the root comment |
| New comment | `addComment` on the PR node | `createNote` on the MR | `POST …/threads` (new active thread) |
| Resolve | `resolveReviewThread` / `unresolveReviewThread` | `discussionToggleResolve` with `Discussion.id` | `PATCH …/threads/:threadId` `status` 2 (fixed) / 1 (active) |
| Thread link | first comment URL | first note URL | none — falls back to the PR URL |

## Limits

One request per fetch, no pagination (C9). GitHub: first 100 review threads ×
first 50 comments each, last 100 conversation comments, last 50 reviews. GitLab:
first 100 discussions × first 50 notes. Azure returns everything. When the
provider reports more than was fetched, a notice links to the PR in the browser.

No new token scopes are needed: GitHub OAuth already requests `repo`, GitLab
tokens use `api`, Azure PATs need `Code (Read & Write)` to post or resolve.

## Code

- Model: [pull-request-comment.ts](../../src/core/models/pull-request-comment.ts)
- Transformers:
  [github-comment-threads.ts](../../src/core/transformers/github/github-comment-threads.ts),
  [gitlab-comment-threads.ts](../../src/core/transformers/gitlab/gitlab-comment-threads.ts),
  [azure-comment-threads.ts](../../src/core/transformers/azure/azure-comment-threads.ts)
- Providers: `getPullRequestComments`, `replyToCommentThread`,
  `addPullRequestComment`, `setCommentThreadResolved` in
  [src/core/data-providers/](../../src/core/data-providers/)
- Hooks:
  [use-pull-request-comments-query.ts](../../src/hooks/queries/use-pull-request-comments-query.ts),
  [use-post-pull-request-comment.ts](../../src/hooks/mutations/use-post-pull-request-comment.ts),
  [use-resolve-comment-thread.ts](../../src/hooks/mutations/use-resolve-comment-thread.ts)
- Screen: [pull-request-comments.tsx](../../src/pages/pull-request-comments/pull-request-comments.tsx)
