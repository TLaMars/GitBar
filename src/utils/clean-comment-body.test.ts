import cleanCommentBody from "./clean-comment-body";

describe("cleanCommentBody", () => {
  it("strips a single-line HTML comment", () => {
    expect(cleanCommentBody("Coverage 80% <!-- bot:coverage -->")).toBe(
      "Coverage 80%",
    );
  });

  it("strips multi-line HTML comments", () => {
    expect(
      cleanCommentBody(
        "<!--\nrenovate-meta: {}\n-->\nUpdate dependency\n<!-- a --><!-- b -->",
      ),
    ).toBe("Update dependency");
  });

  it("trims surrounding whitespace", () => {
    expect(cleanCommentBody("\n\n  Looks good  \n")).toBe("Looks good");
  });

  it("leaves normal markdown untouched", () => {
    const body = "**Bold** and `code`\n\n- item\n> quote <b>html</b>";
    expect(cleanCommentBody(body)).toBe(body);
  });
});
