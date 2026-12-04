// This file contains API endpoints for interacting with the "events" collection in the MongoDB database
const express = require("express");
const router = express.Router();

// S1: requireAuth checks the JWT; requireRole('editor') guards every write;
// withOrg adds the user's org to every query; safeBody/escapeRegex clean user
// input; HttpError sends 404/409 through the B2 error handler
const requireAuth = require("../auth/requireAuth");
const requireRole = require("../auth/requireRole");
const withOrg = require("../auth/withOrg");
const { safeBody, escapeRegex } = require("../auth/sanitize");
const { HttpError } = require("../middleware/errorHandler");

// importing data model schemas
const { events, clients } = require("../models/models");

// API endpoint to get all events for org
router.get("/", requireAuth, async (req, res, next) => {
  try {
    // sort by date descending (awaiting the query makes the sort actually apply)
    res.json(await events.find(withOrg({}, req)).sort({ date: -1 }));
  } catch (err) {
    next(err);
  }
});

// API endpoint to GET single event by ID
router.get("/id/:id", requireAuth, async (req, res, next) => {
  try {
    const event = await events.findOne(withOrg({ _id: req.params.id }, req));
    if (!event) throw new HttpError(404, "Event not found");
    res.json(event);
  } catch (err) {
    next(err);
  }
});

// API endpoint to GET events based on search query
// Ex: '...?name=Food&searchBy=name'
router.get("/search/", requireAuth, async (req, res, next) => {
  try {
    const filter = {};
    switch (req.query.searchBy) {
      case "name":
        filter.name = { $regex: escapeRegex(req.query.name), $options: "i" };
        break;
      case "date":
        // only plain text, never an object like { "$gt": "" }
        if (typeof req.query.eventDate !== "string") {
          throw new HttpError(400, "Invalid value for date");
        }
        filter.date = req.query.eventDate;
        break;
      default:
        throw new HttpError(400, "invalid searchBy");
    }
    res.json(await events.find(withOrg(filter, req)));
  } catch (err) {
    next(err);
  }
});

// API endpoint to GET events for which a client is signed up
router.get("/client/:id", requireAuth, async (req, res, next) => {
  try {
    res.json(await events.find(withOrg({ attendees: req.params.id }, req)));
  } catch (err) {
    next(err);
  }
});

// API endpoint to GET events for which a client is not signed up
router.get("/client/:id/not-registered", requireAuth, async (req, res, next) => {
  try {
    const eventsNotRegistered = await events.find(
      withOrg({ attendees: { $nin: [req.params.id] } }, req)
    );
    res.json(eventsNotRegistered);
  } catch (err) {
    next(err);
  }
});

// API endpoint to GET attendee details for an event (event and clients both
// restricted to the user's org)
router.get("/attendees/:id", requireAuth, async (req, res, next) => {
  try {
    const event = await events.findOne(withOrg({ _id: req.params.id }, req));
    if (!event) throw new HttpError(404, "Event not found");
    const attendees = await clients.find(
      withOrg({ _id: { $in: event.attendees } }, req, "orgs")
    );
    res.json(attendees);
  } catch (err) {
    next(err);
  }
});

// API endpoint to GET all events for a given service
router.get("/service/:id", requireAuth, async (req, res, next) => {
  try {
    const eventsWithService = await events
      .find(withOrg({ services: { $in: [req.params.id] } }, req))
      .select({ _id: 1, name: 1, date: 1, address: { line1: 1 } })
      .lean();
    res.json(eventsWithService);
  } catch (error) {
    next(error);
  }
});

// API endpoint to POST new event (editors only). attendees can't be set here:
// registration only happens through B1's /register endpoint.
router.post("/", requireAuth, requireRole("editor"), async (req, res, next) => {
  try {
    await events.create(withOrg(safeBody(req.body, ["attendees"]), req));
    res.status(200).send("New event created successfully");
  } catch (err) {
    next(err);
  }
});

// API endpoint to PUT -> update event (editors only, own org only).
// attendees are ignored here so B1's register/deregister rules can't be bypassed.
router.put("/update/:id", requireAuth, requireRole("editor"), async (req, res, next) => {
  try {
    const updated = await events.findOneAndUpdate(
      withOrg({ _id: req.params.id }, req),
      safeBody(req.body, ["attendees"]),
      { runValidators: true } // blanking a required field -> 400
    );
    if (!updated) throw new HttpError(404, "Event not found");
    res.status(200).send("Event updated successfully");
  } catch (err) {
    next(err);
  }
});

// B1: Event registration rules
// Registrations are stored in each event's `attendees` array (client ids).
// Both endpoints:
//   - require a logged-in editor (requireAuth + requireRole('editor'))
//   - return 404 if the event or client doesn't exist or belongs to another org
//   - never create duplicates or crash on repeat calls

// A valid MongoDB id is 24 hex characters. Anything else can't match a record,
// so it's treated as "not found" instead of causing a 500 error.
const isValidId = (id) => typeof id === "string" && /^[a-f0-9]{24}$/i.test(id);

// Looks up the event and client, both restricted to the logged-in user's org
// (S1: org from the JWT via withOrg instead of ORG_ID).
// Returns null if either is missing, invalid, or in a different org.
async function findEventAndClient(req, eventId, clientId) {
  if (!isValidId(eventId) || !isValidId(clientId)) return null;
  const [event, client] = await Promise.all([
    events.findOne(withOrg({ _id: eventId }, req)),
    clients.findOne(withOrg({ _id: clientId }, req, "orgs"))
  ]);
  if (!event || !client) return null;
  return { event, client };
}

// API endpoint to PUT -> register a client for an event
// Ex: PUT /events/register?event=<eventId>&client=<clientId>
router.put(
  "/register",
  requireAuth,
  requireRole("editor"),
  async (req, res, next) => {
    try {
      const { event: eventId, client: clientId } = req.query;
      if (!(await findEventAndClient(req, eventId, clientId))) {
        return res.status(404).json({ error: "Client or event not found" });
      }
      // Single atomic update: only adds the client if they aren't already in
      // attendees, so two requests at once still can't create a duplicate.
      const result = await events.updateOne(
        withOrg({ _id: eventId, attendees: { $ne: clientId } }, req),
        { $addToSet: { attendees: clientId } }
      );
      if (result.modifiedCount === 0) {
        return res.status(200).json({ message: "Already registered" });
      }
      res.status(200).json({ message: "Client registered for event" });
    } catch (err) {
      next(err);
    }
  }
);

// API endpoint to PUT -> deregister a client from an event
// Ex: PUT /events/deregister?event=<eventId>&client=<clientId>
router.put(
  "/deregister",
  requireAuth,
  requireRole("editor"),
  async (req, res, next) => {
    try {
      const { event: eventId, client: clientId } = req.query;
      if (!(await findEventAndClient(req, eventId, clientId))) {
        return res.status(404).json({ error: "Client or event not found" });
      }
      const result = await events.updateOne(
        withOrg({ _id: eventId }, req),
        { $pull: { attendees: clientId } }
      );
      if (result.modifiedCount === 0) {
        return res.status(200).json({ message: "Not registered" });
      }
      res.status(200).json({ message: "Client deregistered from event" });
    } catch (err) {
      next(err);
    }
  }
);

// API endpoint to hard DELETE event by ID (editors only, own org only)
router.delete("/:id", requireAuth, requireRole("editor"), async (req, res, next) => {
  try {
    const event = await events.findOne(withOrg({ _id: req.params.id }, req));
    if (!event) throw new HttpError(404, "Event not found");
    // only delete event if no clients are signed up
    if (event.attendees.length > 0) {
      throw new HttpError(409, "Event has attendees and can't be deleted.");
    }
    await events.findOneAndDelete(withOrg({ _id: event._id }, req));
    res.status(200).send("Event deleted successfully");
  } catch (err) {
    next(err);
  }
});

// GET event attendance for the past two months for dashboard (own org only; viewers allowed)
router.get("/attendance", requireAuth, async (req, res, next) => {
  try {
    const twoMonthsAgo = new Date();
    twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);
    res.json(
      await events.find(withOrg({ date: { $gte: twoMonthsAgo } }, req)).sort({ date: 1 })
    );
  } catch (err) {
    next(err);
  }
});

module.exports = router;
