/**
 * Reads the authorization code from an OAuth callback URL, or null when the
 * provider sent none (e.g. `?error=access_denied`).
 *
 * Only `code` may be read: providers add other parameters to the callback, such
 * as the `iss` GitHub appends (RFC 9207). Anything left attached to the code
 * makes the token exchange fail with `bad_verification_code`.
 */
const getOAuthCode = (callbackUrl: string): string | null => {
  const [urlWithoutFragment] = callbackUrl.split("#");
  const query = urlWithoutFragment.split("?")[1] ?? "";
  return new URLSearchParams(query).get("code") || null;
};

export default getOAuthCode;
