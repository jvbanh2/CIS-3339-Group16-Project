// This is the main file for the backend

// import functionalities
const express = require('express');
const mongoose = require('mongoose');
const morgan = require('morgan');

const cors = require('cors');
// allow using a .env file
require('dotenv').config(); //require the dotenv

// creates a new instance of express application
const app = express();

// S1: CORS locked to the one frontend origin in .env (e.g. http://localhost:5173).
// If CORS_ORIGIN is missing, no browser origin is allowed (fail closed).
const corsOrigin = (process.env.CORS_ORIGIN || '').trim().replace(/\/$/, '');
if (!corsOrigin) {
  console.warn(
    'WARNING: CORS_ORIGIN is not set in backend/.env. Browser requests from the ' +
      'frontend will be blocked. For local development set CORS_ORIGIN=http://localhost:5173'
  );
}
app.use(cors({ origin: corsOrigin || false }));

// suppress mongoose warning to prepare for new version
mongoose.set('strictQuery', false);

// sets up mongoose for the mongoDB connection
mongoose
  .connect(process.env.MONGO_URL)
  .then(() => {
    console.log('Database connection Success!');
  })
  .catch((err) => {
    console.error('Mongo Connection Error', err);
  });

// declare port number for the api
const PORT = process.env.PORT || 3000;

// setup and access request body
app.use(express.json());
app.use(morgan('dev'));

// setup middle ware for routes
app.use('/clients', require('./routes/clients'));
app.use('/events', require('./routes/events'));
app.use('/org', require('./routes/org'));
app.use('/services', require('./routes/services'));
app.use('/users', require('./routes/users'));

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});

// B2: public health check (no login); must stay above the 404 handler below
app.use('/health', require('./routes/health'));

// B2: after all routes -- unknown URLs get a JSON 404, then one error handler
// turns every error into { "error": "..." } (no stack traces or Mongo details)
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
app.use(notFoundHandler);
app.use(errorHandler);
