const ORIGIN = 'https://comix.li';
const TITLE_PATH = /^\/title\/[a-z0-9]+-[a-z0-9-]+$/;
const READER_PATH = /^\/title\/[a-z0-9]+-[a-z0-9-]+\/\d+-chapter-[a-z0-9.-]+$/;

// Validate URL inputs only. This project does not fetch Comix server-side.
export function validateInput(raw, chapter, reader = false) {
  let url;
  try { url = new URL(raw); } catch { throw new Error('Enter a valid Comix URL.'); }
  const pathPattern = reader ? READER_PATH : TITLE_PATH;
  if (url.origin !== ORIGIN || url.username || url.password || !pathPattern.test(url.pathname) ||
      !/^\d{1,5}(?:\.\d{1,3})?$/.test(String(chapter))) {
    throw new Error('Enter a Comix URL and numeric chapter.');
  }
  return ORIGIN + url.pathname;
}
