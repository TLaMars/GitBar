import { graphql } from "../codegen";

const QueryGetGitLabMergeRequestDiscussions = graphql(`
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
                userPermissions {
                  resolveNote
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
`);

export default QueryGetGitLabMergeRequestDiscussions;
