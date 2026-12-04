// This file stores all the API endpoints for making calls to the "clients" collection in the MongoDB database

// Import functionalities
const express = require('express');
const router = express.Router();

// S1: requireAuth checks the JWT; requireRole('editor') guards every write;
// withOrg adds the user's org (from the JWT only) to every query;
// safeBody/escapeRegex clean user input; HttpError sends 404/409 through
// the B2 error handler
const requireAuth = require('../auth/requireAuth');
const requireRole = require('../auth/requireRole');
const withOrg = require('../auth/withOrg');
const { safeBody, escapeRegex } = require('../auth/sanitize');
const { HttpError } = require('../middleware/errorHandler');

// importing data model schemas
const { clients, events } = require('../models/models');

// API Endpoint to Get all clients (of the user's org)
router.get('/', requireAuth, async (req, res, next) => {
  try {
    res.json(await clients.find(withOrg({}, req, 'orgs')));
  } catch (err) {
    next(err);
  }
});

// API endpoint to GET single client by ID
// S1 template: requireAuth + withOrg (org from the JWT only) + errors to next()
router.get('/id/:id', requireAuth, async (req, res, next) => {
  try {
    const client = await clients.findOne(
      withOrg({ _id: req.params.id }, req, 'orgs')
    );
    // another org's client gets the same 404 as one that doesn't exist
    if (!client) throw new HttpError(404, 'Client not found');
    res.json(client);
  } catch (err) {
    next(err); // bad id -> 404, anything else -> 500 (B2 handler)
  }
});

// API endpoint to GET entries based on search query
// Ex: '...?firstName=Bob&lastName=&searchBy=name'
router.get('/search', requireAuth, async (req, res, next) => {
  try {
    const { firstName, lastName, phoneNumber } = req.query;
    const conditions = [];
    switch (req.query.searchBy) {
      case 'name':
        if (escapeRegex(firstName)) {
          conditions.push({ firstName: { $regex: escapeRegex(firstName), $options: 'i' } });
        }
        if (escapeRegex(lastName)) {
          conditions.push({ lastName: { $regex: escapeRegex(lastName), $options: 'i' } });
        }
        break;
      case 'number':
        if (escapeRegex(phoneNumber)) {
          conditions.push({ 'phoneNumber.primary': { $regex: escapeRegex(phoneNumber), $options: 'i' } });
        }
        break;
      default:
        throw new HttpError(400, 'invalid searchBy');
    }
    // no search terms -> all of the org's clients (an empty $and is a Mongo error)
    const filter = conditions.length ? { $and: conditions } : {};
    res.json(await clients.find(withOrg(filter, req, 'orgs')));
  } catch (err) {
    next(err);
  }
});

// POST create new client (editors only; org comes from the JWT)
router.post('/', requireAuth, requireRole('editor'), async (req, res, next) => {
  try {
    await clients.create(withOrg(safeBody(req.body), req, 'orgs'));
    res.status(200).send('New client created successfully');
  } catch (err) {
    next(err);
  }
});

// API endpoint to PUT update client (editors only, own org only)
router.put('/update/:id', requireAuth, requireRole('editor'), async (req, res, next) => {
  try {
    const updated = await clients.findOneAndUpdate(
      withOrg({ _id: req.params.id }, req, 'orgs'),
      safeBody(req.body), // can't change _id, orgs, or use $operators
      { runValidators: true } // blanking a required field -> 400
    );
    if (!updated) throw new HttpError(404, 'Client not found.');
    res.status(201).send('Client updated successfully');
  } catch (err) {
    next(err);
  }
});

// API endpoint to hard delete client by ID, can be only be done if client is not signed up for events
router.delete('/:id', requireAuth, requireRole('editor'), async (req, res, next) => {
  try {
    const client = await clients.findOne(withOrg({ _id: req.params.id }, req, 'orgs'));
    if (!client) throw new HttpError(404, 'Client not found');
    const signedUp = await events.countDocuments(withOrg({ attendees: client._id }, req));
    if (signedUp > 0) {
      throw new HttpError(409, "Client is signed up for events and can't be deleted.");
    }
    await clients.findOneAndDelete(withOrg({ _id: client._id }, req, 'orgs'));
    res.status(200).send('Client deleted successfully');
  } catch (err) {
    next(err);
  }
});

// GET clients by zip code for dashboard (own org only; viewers allowed)
router.get('/byzip', requireAuth, async (req, res, next) => {
  try {
    const data = await clients.aggregate([
      // withOrg returns a real ObjectId, which aggregate() needs
      { $match: withOrg({ 'address.zip': { $exists: true, $ne: '' } }, req, 'orgs') },
      { $group: { _id: '$address.zip', count: { $sum: 1 } } }
    ]);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
