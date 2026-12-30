// Bots (CI, coverage, renovate…) hide metadata in HTML comments; it is noise
// in a plain-text view (C7).
const cleanCommentBody = (body: string): string =>
  body.replace(/<!--[\s\S]*?-->/g, "").trim();

export default cleanCommentBody;
