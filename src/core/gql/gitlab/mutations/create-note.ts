import { graphql } from "../codegen";

const MutationCreateGitLabNote = graphql(`
  mutation CreateGitLabNote($input: CreateNoteInput!) {
    createNote(input: $input) {
      errors
      note {
        id
      }
    }
  }
`);

export default MutationCreateGitLabNote;
