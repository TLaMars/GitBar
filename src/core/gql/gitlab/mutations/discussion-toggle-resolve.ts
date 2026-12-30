import { graphql } from "../codegen";

const MutationToggleGitLabDiscussionResolve = graphql(`
  mutation ToggleGitLabDiscussionResolve(
    $input: DiscussionToggleResolveInput!
  ) {
    discussionToggleResolve(input: $input) {
      errors
      discussion {
        id
        resolved
      }
    }
  }
`);

export default MutationToggleGitLabDiscussionResolve;
