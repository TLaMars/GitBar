import { graphql } from "../codegen";

const MutationAddGitHubPullRequestReviewThreadReply = graphql(`
  mutation AddGitHubPullRequestReviewThreadReply(
    $input: AddPullRequestReviewThreadReplyInput!
  ) {
    addPullRequestReviewThreadReply(input: $input) {
      comment {
        id
      }
    }
  }
`);

export default MutationAddGitHubPullRequestReviewThreadReply;
