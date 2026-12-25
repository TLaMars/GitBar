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
            viewerCanResolve
            viewerCanUnresolve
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
