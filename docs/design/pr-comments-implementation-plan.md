# PR comments — implementation plan

Spec: [pr-comments-spec.md](./pr-comments-spec.md). Decision ids (`C1`…`C16`)
refer to that spec. If a decision changes there, update every step that cites it.

This plan is written for an implementing agent. Follow the steps **in order**;
each phase ends with a verification gate that must pass before moving on.

---

## 0. Ground rules for the implementer

1. **Read before writing.** Before touching a file, read it in full. The
   patterns to copy are named in each step — mirror them (naming, imports,
   comments style, error messages) rather than inventing new ones.
2. **Never hand-edit generated code** in `src/core/gql/*/codegen/`. Regenerate
   with `pnpm codegen` (step 1.4). If codegen cannot run, **stop and ask the
   user** — do not write generated types by hand.
3. **Path aliases** (from `babel.config.js` / `tsconfig.json`): `components/…`,
   `constants/…`, `contexts/…`, `gql/…`, `hooks/…`, `layouts/…`, `models/…`,
   `pages/…`, `services/…`, `store/…`, `transformers/…`, `utils/…`. Use them;
   no deep relative imports.
4. **Comments:** only where the *why* is non-obvious (this codebase explains
   provider quirks inline — do the same for the quirks listed in this plan, and
   nothing else).
5. **Do not change behavior** of the existing PR list, merge, snooze, hide,
   notifications or polling. The only intended change to existing UI is the
   extra "Comments" hover action on full cards (C2).
6. **Commands** (all from repo root):
   - type-check: `pnpm lint:tsc`
   - lint: `pnpm lint:eslint` and `pnpm lint:prettier` (fix with `pnpm format`)
   - tests: `pnpm test` (single file: `pnpm test -- <path>`)
   - codegen: `GITHUB_TOKEN=<token> pnpm codegen`
7. **Commits:** conventional commits (commitlint is enforced), one commit per
   phase, e.g. `feat(comments): fetch and show PR comment threads`.

---

## Phase 1 — Data layer (read-only)

### 1.1 Domain model — new file `src/core/models/pull-request-comment.ts`

```ts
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

export type CommentsRef = GitHubCommentsRef | GitLabCommentsRef | AzureCommentsRef;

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
  lastActivityAt: string; // ISO, createdAt of the newest comment
};

export type PullRequestComments = {
  threads: CommentThread[];
  // The provider reported more data than was fetched (C9).
  isTruncated: boolean;
};
```

### 1.2 Capture `commentsRef` on every PR

1. `src/core/models/pull-request.ts`: add to `PullRequest`, directly below
   `mergeRef`:
   ```ts
   // Undefined when the provider didn't give us enough to load comments.
   commentsRef?: CommentsRef;
   ```
   (import `CommentsRef` from `./pull-request-comment`).
2. `src/core/transformers/github/github-pull-request.ts`: add
   `commentsRef: { provider: AccountType.GitHub, pullRequestId: pr.id }`.
3. `src/core/transformers/gitlab/gitlab-pull-request.ts`: add
   ```ts
   commentsRef: pr.targetProject.fullPath
     ? {
         provider: AccountType.GitLab,
         projectPath: String(pr.targetProject.fullPath),
         iid: pr.iid,
         mergeRequestId: pr.id,
       }
     : undefined,
   ```
4. `src/core/transformers/azure/azure-pull-request.ts`: add
   ```ts
   commentsRef: {
     provider: AccountType.Azure,
     projectId: data.repository.project.id,
     repositoryId: data.repository.id,
     pullRequestId: data.pullRequestId,
   },
   ```
5. Run `pnpm test -- src/core/transformers`. Existing tests that compare whole
   PR objects with `toEqual` will now fail on the new field — **add the
   expected `commentsRef` to those expectations**; never loosen an assertion
   (`toMatchObject`, deleting fields) to make them pass. Add one assertion per
   provider that `commentsRef` is built from the right source fields.

### 1.3 GraphQL documents

All fields below were verified against the live schemas (see spec §4).

**a) `src/core/gql/github/queries/pull-request-comments.ts`**

```ts
import { graphql } from "../codegen";

const QueryGetGitHubPullRequestComments = graphql(`
  query GetGitHubPullRequestComments($id: ID!) {
    node(id: $id) {
      __typename
      ... on PullRequest {
        reviewThreads(first: 100) {
          totalCount
          nodes {
            id
            isResolved
            isOutdated
            path
            line
            originalLine
            viewerCanReply
            comments(first: 50) {
              totalCount
              nodes {
                id
                body
                createdAt
                url
                state
                isMinimized
                author {
                  __typename
                  login
                  avatarUrl
                }
              }
            }
          }
        }
        comments(last: 100) {
          totalCount
          nodes {
            id
            body
            createdAt
            url
            isMinimized
            author {
              __typename
              login
              avatarUrl
            }
          }
        }
        reviews(last: 50) {
          totalCount
          nodes {
            id
            body
            state
            createdAt
            submittedAt
            url
            isMinimized
            author {
              __typename
              login
              avatarUrl
            }
          }
        }
      }
    }
  }
`);

export default QueryGetGitHubPullRequestComments;
```

**b) `src/core/gql/github/mutations/add-pull-request-review-thread-reply.ts`**

```ts
mutation AddGitHubPullRequestReviewThreadReply(
  $input: AddPullRequestReviewThreadReplyInput!
) {
  addPullRequestReviewThreadReply(input: $input) {
    comment {
      id
    }
  }
}
```
Default export name: `MutationAddGitHubPullRequestReviewThreadReply`.

**c) `src/core/gql/github/mutations/add-comment.ts`**

```ts
mutation AddGitHubComment($input: AddCommentInput!) {
  addComment(input: $input) {
    commentEdge {
      node {
        id
      }
    }
  }
}
```
Default export name: `MutationAddGitHubComment`.

**d) `src/core/gql/gitlab/queries/merge-request-discussions.ts`**

```ts
query GetGitLabMergeRequestDiscussions($projectPath: ID!, $iid: String!) {
  project(fullPath: $projectPath) {
    mergeRequest(iid: $iid) {
      id
      discussions(first: 100) {
        pageInfo {
          hasNextPage
        }
        nodes {
          id
          replyId
          resolvable
          resolved
          notes(first: 50) {
            pageInfo {
              hasNextPage
            }
            nodes {
              id
              body
              system
              url
              createdAt
              author {
                name
                username
                avatarUrl
                bot
              }
              position {
                filePath
                newPath
                newLine
                oldLine
              }
            }
          }
        }
      }
    }
  }
}
```
Default export name: `QueryGetGitLabMergeRequestDiscussions`.

**e) `src/core/gql/gitlab/mutations/create-note.ts`**

```ts
mutation CreateGitLabNote($input: CreateNoteInput!) {
  createNote(input: $input) {
    errors
    note {
      id
    }
  }
}
```
Default export name: `MutationCreateGitLabNote`.

Wrap each document exactly like
[merge-pull-request.ts](../../src/core/gql/github/mutations/merge-pull-request.ts)
(`graphql(\`…\`)` from `../codegen`, default export).

### 1.4 Run codegen

1. Get a GitHub token: use `$GITHUB_TOKEN` if set, else `gh auth token`. If
   neither works, **stop and ask the user** to run
   `GITHUB_TOKEN=<token> pnpm codegen` (GitLab needs no token).
2. Run `GITHUB_TOKEN=<token> pnpm codegen`.
3. Check that `src/core/gql/github/codegen/graphql.ts` now exports
   `GetGitHubPullRequestCommentsQuery`, `PullRequestReviewCommentState`,
   `PullRequestReviewState`, and that the GitLab one exports
   `GetGitLabMergeRequestDiscussionsQuery` and `CreateGitLabNoteMutation`.
4. Generated files may show unrelated churn from upstream schema drift (e.g.
   new enum values). Keep it as generated; do not hand-revert parts of it. Run
   `pnpm lint:tsc` — if the drift breaks existing code, stop and report it
   instead of patching around it.

### 1.5 Azure types and `post` support

1. `src/core/services/api/azure/models/thread-response.ts`:
   - `export` the `Comment` and `Identity` types.
   - Add to `Thread`:
     ```ts
     // Only set for inline (file) threads.
     threadContext?: ThreadContext | null;
     ```
   - Add:
     ```ts
     type FilePosition = { line: number; offset: number };

     export type ThreadContext = {
       filePath: string;
       rightFileStart?: FilePosition | null;
       leftFileStart?: FilePosition | null;
     };
     ```
   - Do **not** change the `id: string` typings (Azure actually sends numbers;
     convert with `Number(…)` where a number is needed and `String(…)` for ids
     in the domain model).
2. `src/core/services/api/azure/models/api-model.ts`: add, mirroring the PATCH
   section:
   ```ts
   type AzurePostApiRequest = {
     "/:organization/:projectId/_apis/git/repositories/:repositoryId/pullrequests/:pullRequestId/threads": Thread;
     "/:organization/:projectId/_apis/git/repositories/:repositoryId/pullrequests/:pullRequestId/threads/:threadId/comments": Comment;
   };
   export const azurePostApiEndpoints: Record<keyof AzurePostApiRequest, string> = { /* both → DOMAINS.devAzure */ };
   ```
   and a `post` member on `AzureApi` with the same signature shape as `patch`.
   Note: the existing GET key spells `:pullRequesId` (typo) — leave it alone;
   the new keys use `:pullRequestId` and must be passed `pullRequestId` params.
3. `src/core/services/api/azure/api.ts`: add `post`, a copy of `patch` using
   `azurePostApiEndpoints` and method `"POST"`.

### 1.6 Body cleanup util — `src/utils/clean-comment-body.ts`

```ts
// Bots (CI, coverage, renovate…) hide metadata in HTML comments; it is noise
// in a plain-text view (C7).
const cleanCommentBody = (body: string): string =>
  body.replace(/<!--[\s\S]*?-->/g, "").trim();

export default cleanCommentBody;
```

Test file `src/utils/clean-comment-body.test.ts`: strips single and multi-line
HTML comments, trims, leaves normal markdown untouched.

### 1.7 Transformers

Each transformer returns `PullRequestComments`. Sort comments inside a thread
oldest-first by `Date.parse(createdAt)`, and set
`lastActivityAt` to the newest comment's `createdAt`. Drop threads whose
filtered comment list is empty. Do **not** sort threads (step 2.2 does that).

**a) `src/core/transformers/github/github-comment-threads.ts`**
`transformGitHubCommentThreads(profile: Profile, data: GetGitHubPullRequestCommentsQuery): PullRequestComments`

- `const pr = data.node?.__typename === "PullRequest" ? data.node : null;` —
  if null, return `{ threads: [], isTruncated: false }`.
- Comment mapping (shared helper):
  - `author.name` = `author.login`, or `"ghost"` when `author` is null
    (deleted users).
  - `author.avatarUrl` = `author.avatarUrl` (scalar typed `any` — wrap in
    `String()` when present).
  - `author.isBot` = `author.__typename === "Bot" || login.endsWith("[bot]")`.
  - `body` = `cleanCommentBody(body)`; `createdAt`/`url` via `String()`.
  - `isMine` = `author?.login === profile.userName` (C15).
- Review threads → filter comments
  `c.state !== PullRequestReviewCommentState.Pending && !c.isMinimized` (C6).
  Thread: `id: thread.id`, `status: isResolved ? Resolved : Unresolved`,
  `location: { path, line: line ?? originalLine ?? undefined, isOutdated }`,
  `url`: first comment's url,
  `replyRef: viewerCanReply ? { provider: GitHub, threadId: thread.id } : undefined`.
- Conversation comments (`pr.comments`) → skip `isMinimized`; each becomes its
  own thread with `id: comment.id`, `status: None`, no `location`,
  `url: comment.url`, `replyRef: undefined` (C11 — GitHub conversations are
  flat).
- Reviews (`pr.reviews`) → keep when
  `state !== PullRequestReviewState.Pending && !isMinimized` and the
  *cleaned* body is non-empty (C8). One `None` thread each, `createdAt` =
  `submittedAt ?? createdAt`, `replyRef: undefined`.
- `isTruncated` = any of: `reviewThreads.totalCount > reviewThreads.nodes.length`,
  `comments.totalCount > comments.nodes.length`,
  `reviews.totalCount > reviews.nodes.length`, or any
  `thread.comments.totalCount > thread.comments.nodes.length`
  (compare against the raw, unfiltered node counts; treat null `nodes` as `[]`).

**b) `src/core/transformers/gitlab/gitlab-comment-threads.ts`**
`transformGitLabCommentThreads({ profile, domain, data }: { profile: Profile; domain: string; data: GetGitLabMergeRequestDiscussionsQuery }): PullRequestComments`

- `const mr = data.project?.mergeRequest;` — if null return empty (the
  provider throws before this, see 1.8).
- Per discussion: notes filtered to `!note.system` (C6).
- Inline when the first kept note has `position`; then
  `location: { path: position.newPath ?? position.filePath, line: position.newLine ?? position.oldLine ?? undefined, isOutdated: false }`.
- `status`: `!resolvable → None`, `resolved → Resolved`, else `Unresolved`.
- `replyRef: { provider: GitLab, noteableId: mr.id, discussionId: discussion.replyId }`.
- `url`: first kept note's `url ?? undefined`.
- Author: `name` = `author.name`, `isBot` = `author.bot`,
  `isMine` = `author.username === profile.userName`. Avatar: same rule as
  [gitlab-pull-request.ts](../../src/core/transformers/gitlab/gitlab-pull-request.ts)
  — prefix `domain` when the URL is relative; `undefined` when null.
- `isTruncated` = `discussions.pageInfo.hasNextPage ||` any
  `notes.pageInfo.hasNextPage`.

**c) `src/core/transformers/azure/azure-comment-threads.ts`**
`transformAzureCommentThreads(profile: Profile, ref: AzureCommentsRef, threads: Thread[]): PullRequestComments`

- Keep comments with `commentType === CommentType.Text && !isDeleted` (C6).
- `status`: `Active | Pending → Unresolved`;
  `Fixed | WontFix | Closed | ByDesign → Resolved`; anything else
  (incl. `Unknown`, missing) → `None`.
- Inline when `threadContext?.filePath`; `line` =
  `threadContext.rightFileStart?.line ?? threadContext.leftFileStart?.line`;
  `isOutdated: false`.
- `replyRef: { provider: Azure, projectId: ref.projectId, repositoryId: ref.repositoryId, pullRequestId: ref.pullRequestId, threadId: Number(thread.id), parentCommentId: Number(rootComment.id) }`
  where `rootComment` is the oldest kept comment.
- Author: `name: displayName`, `avatarUrl: undefined` (Azure image URLs need
  auth — the avatar falls back to initials), `isBot: false`,
  `isMine: displayName === profile.name` (C15, KI-5 caveat).
- `url: undefined` (the screen falls back to the PR URL).
- `id: String(thread.id)`, comment ids `String(comment.id)`.
- `isTruncated: false`.

**Tests** — one test file per transformer, next to it
(`*.test.ts`, same style as
[gitlab-pull-request.test.ts](../../src/core/transformers/gitlab/gitlab-pull-request.test.ts)).
Build minimal fixtures typed as the query type (cast through `unknown` only if
needed). Cover, per provider:
- status mapping for every input state;
- every C6 exclusion (pending/minimized/empty review; system note; deleted /
  non-text Azure comment) and that an all-excluded thread disappears;
- inline vs general + `location` fallbacks (`originalLine`, `filePath`,
  `oldLine`, `leftFileStart`);
- `replyRef` (incl. GitHub `viewerCanReply: false` → undefined, Azure root
  comment id), `isMine`, `isBot`, GitLab relative avatar;
- `isTruncated` true/false;
- comment order oldest-first and `lastActivityAt`.

### 1.8 Provider methods

1. `src/core/data-providers/provider.ts` — add to the interface:
   ```ts
   getPullRequestComments(ref: CommentsRef): Promise<PullRequestComments>;
   replyToCommentThread(ref: ReplyRef, body: string): Promise<void>;
   addPullRequestComment(ref: CommentsRef, body: string): Promise<void>;
   ```
2. `src/core/data-providers/base-provider.ts`:
   - Add the three as `abstract` (next to `mergePullRequest`).
   - Add a variables-aware query helper; **leave the existing `query()`
     untouched** so current call sites keep compiling:
     ```ts
     protected async queryWithVariables<TData, TVariables extends OperationVariables>(
       query: TypedDocumentNode<TData, TVariables>,
       variables: TVariables,
     ) {
       // same body as query(), but passes `variables` to this.client.query
       // with fetchPolicy "no-cache", and the same #mapError handling
     }
     ```
     If Apollo's `query` options type rejects the generic `variables`, mirror
     exactly how `mutate()` passes them; verify with `pnpm lint:tsc`.
3. Every provider method first checks `ref.provider !== AccountType.X` and
   throws, same shape as `mergePullRequest`:
   `` `${this.accountType} ${this.userIdentifier}: pull request comments cannot be loaded by this account` ``
   (for the write methods: `…: cannot comment on this pull request with this account`).
4. **GitHubProvider**
   - `getPullRequestComments`: `profile = await this.getProfile()`, then
     `this.queryWithVariables(QueryGetGitHubPullRequestComments, { id: ref.pullRequestId })`,
     return `transformGitHubCommentThreads(profile, data)`.
   - `replyToCommentThread`: `this.mutate(MutationAddGitHubPullRequestReviewThreadReply, { input: { pullRequestReviewThreadId: ref.threadId, body } })`.
   - `addPullRequestComment`: `this.mutate(MutationAddGitHubComment, { input: { subjectId: ref.pullRequestId, body } })`.
5. **GitLabProvider**
   - `getPullRequestComments`: `queryWithVariables(QueryGetGitLabMergeRequestDiscussions, { projectPath: ref.projectPath, iid: ref.iid })`;
     if `!data.project?.mergeRequest` throw
     `` `${this.accountType} ${this.userIdentifier}: merge request not found` ``;
     else return `transformGitLabCommentThreads({ profile, domain: this.auth.domain, data })`.
   - `replyToCommentThread`: `mutate(MutationCreateGitLabNote, { input: { noteableId: ref.noteableId, discussionId: ref.discussionId, body } })`.
   - `addPullRequestComment`: same mutation with `{ noteableId: ref.mergeRequestId, body }`.
   - Both: throw on non-empty `data.createNote?.errors`, exactly like
     `mergePullRequest` does for `mergeRequestAccept`.
6. **AzureProvider**
   - `getPullRequestComments`: `profile = await this.getProfile()`;
     `threads = await this.threads(ref.projectId, ref.repositoryId, String(ref.pullRequestId))`
     (reuse the existing private method);
     return `transformAzureCommentThreads(profile, ref, threads)`.
   - `replyToCommentThread`:
     ```ts
     await azureApi
       .post(
         "/:organization/:projectId/_apis/git/repositories/:repositoryId/pullrequests/:pullRequestId/threads/:threadId/comments",
         { content: body, parentCommentId: ref.parentCommentId, commentType: 1 },
         azureConfig({ organization: this.auth.organization, projectId: ref.projectId, repositoryId: ref.repositoryId, pullRequestId: String(ref.pullRequestId), threadId: String(ref.threadId) }, this.auth.token),
       )
       .catch((error) => this.#transformApiError(error));
     ```
     (`commentType: 1` = text; Azure's own REST example uses the numeric form.)
   - `addPullRequestComment`: POST to `…/pullrequests/:pullRequestId/threads`
     with `{ comments: [{ parentCommentId: 0, content: body, commentType: 1 }], status: 1 }`
     (`status: 1` = active).
7. **Tests** — new file `src/core/data-providers/pull-request-comments.test.ts`,
   copying the mocking setup of
   [merge-pull-request.test.ts](../../src/core/data-providers/merge-pull-request.test.ts)
   (mock `utils/graphql-client` and `services/api/azure/api` — add `post: jest.fn()`
   to the Azure mock). Note `getPullRequestComments` calls `getProfile()` first, so
   mock the viewer/currentUser/profile response before the comments response
   (`mockResolvedValueOnce` in order). Cover per provider:
   - fetch is called with the right document + variables (GitHub `{ id }`,
     GitLab `{ projectPath, iid }`, Azure GET path + params);
   - reply and new-comment call the right mutation/path with the exact input /
     body shown above;
   - wrong-provider ref rejects and makes no request;
   - GitLab `createNote.errors` → thrown; GitLab missing MR → thrown;
   - Azure API error → readable message (same as the merge tests).

### Gate 1

`pnpm lint:tsc && pnpm lint:eslint && pnpm test` all green. Commit:
`feat(comments): load PR comment threads from all providers`.

---

## Phase 2 — Read-only UI

### 2.1 Small shared changes

1. `src/components/body/body.tsx`: add `selectable` to the picked `TextProps`
   and forward it to `<Text>` (needed so comment text can be copied).
2. `src/components/page-header/page-header.tsx`: add optional
   `titleNumberOfLines?: number` and pass it to the `Heading` (PR titles can be
   long; default unchanged = no limit).
3. Relative time: extract the `timeAgo` `useMemo` from
   [issue-card.tsx](../../src/components/issue-card/issue-card.tsx) into
   `src/hooks/use-time-ago.ts` (`useTimeAgo(isoDate: string): string`, same
   `General/Time/*` keys and thresholds), and make `IssueCard` use it. No
   behavior change for issues.

### 2.2 Grouping util — `src/utils/group-comment-threads.ts`

```ts
type Titles = { unresolved: string; general: string; resolved: string };

const groupCommentThreads = (
  threads: CommentThread[],
  showResolved: boolean,
  titles: Titles,
): Section<CommentThread>[]
```

- Sections in order Unresolved → General (`None`) → Resolved (only when
  `showResolved`) (C4, C5). Omit empty sections.
- Within a section sort by `Date.parse(lastActivityAt)` descending.
- Test file next to it: order of sections, resolved hidden/shown, empty
  sections omitted, sort order.

### 2.3 Query hook — `src/hooks/queries/use-pull-request-comments-query.ts`

```ts
export const getPullRequestCommentsQueryKey = (accountId: string, pullRequestId: string) =>
  ["pull-request-comments", accountId, pullRequestId] as const;
```

Hook `usePullRequestCommentsQuery({ accountId, pullRequestId, commentsRef })`:
- provider lookup via `useContext(AccountsContext)` like
  [use-merge-pull-request.ts](../../src/hooks/mutations/use-merge-pull-request.ts);
- `useQuery` with the key above, `queryFn` throws
  `t("PullRequestCard/Merge/AccountMissing")` when the provider is missing,
  else `provider.getPullRequestComments(commentsRef)`;
- `refetchInterval: 60000` (C10),
  `enabled: macState === MacState.UNLOCKED` (same as
  [use-pull-requests-queries.ts](../../src/hooks/queries/use-pull-requests-queries.ts)).

### 2.4 Navigation

1. `src/core/models/root-stack-param-list.ts`: add
   ```ts
   PullRequestComments: {
     accountId: string;
     pullRequestId: string;
     title: string;
     url: string;
     commentsRef: CommentsRef;
   };
   ```
2. `src/pages/routes.tsx`: register
   `<RootStackNavigator.Screen name="PullRequestComments" component={PullRequestComments} />`.
3. `src/layouts/default-layout/default-layout.tsx`: the pull-requests
   `SidebarItem` is `active` for `"Dashboard"` **or** `"PullRequestComments"`.

### 2.5 Entry point on the card (C2)

1. `src/components/pull-request-card/pull-request-card.tsx`:
   - New optional prop `onOpenComments?: () => void`.
   - In the hover `$.actions` row, **before** Snooze, render (only when
     `onOpenComments` is set) a `TouchableOpacity` identical in structure to
     the Snooze one: `Icon name="Comment" size={14} color="textSecondary"`,
     label `t("PullRequestCard/Action/CommentsCount", { count: amountOfComments })`
     when `amountOfComments !== undefined`, else
     `t("PullRequestCard/Action/Comments")`; tooltip
     `t("PullRequestCard/Action/CommentsTooltip")`.
   - Compact layout: unchanged.
2. `src/components/pull-request-list/pull-request-list.tsx`:
   - `const navigation = useNavigation();`
   - `openComments = useCallback((pr: PullRequest) => { … }, [client, navigation])`
     that tracks `pull_request_comments_opened` (`id`, `provider`) and
     navigates to `"PullRequestComments"` with
     `{ accountId, pullRequestId: pr.id, title: pr.title, url: pr.url, commentsRef }`.
   - Pass `onOpenComments={item.commentsRef ? () => openComments(item) : undefined}`
     and add `openComments` to the `renderItem` deps.

### 2.6 Thread component — `src/components/comment-thread/`

`comment-thread.tsx` + `comment-thread.styles.ts` (unistyles
`createStyleSheet`, theme `spacing`/`colors` like
[pull-request-card.styles.ts](../../src/components/pull-request-card/pull-request-card.styles.ts)).

Props:
```ts
type Props = {
  thread: CommentThread;
  fallbackUrl: string;          // PR url, used when thread.url is undefined
  footer?: React.ReactNode;     // Reply button / composer (Phase 3)
};
```

Render (spec §3.2):
- Header row: `location` → `Body size="xs" color="textSecondary"`
  `` `${path}${line ? `:${line}` : ""}` `` (single line); `Outdated` and
  `Resolved` `Pill`s when applicable; right-aligned `Link` "Open" that calls
  `Linking.openURL(thread.url ?? fallbackUrl)`.
- One row per comment: `Attendee name avatarUrl size={20}`, author name in
  `Body size="xs" bold` (`t("PullRequestComments/Label/You")` when `isMine`),
  `useTimeAgo(createdAt)` in `Body size="xs" color="textSecondary"`, body in
  `Body size="s" selectable`.
  (Because `useTimeAgo` is a hook, render each comment via a small
  `CommentRow` sub-component.)
- Resolved threads: container `opacity: 0.6`.
- Wrap in `memo`.

### 2.7 Screen — `src/pages/pull-request-comments/`

`pull-request-comments.tsx` + `pull-request-comments.styles.ts`. Structure
modelled on [issues.tsx](../../src/pages/issues/issues.tsx):

- `const { params } = useRoute<RouteProp<RootStackParamList, "PullRequestComments">>();`
- `const [showResolved, setShowResolved] = useState(false);`
- Query via 2.3. Sections via 2.2 with translated titles.
- Layout inside `<DefaultLayout>`:
  1. Top row: `Button` "Back" (copy the back button in
     [add-account.tsx](../../src/pages/add-account/add-account.tsx):
     `type="neutral" size="xs" boldText={false}`, label
     `t("General/Button/Back")`, `onPress={goBack}`) and a `Link`
     `t("PullRequestComments/Action/OpenInBrowser")` → `Linking.openURL(params.url)`.
  2. `PageHeader` with `title={params.title}`, `titleNumberOfLines={1}`,
     `updatedAt={dataUpdatedAt || Date.now()}`, toggle options
     `[{ label: t("PullRequestComments/Filter/Active"), onPress: () => setShowResolved(false) }, { label: t("PullRequestComments/Filter/All"), onPress: () => setShowResolved(true) }]`,
     `selectedButtonIndex={showResolved ? 1 : 0}`.
  3. Body (spec §3.3):
     - `isLoading` → `ActivityIndicator`;
     - `error` → `<ErrorContainer errors={[error]} onErrorRetry={refetch} />`;
     - else a `SectionList` (`renderSectionHeader` = `Body bold size="xs"`
       like the PR list) with `ListHeaderComponent` = truncation notice when
       `data.isTruncated` and `ListEmptyComponent` = "No active comments"
       (+ hint when `!showResolved` and any thread is `Resolved`).
- `keyExtractor={(thread) => thread.id}`.

### 2.8 Translations — `src/assets/locales/en.json`

Add (keep the file's key grouping):

```json
"PullRequestCard/Action/Comments": "Comments",
"PullRequestCard/Action/CommentsCount": "Comments ({count})",
"PullRequestCard/Action/CommentsTooltip": "Show comments",
"PullRequestComments/Section/Unresolved": "Unresolved",
"PullRequestComments/Section/General": "Comments",
"PullRequestComments/Section/Resolved": "Resolved",
"PullRequestComments/Filter/Active": "Active",
"PullRequestComments/Filter/All": "All",
"PullRequestComments/Label/You": "You",
"PullRequestComments/Label/Outdated": "Outdated",
"PullRequestComments/Label/Resolved": "Resolved",
"PullRequestComments/Action/Open": "Open",
"PullRequestComments/Action/OpenInBrowser": "Open in browser",
"PullRequestComments/Empty/Heading": "No active comments",
"PullRequestComments/Empty/ResolvedHint": "Switch to All to see resolved threads",
"PullRequestComments/Truncated": "Some comments are not shown — open the pull request in your browser to see all of them."
```

`TranslationKey` is derived from this file (see `contexts/intl.tsx`), so
`pnpm lint:tsc` catches typos.

### Gate 2

1. `pnpm lint && pnpm test` green.
2. Manual (ask the user to run `pnpm start` + `pnpm mac` if you cannot run the
   macOS app yourself): open the comments screen from a GitHub, GitLab and
   Azure PR; check spec acceptance criteria 1, 2 and 6.

Commit: `feat(comments): show PR comment threads in the popover`.

---

## Phase 3 — Replying (G2, G3)

### 3.1 Mutation hook — `src/hooks/mutations/use-post-pull-request-comment.ts`

Modelled on [use-merge-pull-request.ts](../../src/hooks/mutations/use-merge-pull-request.ts).

```ts
export type PostTarget =
  | { kind: "reply"; replyRef: ReplyRef }
  | { kind: "new"; commentsRef: CommentsRef };

const usePostPullRequestComment = ({ accountId, pullRequestId }: { accountId: string; pullRequestId: string }) => {
  // provider lookup, queryClient, toast, t, guava client — as in the merge hook
  const mutation = useMutation({
    mutationFn: async ({ target, body }: { target: PostTarget; body: string }) => {
      // throw AccountMissing if no provider
      // trimmed = body.trim(); throw if empty
      // reply → provider.replyToCommentThread(target.replyRef, trimmed)
      // new   → provider.addPullRequestComment(target.commentsRef, trimmed)
    },
    onSuccess: async (_data, { target }) => {
      // trackEvent("pull_request_comment_posted", { id: pullRequestId, kind: target.kind })
      // addToast({ message: t("PullRequestComments/Post/Success"), icon: "Comment", iconColor: "accentGreen" })
      // await Promise.all([
      //   invalidate getPullRequestCommentsQueryKey(accountId, pullRequestId),
      //   invalidate ["pull-requests", accountId],   // refresh the card's count (C14)
      // ])
    },
    onError: (error, { target }) => {
      // trackEvent("pull_request_comment_failed", { id: pullRequestId, kind: target.kind })
      // addToast({ message: error.message, type: "error" })
    },
  });

  return {
    isPosting: mutation.isPending,
    // onPosted lets the caller close/clear its composer only on success (C14).
    post: (target: PostTarget, body: string, onPosted: () => void) => {
      if (!mutation.isPending) {
        mutation.mutate({ target, body }, { onSuccess: onPosted });
      }
    },
  };
};
```

Use `mutate` (not `mutateAsync`) so a failure never becomes an unhandled
promise rejection — the error is already shown by `onError`.

### 3.2 Composer — `src/components/comment-composer/`

`comment-composer.tsx` + `comment-composer.styles.ts`.

```ts
type Props = {
  placeholder: string;
  isPosting: boolean;
  onSubmit: (body: string) => void;
  onCancel: () => void;
};
```

- Owns its `text` state (unmounting discards the draft — C11).
- `TextInput` from `react-native-macos` (not `components/text-input`, which is
  single-line): `multiline`, `autoFocus`, `enableFocusRing={false}`,
  `placeholderTextColor={colors.textSecondary}`, style based on
  [text-input.styles.ts](../../src/components/text-input/text-input.styles.ts)
  `input` with `minHeight: 64`, `maxHeight: 160`.
- `⌘↩` (C13): `submitKeyEvents={[{ key: "Enter", metaKey: true }]}` and
  `onSubmitEditing={submit}`. Verify in the running app that plain `↩` still
  inserts a newline; if not, remove both props (C13 fallback) and note it in
  the PR description.
- Buttons row (right-aligned): `Button` Cancel (`type="neutral" size="xs"`)
  and `Button` Send (`size="xs"`, label `t("PullRequestComments/Action/Send")`
  / `t("PullRequestComments/Action/Sending")` while posting,
  `disabled={isPosting || text.trim() === ""}`).
- `submit` = `if (!isPosting && text.trim()) onSubmit(text)`.

### 3.3 Wire into the screen

In `pull-request-comments.tsx`:

- `const [composerTarget, setComposerTarget] = useState<string | null>(null);`
  — a thread id, `"new"`, or `null`. Only one composer is open at a time (C11).
- For each thread pass a `footer` to `CommentThread`:
  - `thread.replyRef` undefined → no footer;
  - `composerTarget === thread.id` → `CommentComposer` whose `onSubmit` calls
    `post({ kind: "reply", replyRef: thread.replyRef }, body, () => setComposerTarget(null))`;
  - else a `Button` "Reply" (`size="xs" type="neutral"`) →
    `setComposerTarget(thread.id)`.
- Below the `SectionList` (outside it, always visible):
  `composerTarget === "new"` ? `CommentComposer` posting
  `{ kind: "new", commentsRef: params.commentsRef }` : a `Button`
  `t("PullRequestComments/Action/NewComment")` →
  `setComposerTarget("new")`.
- Hide the "New comment" button/composer while the query is in the error
  state.

### 3.4 Translations

```json
"PullRequestComments/Action/Reply": "Reply",
"PullRequestComments/Action/NewComment": "New comment",
"PullRequestComments/Action/Send": "Send",
"PullRequestComments/Action/Sending": "Sending…",
"PullRequestComments/Action/Cancel": "Cancel",
"PullRequestComments/Placeholder/Reply": "Write a reply…",
"PullRequestComments/Placeholder/New": "Write a comment…",
"PullRequestComments/Post/Success": "Comment posted",
"PullRequestComments/Error/Empty": "A comment can't be empty"
```

### Gate 3

1. `pnpm lint && pnpm test` green.
2. Manual on each provider (use a throwaway PR): spec acceptance criteria 3, 4
   and 5.

Commit: `feat(comments): reply to threads and post new PR comments`.

---

## Phase 3b — Resolve / un-resolve (C12)

Added during implementation at the user's request (C12 moved into v1).

1. Model: `ResolveRef` union (GitHub `threadId`, GitLab `discussionId` =
   `Discussion.id` — not `replyId`, Azure project/repo/PR/thread ids) and an
   optional `CommentThread.resolveRef`.
2. GraphQL: add `viewerCanResolve` / `viewerCanUnresolve` to the GitHub thread
   query and `userPermissions { resolveNote }` to the GitLab note query; new
   documents `resolve-review-thread.ts`, `unresolve-review-thread.ts` (GitHub)
   and `discussion-toggle-resolve.ts` (GitLab). Regenerate with codegen.
3. Azure: PATCH key `…/pullrequests/:pullRequestId/threads/:threadId`.
4. Transformers set `resolveRef` per C12; providers implement
   `setCommentThreadResolved(ref, resolved)` (GitLab throws on payload
   `errors`; Azure PATCHes `status` 2 / 1).
5. Hook `use-resolve-comment-thread.ts` (toast, invalidate comments + PR list,
   pending state scoped to one thread). Screen: **Resolve** / **Unresolve**
   button next to **Reply**, "Resolving…" while pending.
6. Tests: transformer `resolveRef` cases and provider calls per provider.

Commit: `feat(comments): resolve and unresolve comment threads`.

## Phase 4 — Documentation

1. New `docs/features/comments.md`, in the style of
   [merge.md](../features/merge.md): what the feature does, the entry point,
   "active" definition, the provider mapping table (spec §4, trimmed), limits
   (C9), and code links to the transformers / providers / hooks.
2. `README.md` feature list: add
   `- [x] [Read and reply to PR comments](docs/features/comments.md)` after
   "See Pipeline Status".
3. [open-items.md](./open-items.md): add a "PR comments follow-ups" item
   listing the compact-card entry point, markdown
   rendering, pagination.
4. Spec header: change `Status: draft` to `Status: implemented`.

Commit: `docs(comments): document PR comments`.

---

## Appendix A — Files touched

| New | Changed |
| --- | ------- |
| `src/core/models/pull-request-comment.ts` | `src/core/models/pull-request.ts` |
| `src/core/gql/github/queries/pull-request-comments.ts` | `src/core/models/root-stack-param-list.ts` |
| `src/core/gql/github/mutations/add-pull-request-review-thread-reply.ts` | `src/core/transformers/{github,gitlab,azure}/*-pull-request.ts` (+ tests) |
| `src/core/gql/github/mutations/add-comment.ts` | `src/core/gql/{github,gitlab}/codegen/*` (generated) |
| `src/core/gql/gitlab/queries/merge-request-discussions.ts` | `src/core/services/api/azure/models/{thread-response,api-model}.ts` |
| `src/core/gql/gitlab/mutations/create-note.ts` | `src/core/services/api/azure/api.ts` |
| `src/core/transformers/{github,gitlab,azure}/*-comment-threads.ts` (+ tests) | `src/core/data-providers/{provider,base-provider,github-provider,gitlab-provider,azure-provider}.ts` |
| `src/core/data-providers/pull-request-comments.test.ts` | `src/components/{body,page-header,issue-card,pull-request-card,pull-request-list}/*.tsx` |
| `src/utils/clean-comment-body.ts` (+ test) | `src/layouts/default-layout/default-layout.tsx` |
| `src/utils/group-comment-threads.ts` (+ test) | `src/pages/routes.tsx` |
| `src/hooks/use-time-ago.ts` | `src/assets/locales/en.json` |
| `src/hooks/queries/use-pull-request-comments-query.ts` | `README.md`, `docs/design/open-items.md` |
| `src/hooks/mutations/use-post-pull-request-comment.ts` | |
| `src/components/comment-thread/*` | |
| `src/components/comment-composer/*` | |
| `src/pages/pull-request-comments/*` | |
| `docs/features/comments.md` | |

## Appendix B — Known risks

| Risk | Mitigation |
| ---- | ---------- |
| GitHub codegen needs a token. | Step 1.4: stop and ask; never hand-write generated types. |
| Old self-hosted GitLab may lack `Note.url` or `Discussion.replyId` → the whole query fails. | Error is shown on the screen (not the PR list). If reported, drop `url` from the query first (falls back to the PR URL). |
| Azure identity match by `displayName` (KI-5). | Only affects the "You" label. |
| Nested touchable inside the card `Pressable`. | Same structure as the existing Snooze/Hide buttons, which already work. |
| `submitKeyEvents` multiline behavior on react-native-macos 0.83. | Verify manually; fallback documented in 3.2. |
| Posting from a PR whose account token lacks write scope. | Error toast with provider message (C14, C16). |
