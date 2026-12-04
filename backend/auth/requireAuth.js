// S1: requireAuth middleware.
// Put it in front of any route that needs a logged-in user:
//   router.get('/id/:id', requireAuth, handler)
// It checks the "Authorization: Bearer <token>" header. If the token is real
// (signed with our JWT_SECRET, not expired, and carries a role and an orgId),
// it puts { name, role, orgId } on req.user and calls next(). Otherwise it
// stops the request with 401 and { error: "..." }.
// req.user.orgId is the ONLY place routes may get the organization from.
const jwt = require('jsonwebtoken');

// a MongoDB ObjectId written as text is exactly 24 hex characters
const isObjectIdString = (v) => typeof v === 'string' && /^[a-f0-9]{24}$/i.test(v);

module.exports = function requireAuth(req, res, next) {
  // expected header: "Authorization: Bearer eyJhbGciOi..."
  const [scheme, token] = (req.header('Authorization') || '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Not logged in' });
  }

  try {
    // throws if the signature is wrong, the token is expired, or it's garbage.
    // algorithms: only accept the HS256 tokens our login route creates.
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256']
    });

    // tokens issued before orgId was added to login (or tampered ones) are
    // rejected, so no route can ever run with an undefined org
    if (typeof decoded.role !== 'string' || !isObjectIdString(decoded.orgId)) {
      throw new Error('token is missing role or orgId');
    }

    // copy only the fields we expect, nothing else from the token
    req.user = { name: decoded.name, role: decoded.role, orgId: decoded.orgId };
    next();
  } catch (err) {
    return res
      .status(401)
      .json({ error: 'Invalid or expired session, please log in again' });
  }
};
