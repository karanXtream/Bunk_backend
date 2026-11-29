const { Queue } = require("bullmq");

const connection = require("../config/redis");

const emailSendingQueue = new Queue("email_queue", {
    connection,
    defaultJobOptions: {
        attempts: 3,
        backoff: {
            type: "exponential",
            delay: 2000,
        },
        removeOnComplete: 100,
        removeOnFail: 500,
    },
});



module.exports = {
    emailSendingQueue,
    connection,
};