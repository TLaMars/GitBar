import { graphql } from "../codegen";

const MutationAddGitHubComment = graphql(`
  mutation AddGitHubComment($input: AddCommentInput!) {
    addComment(input: $input) {
      commentEdge {
        node {
          id
        }
      }
    }
  }
`);

export default MutationAddGitHubComment;
