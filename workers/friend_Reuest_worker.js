require("dotenv").config();
const { Worker } = require("bullmq");
const pool = require("../config/dbconfig");
const logger = require("../logger");
const Redis = require("ioredis");
const { connection } = require("../queues/friend_ReuestQueue");
const { FRIEND_REQUEST_CHANNEL } = require("../sockets/socket");
const publisher = new Redis(connection);
const worker = new Worker(
    "friend_request_queue",
    async (job) => {
        const { requestId, requestedId, receiverId } = job.data;
        console.log("print_data" , requestId)

        const result = await pool.query(
            `SELECT
                sender.full_name AS sender_name,
                sender.college_document AS sender_profile_pic,
                receiver.full_name AS receiver_name
             FROM register sender
             CROSS JOIN register receiver
             WHERE sender.id = $1 AND receiver.id = $2`,
            [requestedId, receiverId]
        );

        if (result.rows.length === 0) {
            throw new Error("Friend-request users not found");
        }

        const notification = {
            requestId,
            requestedId,
            receiverId,
            senderName: result.rows[0].sender_name,
            senderProfilePic: result.rows[0].sender_profile_pic,
        };

        logger.info("Friend-request notification processed", notification);
        return notification;
    },
    { connection }
);

worker.on("completed", async (job) => {
    logger.info("Friend-request job completed", {
        jobId: job.id,
        requestId: job.data.requestId,
    });

    await publisher.publish(
        FRIEND_REQUEST_CHANNEL,
        JSON.stringify(job.returnvalue)
    );
});

worker.on("failed", (job, error) => {
    logger.error("Friend-request job failed", {
        jobId: job?.id,
        error: error.message,
        stack: error.stack,
        data: job?.data,
    });
});

logger.info("Friend-request worker started");