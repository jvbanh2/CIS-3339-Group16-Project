// This file contains all API endpoints for interacting with the "users" collection in the MongoDB database
const express = require('express');
const router = express.Router();
// import bcrypt for comparing password to hashed password
const bcrypt = require('bcrypt');
// import JWT (JSON Web Token) to create a web token to the user after a successful login - allows user to make API calls
const jwt = require('jsonwebtoken');

// import users data model schema
const { users } = require('../models/models');

const org = process.env.ORG_ID;

// S1: every failed login gets this exact response, whether the username or the
// password was wrong, so the response never reveals which usernames exist.
const LOGIN_FAILED = 'Invalid username or password';

// S1: a hash of a throwaway string, made once at startup. When the username
// doesn't exist we still run bcrypt.compare against this, so a wrong username
// takes about as long as a wrong password (no timing hint either).
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 10);

// API endpoint to handle login
router.post('/login', async (req, res, next) => {
  const { username, password } = req.body;

  // a missing or non-text field fails like any other bad login (instead of a 500)
  if (typeof username !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: LOGIN_FAILED });
  }

  try {
    const user = await users.findOne({ username: username, org: org });

    // always run bcrypt, against the real hash or the dummy one
    const isMatch = await bcrypt.compare(
      password,
      user ? user.password : DUMMY_HASH
    );
    if (!user || !isMatch) {
      return res.status(400).json({ error: LOGIN_FAILED });
    }

    // S1: orgId comes from the user's own record and is what withOrg() reads
    // later as req.user.orgId. Stored as a string because JWTs are JSON.
    const payload = {
      name: user.username,
      role: user.role,
      orgId: user.org.toString()
    };

    // token expires in 30 days. This is not best security practice but still demonstrates how JWT work
    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '30d' });
    res.json({ token });
  } catch (err) {
    // B2: unexpected errors go to the central handler -> 500 { error }
    next(err);
  }
});

module.exports = router;
