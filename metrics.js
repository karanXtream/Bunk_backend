const client = require("prom-client");

const metricsRegistry = new client.Registry();

client.collectDefaultMetrics({
  register: metricsRegistry,
  prefix: "oursocialmedia_",
});

const httpRequestsTotal = new client.Counter({
  name: "oursocialmedia_http_requests_total",
  help: "Total number of HTTP requests",
  labelNames: ["method", "route", "status_code"],
  registers: [metricsRegistry],
});

const httpRequestsReceivedTotal = new client.Counter({
  name: "oursocialmedia_http_requests_received_total",
  help: "Total number of HTTP requests received",
  labelNames: ["method", "path"],
  registers: [metricsRegistry],
});

const httpRequestDurationSeconds = new client.Histogram({
  name: "oursocialmedia_http_request_duration_seconds",
  help: "HTTP request duration in seconds",
  labelNames: ["method", "route", "status_code"],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
  registers: [metricsRegistry],
});

const httpRequestsInFlight = new client.Gauge({
  name: "oursocialmedia_http_requests_in_flight",
  help: "Number of HTTP requests currently being processed",
  registers: [metricsRegistry],
});

function metricsMiddleware(req, res, next) {
  if (req.path === "/metrics") {
    return next();
  }

  const startTime = process.hrtime.bigint();
  httpRequestsReceivedTotal.inc({
    method: req.method,
    path: req.path || "unknown",
  });
  httpRequestsInFlight.inc();

  res.once("finish", () => {
    const durationSeconds = Number(process.hrtime.bigint() - startTime) / 1e9;
    const route = req.route?.path || req.path || "unknown";
    const labels = {
      method: req.method,
      route,
      status_code: String(res.statusCode),
    };

    httpRequestsTotal.inc(labels);
    httpRequestDurationSeconds.observe(labels, durationSeconds);
    httpRequestsInFlight.dec();
  });

  next();
}

async function metricsHandler(req, res) {
  res.set("Content-Type", metricsRegistry.contentType);
  res.end(await metricsRegistry.metrics());
}

module.exports = {
  metricsHandler,
  metricsMiddleware,
  metricsRegistry,
};
