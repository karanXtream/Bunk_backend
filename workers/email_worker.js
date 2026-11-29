require("dotenv").config();

const fs = require("fs");
const path = require("path");
const { Worker } = require("bullmq");
const Handlebars = require("handlebars");
const logger = require("../logger");
const transporter = require("../email_service/transporter");
const connection = require("../config/redis");

const templatesDirectory = path.join(__dirname, "..", "templates", "emails");
const templates = {
    signup: {
        file: "signup.html",
        subject: "Welcome to Bunk",
    },
    "friend-request": {
        file: "friend-request.html",
        subject: "You have a new friend request",
    },
    "friend-accepted": {
        file: "friend-accepted.html",
        subject: "Your friend request was accepted",
    },
    "password-reset": {
        file: "password-reset.html",
        subject: "Reset your password",
    },
};

if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    throw new Error("SMTP_USER and SMTP_PASS must be configured to run the email worker.");
}

async function processEmailJob(job) {
    const { to, template, context = {} } = job.data || {};

    if (typeof to !== "string" || !to.trim()) {
        throw new Error("Email job requires a recipient in the `to` field.");
    }

    const templateDefinition = templates[template];
    if (!templateDefinition) {
        throw new Error(`Unknown email template: ${template}`);
    }

    if (!context || typeof context !== "object" || Array.isArray(context)) {
        throw new Error("Email job `context` must be an object.");
    }

    const templatePath = path.join(templatesDirectory, templateDefinition.file);
    const templateSource = fs.readFileSync(templatePath, "utf8");
    const html = Handlebars.compile(templateSource)(context);

    const info = await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: to.trim(),
        subject: templateDefinition.subject,
        html,
    });

    logger.info("Email sent", {
        jobId: job.id,
        template,
        messageId: info.messageId,
    });

    return { messageId: info.messageId };
}

const worker = new Worker("email_queue", processEmailJob, { connection });

worker.on("completed", (job) => {
    logger.info("Email job completed", { jobId: job.id });
});

worker.on("failed", (job, error) => {
    logger.error("Email job failed", {
        jobId: job?.id,
        error: error.message,
        stack: error.stack,
    });
});

worker.on("error", (error) => {
    logger.error("Email worker error", {
        error: error.message,
        stack: error.stack,
    });
});

logger.info("Email worker started");
