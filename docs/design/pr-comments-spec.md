# PR comments — feature spec

Status: **draft, for review**. Implementation plan:
[pr-comments-implementation-plan.md](./pr-comments-implementation-plan.md).

Read a pull request's (merge request's) comment threads inside GitBar, and reply
to them, without opening the browser. Works for GitHub, GitLab and Azure DevOps.

Every decision below has an id (`C1`, `C2`, …). The implementation plan refers
to these ids, so if you change a decision here, search the plan for its id and
update the matching step.

---

## 1. Goals and non-goals

### Goals

- **G1** — See all *active* comments of a PR from the popover (see C3 for what
  "active" means).
- **G2** — Reply to an existing thread.
- **G3** — Post a new top-level comment on the PR.
- **G5** — Resolve / un-resolve a thread (C12).
- **G4** — Identical behavior across GitHub, GitLab and Azure DevOps, with the
  provider differences hidden behind one model (like `mergeRef`).

### Non-goals (v1)

- Markdown rendering (C7) — bodies are shown as plain, selectable text.
- Editing or deleting comments, reactions/emoji, suggestions ("apply
  suggestion"), starting a new *inline* (diff) comment.
- Showing the diff hunk a thread is attached to — only `path:line` is shown.
- Pagination beyond the first page (C9).
- Notifications for new comments — tracked separately as item 2 in
  [open-items.md](./open-items.md).
- Compact cards (C2).

---

## 2. Decisions

| Id  | Decision | Default chosen | Alternatives (if you want to tweak) |
| --- | -------- | -------------- | ----------------------------------- |
| C1  | **Where comments are shown** | A new full-height screen `PullRequestComments` in the popover's root stack (same level as Issues / Settings, sidebar stays visible). | Inline expandable section under the card (cramped at 700×500, fights the hover model — not recommended). Separate window via `WindowNavigator` (more native work). |
| C2  | **Entry point** | A third hover action **"Comments"** on the full card, next to Snooze / Hide, showing the comment count. Clicking the card itself still opens the browser. Compact cards get **no** entry point in v1. | Make the comment-count badge itself clickable. *Note:* the count is replaced by the hover actions while the card is hovered (see `pull-request-card.tsx`), so the badge alone is never clickable — the hover action is required. |
| C3  | **Definition of "active"** | A thread is active when it is **unresolved** (resolvable and not resolved) **or** **not resolvable at all** (plain conversation comments). The default view shows only active threads. | Only unresolved threads (hides conversation comments entirely). |
| C4  | **Show resolved threads** | A two-option toggle in the page header: **Active** (default) / **All**. "All" adds a "Resolved" section. The choice is not persisted. | Persist the choice in the settings slice. |
| C5  | **Grouping & order** | Sections in this order: **Unresolved**, **Comments** (non-resolvable), **Resolved** (only with "All"). Inside a section: most recent activity first (activity = newest comment's `createdAt`). Comments inside a thread: oldest first. | Single chronological list. |
| C6  | **What counts as a comment** | Human-written text only. Excluded: GitLab system notes, Azure system / code-change comments, deleted Azure comments, GitHub minimized (hidden) comments, GitHub comments that belong to a *pending* (unsubmitted) review, GitHub reviews with an empty body. Bot comments **are** shown (flagged `isBot`). | Hide bot comments by default. |
| C7  | **Body rendering** | Raw body text (markdown source) in a selectable `Text`, with HTML comments (`<!-- … -->`) stripped and surrounding whitespace trimmed. No markdown rendering. | Add a markdown renderer dependency later. |
| C8  | **GitHub review summaries** | A submitted GitHub review with a non-empty body is shown as a non-resolvable "Comments" item. The review verdict (approved / changes requested) is **not** shown. | Show the verdict as a small pill. |
| C9  | **Limits** | One request per open, no pagination. GitHub: first 100 review threads × first 50 comments each, last 100 conversation comments, last 50 reviews. GitLab: first 100 discussions × first 50 notes. Azure: the threads endpoint returns everything. When a provider reports more data than fetched, show a notice "Some comments are not shown — open in browser". | Implement cursor pagination. |
| C10 | **Freshness** | Fetched when the screen opens, re-fetched every 60 s while it is open, and immediately after the user posts. No caching across screen visits beyond React Query's default. | Pre-fetch on card hover. |
| C11 | **Replying** | Every thread that the provider allows replying to has a **Reply** button that opens an inline composer under that thread. A **New comment** composer sits at the bottom of the screen. Only one composer is open at a time; switching discards the other draft. GitHub conversation comments have no Reply button (GitHub conversations are flat — use New comment). | Single bottom composer with a "replying to …" chip. |
| C12 | **Resolve / un-resolve** | In v1 (changed from "follow-up" during implementation). Every resolvable thread the viewer may resolve gets a **Resolve** button next to **Reply**; resolved threads (visible under "All") get **Unresolve**. Shown only when the provider allows it: GitHub `viewerCanResolve` / `viewerCanUnresolve`, GitLab `resolvable` + the first note's `userPermissions.resolveNote`, Azure any thread with a resolvable status (no permission flag — a refusal surfaces as the C14 error toast). Success: toast "Thread resolved" / "Thread reopened", comments and the PR list re-fetch. | Leave as a follow-up. |
| C13 | **Submitting** | Send button (disabled while the trimmed text is empty or a send is in flight). `⌘↩` submits if `react-native-macos`' `submitKeyEvents` works; plain `↩` inserts a newline. | Plain `↩` submits. |
| C14 | **After posting** | Success toast "Comment posted", composer closes and clears, comments re-fetch, and the account's PR list is invalidated so the card's comment count updates. On failure: error toast with the provider's message, draft text is kept. | — |
| C15 | **Identity ("is mine")** | GitHub/GitLab: `login`/`username` equals the profile `userName`. Azure: `displayName` equals the profile `name` (same caveat as KI-5 in [known-issues.md](../known-issues.md)). "Mine" only changes styling (author name shown as "You"). | — |
| C16 | **Permissions** | No new token scopes: GitHub OAuth already requests `repo`, GitLab tokens use `api`, Azure PATs use `Code (Read / Write)`. A permission failure surfaces as the error toast from C14. | — |

---

## 3. User-visible behavior

### 3.1 Opening the screen

1. Hover a full-size PR card. The hover actions now read **Comments (N)**,
   **Snooze**, **Hide** (N = `amountOfComments`; the count is omitted when
   unknown).
2. Click **Comments** → the popover navigates to the *PR comments* screen.
   Clicking anywhere else on the card still opens the PR in the browser.
3. The sidebar stays visible; the pull-requests sidebar icon is shown as active.

### 3.2 Screen layout (top to bottom)

```
┌──────────────────────────────────────────────────────────────┐
│ [Back]   <PR title, 1 line>                     [Active|All]   │
│          ⟳ Last updated Xm ago · Open in browser              │
├──────────────────────────────────────────────────────────────┤
│ (notice: some comments are not shown — only if truncated)    │
│ UNRESOLVED                                                   │
│ ┌──────────────────────────────────────────────────────────┐ │
│ │ src/foo.ts:42  [Outdated]                       Open ↗    │ │
│ │ (avatar) alice · 3h                                      │ │
│ │   Can we rename this?                                    │ │
│ │ (avatar) You · 1h                                        │ │
│ │   Done in abc123                                         │ │
│ │                                  [Resolve] [Reply]       │ │
│ │ ┌ composer (only when Reply is open) ─────────────────┐  │ │
│ │ │ multiline text…                  [Cancel] [Send]    │  │ │
│ │ └─────────────────────────────────────────────────────┘  │ │
│ └──────────────────────────────────────────────────────────┘ │
│ COMMENTS                                                     │
│ …                                                            │
│ RESOLVED (only in "All")                                     │
│ …                                                            │
├──────────────────────────────────────────────────────────────┤
│ [New comment…]  → expands into the composer                  │
└──────────────────────────────────────────────────────────────┘
```

- **Thread header**: `path:line` for inline threads (line omitted if
  unknown), an **Outdated** pill when the provider marks it outdated (GitHub
  only), and an **Open** link that opens the thread URL (or the PR URL if the
  provider has no per-thread URL — Azure).
- **Comment row**: avatar (initials fallback when no avatar URL — Azure),
  author name (or "You"), relative time (`3m`, `2h`, `4d` — same format as the
  Issues tab), body (C7).
- **Resolved threads** render with reduced opacity and a "Resolved" pill.

### 3.3 States

| State | What the user sees |
| ----- | ------------------ |
| Loading (first fetch) | Spinner. |
| Error | `ErrorContainer` with the provider error (same as the dashboard). |
| Account no longer exists | Error: "Could not find the account for this pull request". |
| No active threads | Body text "No active comments" (+ hint "Switch to All to see resolved threads" when resolved threads exist). |
| Truncated (C9) | Notice row above the first section, with an "Open in browser" link. |

### 3.4 Analytics (Guava)

| Event | When | Properties |
| ----- | ---- | ---------- |
| `pull_request_comments_opened` | Comments hover action pressed | `id`, `provider` |
| `pull_request_comment_posted` | Reply / new comment succeeded | `id`, `kind` (`reply` \| `new`) |
| `pull_request_comment_failed` | Reply / new comment failed | `id`, `kind` |
| `pull_request_thread_resolved` | Resolve / unresolve succeeded | `id`, `resolved` (`true` \| `false`) |
| `pull_request_thread_resolve_failed` | Resolve / unresolve failed | `id`, `resolved` |

---

## 4. Provider mapping (reference)

All field names below were verified against the live schemas
(GitHub public schema, gitlab.com introspection, Azure DevOps REST 7.1 docs).

### 4.1 GitHub (GraphQL)

| Concept | Source |
| ------- | ------ |
| Fetch | `node(id: $pullRequestId) { ... on PullRequest { reviewThreads, comments, reviews } }` |
| Inline thread | `PullRequestReviewThread` — `id`, `isResolved`, `isOutdated`, `path`, `line`/`originalLine`, `viewerCanReply`, `comments { id body author createdAt url state isMinimized }` |
| Conversation comment | `IssueComment` — `id body author createdAt url isMinimized` (non-resolvable) |
| Review summary | `PullRequestReview` — `id body state author submittedAt createdAt url isMinimized` (non-resolvable, C8) |
| Status | `isResolved` → resolved / unresolved; conversation + reviews → none |
| Reply to thread | `addPullRequestReviewThreadReply(input: { pullRequestReviewThreadId, body })` |
| New comment | `addComment(input: { subjectId: <PR node id>, body })` |
| Resolve / un-resolve | `resolveReviewThread` / `unresolveReviewThread(input: { threadId })`, gated by `viewerCanResolve` / `viewerCanUnresolve` |
| Truncation | `totalCount` > fetched node count on any of the three connections |

### 4.2 GitLab (GraphQL)

| Concept | Source |
| ------- | ------ |
| Fetch | `project(fullPath: $projectPath) { mergeRequest(iid: $iid) { id discussions(first: 100) { … } } }` |
| Thread | `Discussion` — `id`, `replyId`, `resolvable`, `resolved`, `notes(first: 50) { id body system url createdAt author position { filePath newPath newLine oldLine } }` |
| Inline vs general | first non-system note has a `position` → inline |
| Status | `resolvable` false → none; else `resolved` → resolved / unresolved |
| Reply | `createNote(input: { noteableId: <MR global id>, discussionId: <Discussion.replyId>, body })` — check `errors` in the payload |
| New comment | `createNote(input: { noteableId: <MR global id>, body })` |
| Resolve / un-resolve | `discussionToggleResolve(input: { id: <Discussion.id>, resolve })` — check `errors`; gated by `resolvable` and `notes[0].userPermissions.resolveNote` |
| Truncation | `discussions.pageInfo.hasNextPage` |

### 4.3 Azure DevOps (REST, api-version 7.1)

| Concept | Source |
| ------- | ------ |
| Fetch | existing `GET …/pullrequests/:id/threads` (already used for counts) |
| Thread | `Thread` — `id`, `status`, `threadContext?.filePath`, `threadContext?.rightFileStart?.line` (fallback `leftFileStart?.line`), `comments[]` |
| Status | `active`/`pending` → unresolved; `fixed`/`wontFix`/`closed`/`byDesign` → resolved; `unknown`/missing → none |
| Reply | `POST …/pullRequests/:pullRequestId/threads/:threadId/comments` body `{ content, parentCommentId: <root comment id>, commentType: 1 }` |
| New comment | `POST …/pullRequests/:pullRequestId/threads` body `{ comments: [{ parentCommentId: 0, content, commentType: 1 }], status: 1 }` |
| Resolve / un-resolve | `PATCH …/pullRequests/:pullRequestId/threads/:threadId` body `{ status: 2 }` (fixed) / `{ status: 1 }` (active) |
| Truncation | never |

---

## 5. Acceptance criteria

1. On each provider, a PR with an unresolved inline thread, a resolved inline
   thread and a plain comment shows: the unresolved thread under
   **Unresolved**, the plain comment under **Comments**, and the resolved thread
   only after switching to **All**.
2. System notes / deleted / minimized / pending-review comments never appear.
3. Replying to a thread on each provider adds the reply to that same thread
   (verified in the provider's web UI) and the screen shows it after the
   automatic re-fetch.
4. Posting a new comment on each provider creates a top-level comment and the
   card's comment count increases after the PR list refresh.
5. A failed post (e.g. a token without write access) shows the provider's error
   in a toast and keeps the draft.
6. The card body click still opens the browser; Snooze / Hide still work.
7. On each provider, **Resolve** moves an unresolved thread to **Resolved**
   (verified in the provider's web UI) and **Unresolve** (under **All**) moves
   it back; the buttons are absent where the viewer lacks permission
   (GitHub/GitLab).
8. `pnpm lint` and `pnpm test` pass.
