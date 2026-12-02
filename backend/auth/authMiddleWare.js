// Backward-compatible alias only: it exports the same function as requireAuth.js.
// All routes now import requireAuth directly; this file stays so any older
// imports of authMiddleWare (e.g. on teammates' branches) keep working.
module.exports = require('./requireAuth');
