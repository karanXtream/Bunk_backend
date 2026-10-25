const express = require('express');
const router = express.Router();
const { testDatabaseConnection } = require('../controllers/dbconnection');

// Define the endpoint mapping here
router.get('/', testDatabaseConnection);

module.exports = router;
