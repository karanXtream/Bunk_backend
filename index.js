require('dotenv').config();
const express = require('express');
const cors = require('cors');
const dbTestRoutes = require('./routes/dbTest');
const allRoutes = require('./routes/allApiRoutes');
const { metricsHandler, metricsMiddleware } = require('./metrics');
const logger = require('./logger');
const app = express();

app.use(cors());
app.use(express.json());
app.use(metricsMiddleware);

app.get('/metrics', metricsHandler);

app.use('/db-test', dbTestRoutes); 
app.use("/bunk" , allRoutes)


const port = process.env.PORT || 3001;

app.listen(port, () => { 
    logger.info("server is running", { port });
});