import { graphql } from "../codegen";

const MutationResolveGitHubReviewThread = graphql(`
  mutation ResolveGitHubReviewThread($input: ResolveReviewThreadInput!) {
    resolveReviewThread(input: $input) {
      thread {
        id
        isResolved
      }
    }
  }
`);

export default MutationResolveGitHubReviewThread;
