// This file contains API endpoints for interacting with the "services" collection of the MongoDB database
const express = require('express');
const router = express.Router();

// import services schema
const { services, events } = require('../models/models');

// S1: requireAuth checks the JWT; requireRole('editor') guards every write;
// withOrg adds the user's org (from the JWT only) to every query;
// safeBody/escapeRegex clean user input; HttpError sends 404/409 through
// the B2 error handler
const requireAuth = require('../auth/requireAuth');
const requireRole = require('../auth/requireRole');
const withOrg = require('../auth/withOrg');
const { safeBody, escapeRegex } = require('../auth/sanitize');
const { HttpError } = require('../middleware/errorHandler');

// API endpoint to all services for org
router.get('/', requireAuth, async (req, res, next) => {
  try {
    res.json(await services.find(withOrg({}, req)).sort({ updatedAt: -1 }));
  } catch (err) {
    next(err);
  }
});

// API endpoint to GET single service by ID
router.get('/id/:id', requireAuth, async (req, res, next) => {
  try {
    const service = await services.findOne(withOrg({ _id: req.params.id }, req));
    if (!service) throw new HttpError(404, 'Service not found');
    res.json(service);
  } catch (err) {
    next(err);
  }
});

// API endpoint to GET entries based on search query
router.get('/search', requireAuth, async (req, res, next) => {
  try {
    const filter = {};
    switch (req.query.searchBy) {
      case 'name':
        filter.name = { $regex: escapeRegex(req.query.name), $options: 'i' };
        break;
      case 'description':
        filter.description = { $regex: escapeRegex(req.query.description), $options: 'i' };
        break;
      default:
        throw new HttpError(400, 'invalid searchBy');
    }
    res.json(await services.find(withOrg(filter, req)));
  } catch (err) {
    next(err);
  }
});

// API endpoint to POST new service (editors only; org comes from the JWT)
router.post('/', requireAuth, requireRole('editor'), async (req, res, next) => {
  try {
    await services.create(withOrg(safeBody(req.body), req));
    res.status(200).send('New service created successfully');
  } catch (err) {
    next(err);
  }
});

// API endpoint to PUT -> update service (editors only, own org only)
router.put('/update/:id', requireAuth, requireRole('editor'), async (req, res, next) => {
  try {
    const updated = await services.findOneAndUpdate(
      withOrg({ _id: req.params.id }, req),
      safeBody(req.body),
      { runValidators: true } // blanking a required field -> 400
    );
    if (!updated) throw new HttpError(404, 'Service not found.');
    res.status(201).send('Service updated successfully');
  } catch (err) {
    next(err);
  }
});

// API endpoint to hard DELETE service by ID (editors only, own org only)
router.delete('/:id', requireAuth, requireRole('editor'), async (req, res, next) => {
  try {
    const service = await services.findOne(withOrg({ _id: req.params.id }, req));
    if (!service) throw new HttpError(404, 'Service not found');
    // only delete service if no events are using that service
    const usedBy = await events.countDocuments(withOrg({ services: service._id }, req));
    if (usedBy > 0) {
      throw new HttpError(409, 'Service can not be deleted since it is being used by events.');
    }
    await services.findOneAndDelete(withOrg({ _id: service._id }, req));
    res.status(200).send('Service deleted successfully');
  } catch (err) {
    next(err);
  }
});

module.exports = router;
