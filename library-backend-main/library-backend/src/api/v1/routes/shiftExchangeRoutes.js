//shiftExchangeRoutes
const express = require('express');
const router = express.Router();
const shiftExchangeController = require('../controllers/shiftExchangeController');
const authenticate = require('../middlewares/authenticate');

// Student Assistant routes
router.post(
  '/',
  authenticate('assistant'),
  express.json(),
  shiftExchangeController.requestExchange
);

router.get(
  '/my-exchanges',
  authenticate('assistant'),
  shiftExchangeController.getMyExchanges
);

router.get(
  '/pending',
  authenticate('assistant'),
  shiftExchangeController.getPendingRequests
);

router.put(
  '/:id/respond',
  authenticate('assistant'),
  express.json(),
  shiftExchangeController.respondToExchange
);

// Admin routes
router.get(
  '/all',
  authenticate('admin'),
  shiftExchangeController.listAllExchanges
);

module.exports = router;
