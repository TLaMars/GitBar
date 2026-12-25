/* eslint-disable */
import * as types from "./graphql";
import { TypedDocumentNode as DocumentNode } from "@graphql-typed-document-node/core";

/**
 * Map of all GraphQL operations in the project.
 *
 * This map has several performance disadvantages:
 * 1. It is not tree-shakeable, so it will include all operations in the project.
 * 2. It is not minifiable, so the string of a GraphQL query will be multiple times inside the bundle.
 * 3. It does not support dead code elimination, so it will add unused operations.
 *
 * Therefore it is highly recommended to use the babel or swc plugin for production.
 * Learn more about it here: https://the-guild.dev/graphql/codegen/plugins/presets/preset-client#reducing-bundle-size
 */
type Documents = {
  "\n  fragment GitLabPullRequest on MergeRequestConnection {\n    nodes {\n      title\n      id\n      iid\n      webUrl\n      draft\n      diffHeadSha\n      author {\n        name\n        username\n        avatarUrl\n        bot\n      }\n      reviewers {\n        nodes {\n          name\n          username\n          avatarUrl\n          mergeRequestInteraction {\n            approved\n            reviewState\n          }\n        }\n      }\n      commenters {\n        nodes {\n          username\n        }\n      }\n      sourceProject {\n        name\n        id\n      }\n      targetProject {\n        id\n        name\n        fullPath\n      }\n      approved\n      approvalsRequired\n      conflicts\n      detailedMergeStatus\n      resolvableDiscussionsCount\n      resolvedDiscussionsCount\n      userNotesCount\n      createdAt\n      updatedAt\n      headPipeline {\n        status\n        detailedStatus {\n          detailsPath\n        }\n      }\n    }\n  }\n": typeof types.GitLabPullRequestFragmentDoc;
  "\n  mutation CreateGitLabNote($input: CreateNoteInput!) {\n    createNote(input: $input) {\n      errors\n      note {\n        id\n      }\n    }\n  }\n": typeof types.CreateGitLabNoteDocument;
  "\n  mutation ToggleGitLabDiscussionResolve(\n    $input: DiscussionToggleResolveInput!\n  ) {\n    discussionToggleResolve(input: $input) {\n      errors\n      discussion {\n        id\n        resolved\n      }\n    }\n  }\n": typeof types.ToggleGitLabDiscussionResolveDocument;
  "\n  mutation AcceptGitLabMergeRequest($input: MergeRequestAcceptInput!) {\n    mergeRequestAccept(input: $input) {\n      errors\n      mergeRequest {\n        id\n        state\n      }\n    }\n  }\n": typeof types.AcceptGitLabMergeRequestDocument;
  "\n  query GetCurrentUser {\n    currentUser {\n      id\n      avatarUrl\n      username\n      name\n    }\n  }\n": typeof types.GetCurrentUserDocument;
  "\n  query GetGitLabMergeRequestDiscussions($projectPath: ID!, $iid: String!) {\n    project(fullPath: $projectPath) {\n      mergeRequest(iid: $iid) {\n        id\n        discussions(first: 100) {\n          pageInfo {\n            hasNextPage\n          }\n          nodes {\n            id\n            replyId\n            resolvable\n            resolved\n            notes(first: 50) {\n              pageInfo {\n                hasNextPage\n              }\n              nodes {\n                id\n                body\n                system\n                url\n                createdAt\n                author {\n                  name\n                  username\n                  avatarUrl\n                  bot\n                }\n                userPermissions {\n                  resolveNote\n                }\n                position {\n                  filePath\n                  newPath\n                  newLine\n                  oldLine\n                }\n              }\n            }\n          }\n        }\n      }\n    }\n  }\n": typeof types.GetGitLabMergeRequestDiscussionsDocument;
  "\n  query GetGitLabPullRequests {\n    currentUser {\n      contributedProjects {\n        nodes {\n          archived\n          mergeRequests(state: opened) {\n            ...GitLabPullRequest\n          }\n        }\n      }\n    }\n  }\n": typeof types.GetGitLabPullRequestsDocument;
};
const documents: Documents = {
  "\n  fragment GitLabPullRequest on MergeRequestConnection {\n    nodes {\n      title\n      id\n      iid\n      webUrl\n      draft\n      diffHeadSha\n      author {\n        name\n        username\n        avatarUrl\n        bot\n      }\n      reviewers {\n        nodes {\n          name\n          username\n          avatarUrl\n          mergeRequestInteraction {\n            approved\n            reviewState\n          }\n        }\n      }\n      commenters {\n        nodes {\n          username\n        }\n      }\n      sourceProject {\n        name\n        id\n      }\n      targetProject {\n        id\n        name\n        fullPath\n      }\n      approved\n      approvalsRequired\n      conflicts\n      detailedMergeStatus\n      resolvableDiscussionsCount\n      resolvedDiscussionsCount\n      userNotesCount\n      createdAt\n      updatedAt\n      headPipeline {\n        status\n        detailedStatus {\n          detailsPath\n        }\n      }\n    }\n  }\n":
    types.GitLabPullRequestFragmentDoc,
  "\n  mutation CreateGitLabNote($input: CreateNoteInput!) {\n    createNote(input: $input) {\n      errors\n      note {\n        id\n      }\n    }\n  }\n":
    types.CreateGitLabNoteDocument,
  "\n  mutation ToggleGitLabDiscussionResolve(\n    $input: DiscussionToggleResolveInput!\n  ) {\n    discussionToggleResolve(input: $input) {\n      errors\n      discussion {\n        id\n        resolved\n      }\n    }\n  }\n":
    types.ToggleGitLabDiscussionResolveDocument,
  "\n  mutation AcceptGitLabMergeRequest($input: MergeRequestAcceptInput!) {\n    mergeRequestAccept(input: $input) {\n      errors\n      mergeRequest {\n        id\n        state\n      }\n    }\n  }\n":
    types.AcceptGitLabMergeRequestDocument,
  "\n  query GetCurrentUser {\n    currentUser {\n      id\n      avatarUrl\n      username\n      name\n    }\n  }\n":
    types.GetCurrentUserDocument,
  "\n  query GetGitLabMergeRequestDiscussions($projectPath: ID!, $iid: String!) {\n    project(fullPath: $projectPath) {\n      mergeRequest(iid: $iid) {\n        id\n        discussions(first: 100) {\n          pageInfo {\n            hasNextPage\n          }\n          nodes {\n            id\n            replyId\n            resolvable\n            resolved\n            notes(first: 50) {\n              pageInfo {\n                hasNextPage\n              }\n              nodes {\n                id\n                body\n                system\n                url\n                createdAt\n                author {\n                  name\n                  username\n                  avatarUrl\n                  bot\n                }\n                userPermissions {\n                  resolveNote\n                }\n                position {\n                  filePath\n                  newPath\n                  newLine\n                  oldLine\n                }\n              }\n            }\n          }\n        }\n      }\n    }\n  }\n":
    types.GetGitLabMergeRequestDiscussionsDocument,
  "\n  query GetGitLabPullRequests {\n    currentUser {\n      contributedProjects {\n        nodes {\n          archived\n          mergeRequests(state: opened) {\n            ...GitLabPullRequest\n          }\n        }\n      }\n    }\n  }\n":
    types.GetGitLabPullRequestsDocument,
};

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 *
 *
 * @example
 * ```ts
 * const query = graphql(`query GetUser($id: ID!) { user(id: $id) { name } }`);
 * ```
 *
 * The query argument is unknown!
 * Please regenerate the types.
 */
export function graphql(source: string): unknown;

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: "\n  fragment GitLabPullRequest on MergeRequestConnection {\n    nodes {\n      title\n      id\n      iid\n      webUrl\n      draft\n      diffHeadSha\n      author {\n        name\n        username\n        avatarUrl\n        bot\n      }\n      reviewers {\n        nodes {\n          name\n          username\n          avatarUrl\n          mergeRequestInteraction {\n            approved\n            reviewState\n          }\n        }\n      }\n      commenters {\n        nodes {\n          username\n        }\n      }\n      sourceProject {\n        name\n        id\n      }\n      targetProject {\n        id\n        name\n        fullPath\n      }\n      approved\n      approvalsRequired\n      conflicts\n      detailedMergeStatus\n      resolvableDiscussionsCount\n      resolvedDiscussionsCount\n      userNotesCount\n      createdAt\n      updatedAt\n      headPipeline {\n        status\n        detailedStatus {\n          detailsPath\n        }\n      }\n    }\n  }\n",
): (typeof documents)["\n  fragment GitLabPullRequest on MergeRequestConnection {\n    nodes {\n      title\n      id\n      iid\n      webUrl\n      draft\n      diffHeadSha\n      author {\n        name\n        username\n        avatarUrl\n        bot\n      }\n      reviewers {\n        nodes {\n          name\n          username\n          avatarUrl\n          mergeRequestInteraction {\n            approved\n            reviewState\n          }\n        }\n      }\n      commenters {\n        nodes {\n          username\n        }\n      }\n      sourceProject {\n        name\n        id\n      }\n      targetProject {\n        id\n        name\n        fullPath\n      }\n      approved\n      approvalsRequired\n      conflicts\n      detailedMergeStatus\n      resolvableDiscussionsCount\n      resolvedDiscussionsCount\n      userNotesCount\n      createdAt\n      updatedAt\n      headPipeline {\n        status\n        detailedStatus {\n          detailsPath\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: "\n  mutation CreateGitLabNote($input: CreateNoteInput!) {\n    createNote(input: $input) {\n      errors\n      note {\n        id\n      }\n    }\n  }\n",
): (typeof documents)["\n  mutation CreateGitLabNote($input: CreateNoteInput!) {\n    createNote(input: $input) {\n      errors\n      note {\n        id\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: "\n  mutation ToggleGitLabDiscussionResolve(\n    $input: DiscussionToggleResolveInput!\n  ) {\n    discussionToggleResolve(input: $input) {\n      errors\n      discussion {\n        id\n        resolved\n      }\n    }\n  }\n",
): (typeof documents)["\n  mutation ToggleGitLabDiscussionResolve(\n    $input: DiscussionToggleResolveInput!\n  ) {\n    discussionToggleResolve(input: $input) {\n      errors\n      discussion {\n        id\n        resolved\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: "\n  mutation AcceptGitLabMergeRequest($input: MergeRequestAcceptInput!) {\n    mergeRequestAccept(input: $input) {\n      errors\n      mergeRequest {\n        id\n        state\n      }\n    }\n  }\n",
): (typeof documents)["\n  mutation AcceptGitLabMergeRequest($input: MergeRequestAcceptInput!) {\n    mergeRequestAccept(input: $input) {\n      errors\n      mergeRequest {\n        id\n        state\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: "\n  query GetCurrentUser {\n    currentUser {\n      id\n      avatarUrl\n      username\n      name\n    }\n  }\n",
): (typeof documents)["\n  query GetCurrentUser {\n    currentUser {\n      id\n      avatarUrl\n      username\n      name\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: "\n  query GetGitLabMergeRequestDiscussions($projectPath: ID!, $iid: String!) {\n    project(fullPath: $projectPath) {\n      mergeRequest(iid: $iid) {\n        id\n        discussions(first: 100) {\n          pageInfo {\n            hasNextPage\n          }\n          nodes {\n            id\n            replyId\n            resolvable\n            resolved\n            notes(first: 50) {\n              pageInfo {\n                hasNextPage\n              }\n              nodes {\n                id\n                body\n                system\n                url\n                createdAt\n                author {\n                  name\n                  username\n                  avatarUrl\n                  bot\n                }\n                userPermissions {\n                  resolveNote\n                }\n                position {\n                  filePath\n                  newPath\n                  newLine\n                  oldLine\n                }\n              }\n            }\n          }\n        }\n      }\n    }\n  }\n",
): (typeof documents)["\n  query GetGitLabMergeRequestDiscussions($projectPath: ID!, $iid: String!) {\n    project(fullPath: $projectPath) {\n      mergeRequest(iid: $iid) {\n        id\n        discussions(first: 100) {\n          pageInfo {\n            hasNextPage\n          }\n          nodes {\n            id\n            replyId\n            resolvable\n            resolved\n            notes(first: 50) {\n              pageInfo {\n                hasNextPage\n              }\n              nodes {\n                id\n                body\n                system\n                url\n                createdAt\n                author {\n                  name\n                  username\n                  avatarUrl\n                  bot\n                }\n                userPermissions {\n                  resolveNote\n                }\n                position {\n                  filePath\n                  newPath\n                  newLine\n                  oldLine\n                }\n              }\n            }\n          }\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: "\n  query GetGitLabPullRequests {\n    currentUser {\n      contributedProjects {\n        nodes {\n          archived\n          mergeRequests(state: opened) {\n            ...GitLabPullRequest\n          }\n        }\n      }\n    }\n  }\n",
): (typeof documents)["\n  query GetGitLabPullRequests {\n    currentUser {\n      contributedProjects {\n        nodes {\n          archived\n          mergeRequests(state: opened) {\n            ...GitLabPullRequest\n          }\n        }\n      }\n    }\n  }\n"];

export function graphql(source: string) {
  return (documents as any)[source] ?? {};
}

export type DocumentType<TDocumentNode extends DocumentNode<any, any>> =
  TDocumentNode extends DocumentNode<infer TType, any> ? TType : never;
