const pool = require('../config/dbconfig');
const logger = require('../logger');

// Move the async logic out of index.js into a controller function
const testDatabaseConnection = async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW() AS current_time');
    res.json({ 
      connected: true, 
      currentTime: result.rows[0].current_time 
    });
  } catch (error) {
    logger.error('PostgreSQL connection failed', { error: error.message, stack: error.stack });
    res.status(500).json({ 
      connected: false, 
      error: error.message 
    });
  }
};

module.exports = { testDatabaseConnection };
