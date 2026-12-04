// B2: health check, public (no login), used to confirm the app is running.
//   200 { "status": "ok",    "db": "connected" }
//   503 { "status": "error", "db": "disconnected" }   (decision D-5)
// It returns no client/event/service data, so it needs no auth or org filter.
const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

const PING_TIMEOUT_MS = 2000;

// Ask MongoDB directly, but give up after 2 seconds: when the database is down
// the driver would otherwise wait up to 30 s before failing.
function pingWithTimeout(ms) {
  let timer;
  const ping = mongoose.connection.db.admin().ping();
  ping.catch(() => {}); // if we time out first, the late failure is ignored
  const timeout = new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new Error('ping timed out')), ms);
  });
  return Promise.race([ping, timeout]).finally(() => clearTimeout(timer));
}

router.get('/', async (req, res) => {
  res.set('Cache-Control', 'no-store'); // never serve a cached "ok"

  // readyState: 0 disconnected, 1 connected, 2 connecting, 3 disconnecting
  let connected = mongoose.connection.readyState === 1;
  if (connected) {
    try {
      await pingWithTimeout(PING_TIMEOUT_MS);
    } catch (err) {
      connected = false; // anything unexpected counts as "disconnected", never a 500
    }
  }

  if (connected) {
    return res.json({ status: 'ok', db: 'connected' });
  }
  res.status(503).json({ status: 'error', db: 'disconnected' });
});

module.exports = router;
