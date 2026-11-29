require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const dbTestRoutes = require('./routes/dbTest');
const allRoutes = require('./routes/allApiRoutes');
const { metricsHandler, metricsMiddleware } = require('./metrics');
const logger = require('./logger');
const { initializeSocket } = require('./sockets/socket');
const app = express();
const httpServer = http.createServer(app);
initializeSocket(httpServer);

app.use(cors());
app.use(express.json());
app.use(metricsMiddleware);
app.use((req, res, next) => {
    if (req.path === "/bunk/make_post") {
        logger.info("Make post request received", { method: req.method, path: req.originalUrl });
        res.on("finish", () => {
            const logMethod = res.statusCode >= 400 ? "error" : "info";
            logger[logMethod]("Make post request completed", {
                method: req.method,
                path: req.originalUrl,
                statusCode: res.statusCode,
            });
        });
    }
    next();
});

app.get('/metrics', metricsHandler);

app.use('/db-test', dbTestRoutes); 
app.use("/bunk" , allRoutes)


const port = process.env.PORT || 3001;

httpServer.listen(port, () => {
    logger.info("server is running", { port });
});