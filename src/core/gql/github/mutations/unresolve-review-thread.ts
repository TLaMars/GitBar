import { graphql } from "../codegen";

const MutationUnresolveGitHubReviewThread = graphql(`
  mutation UnresolveGitHubReviewThread($input: UnresolveReviewThreadInput!) {
    unresolveReviewThread(input: $input) {
      thread {
        id
        isResolved
      }
    }
  }
`);

export default MutationUnresolveGitHubReviewThread;
