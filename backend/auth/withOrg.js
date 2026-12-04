// S1: shared organization-isolation helper.
// Every client/event/service query goes through this, so each user only ever
// sees and changes their own organization's records.
//
//   events.findOne(withOrg({ _id: req.params.id }, req))
//     -> { _id: ..., org: ObjectId(<the user's orgId>) }
//   clients.find(withOrg({}, req, 'orgs'))
//     -> { orgs: ObjectId(...) }   ("the orgs array contains this org")
//
// The org ALWAYS comes from req.user.orgId (set by requireAuth from the signed
// JWT), never from the request body, URL, or query string.
const mongoose = require('mongoose');

function withOrg(filter = {}, req, field = 'org') {
  const orgId = req && req.user && req.user.orgId;

  // only possible if a route forgot requireAuth: refuse to run the query
  // rather than risk one that matches every organization
  if (typeof orgId !== 'string' || !/^[a-f0-9]{24}$/i.test(orgId)) {
    throw new Error('withOrg called without a logged-in user');
  }

  // a new object (the caller's filter is not changed); the org key goes last
  // so it overrides any org/orgs value already in the filter.
  // A real ObjectId, because aggregation pipelines don't convert strings.
  return { ...filter, [field]: new mongoose.Types.ObjectId(orgId) };
}

module.exports = withOrg;
