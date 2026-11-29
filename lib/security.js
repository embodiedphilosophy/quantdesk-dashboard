// Extra protection for form posts, on top of the strict sign-in cookie. Browsers tell us where a request came from; the page's
// no-referrer setting makes Origin the literal text "null" for our own forms, which is fine (the cookie still decides).
export function sameSite(request) {
  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite && !['same-origin', 'none'].includes(fetchSite)) return false;
  const origin = request.headers.get('origin');
  if (origin && origin !== 'null') {
    try { if (new URL(origin).host !== new URL(request.url).host) return false; } catch { return false; }
  }
  return true;
}
