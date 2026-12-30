import getOAuthCode from "./get-oauth-code";

const ISS = "iss=https%3A%2F%2Fgithub.com%2Flogin%2Foauth";

describe("getOAuthCode", () => {
  it("reads the code when it is the only parameter", () => {
    expect(getOAuthCode("gitbar://github?code=abc123")).toBe("abc123");
  });

  it("ignores the iss parameter GitHub adds after the code", () => {
    expect(getOAuthCode(`gitbar://github?code=abc123&${ISS}`)).toBe("abc123");
  });

  it("reads the code regardless of parameter order", () => {
    expect(getOAuthCode(`gitbar://github?${ISS}&code=abc123&state=xyz`)).toBe(
      "abc123",
    );
  });

  it("does not mistake another parameter ending in code for the code", () => {
    expect(getOAuthCode("gitbar://github?error_code=1&code=abc123")).toBe(
      "abc123",
    );
  });

  it("ignores a URL fragment", () => {
    expect(getOAuthCode("gitbar://github?code=abc123#_=_")).toBe("abc123");
  });

  it("returns null when authorization was denied", () => {
    expect(
      getOAuthCode(`gitbar://github?error=access_denied&${ISS}`),
    ).toBeNull();
  });

  it("returns null when the code is empty or the query is missing", () => {
    expect(getOAuthCode("gitbar://github?code=")).toBeNull();
    expect(getOAuthCode("gitbar://github")).toBeNull();
  });
});
