// S1: input-cleaning helpers used by the routes.

// Fields a request body may never set: the record's id, its organization,
// and Mongoose's version key. (The org always comes from withOrg / the JWT.)
const PROTECTED = ['_id', 'org', 'orgs', '__v'];

// Returns a copy of a create/update body without protected fields, without
// MongoDB operators ($set, $where, ...) and without dotted paths into them
// (e.g. "orgs.0"). `extra` lists more fields a route wants to drop.
function safeBody(body, extra = []) {
  const clean = {};
  if (!body || typeof body !== 'object' || Array.isArray(body)) return clean;
  for (const [key, value] of Object.entries(body)) {
    const root = key.split('.')[0];
    if (key.startsWith('$') || PROTECTED.includes(root) || extra.includes(root)) {
      continue;
    }
    clean[key] = value;
  }
  return clean;
}

// Search text from the query string is matched literally: special regex
// characters are escaped, and anything that isn't plain text becomes ''.
// Prevents invalid-regex 500 errors and slow "regex bomb" searches.
function escapeRegex(text) {
  if (typeof text !== 'string') return '';
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = { safeBody, escapeRegex };
