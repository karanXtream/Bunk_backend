const pool = require("../config/dbconfig");
const logger = require("../logger");
const { friendRequestQueue } = require("../queues/friend_ReuestQueue");
const { emailSendingQueue } = require("../queues/emailQueue");

async function pendingRequest(req, res) {
    const receiverId = Number(req.body.receiver_id ?? req.body.receiverId);
    const requestedId = Number(req.user?.id);

    if (!Number.isInteger(requestedId) || requestedId <= 0) {
        return res.status(401).json({
            message: "Authenticated sender account is invalid.",
        });
    }

    if (!Number.isInteger(receiverId) || receiverId <= 0) {
        return res.status(400).json({
            message: "A valid receiver_id is required.",
        });
    }

    if (requestedId === receiverId) {
        return res.status(400).json({
            message: "You cannot send a friend request to yourself.",
        });
    }

    try {
        const result = await pool.query(
            `INSERT INTO pending_request (requested_id, receiver_id)
             VALUES ($1, $2)
             RETURNING id, requested_id, receiver_id`,
            [requestedId, receiverId]
        );

        try {
            await friendRequestQueue.add(
                "friend_request_queue",
                {
                    requestId: result.rows[0].id,
                    requestedId,
                    receiverId,
                },
                {
                     jobId: `friend-request_${result.rows[0].id}`,
                }
            );
        } catch (queueError) {
            logger.error("Enqueuing friend-request notification failed", {
                error: queueError.message,
                stack: queueError.stack,
                requestedId,
                receiverId,
            });
        }

        try {
            const users = await pool.query(
                `SELECT
                    sender.full_name AS sender_name,
                    receiver.full_name AS recipient_name,
                    receiver.email AS recipient_email
                 FROM register sender
                 CROSS JOIN register receiver
                 WHERE sender.id = $1 AND receiver.id = $2`,
                [requestedId, receiverId]
            );

            if (users.rows.length === 0) {
                throw new Error("Friend-request email users not found.");
            }

            const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:5173")
                .replace(/\/+$/, "");

            await emailSendingQueue.add(
                "friend-request",
                {
                    to: users.rows[0].recipient_email,
                    template: "friend-request",
                    context: {
                        recipientName: users.rows[0].recipient_name,
                        senderName: users.rows[0].sender_name,
                        actionUrl: `${frontendUrl}/feed`,
                    },
                },
                { jobId: `friend-request-email_${result.rows[0].id}` }
            );
            logger.info("Friend-request email queued", {
                requestId: result.rows[0].id,
                receiverId,
            });
        } catch (queueError) {
            logger.error("Enqueuing friend-request email failed", {
                error: queueError.message,
                stack: queueError.stack,
                requestId: result.rows[0].id,
                requestedId,
                receiverId,
            });
        }

        return res.status(201).json({
            message: "Friend request sent.",
            request: result.rows[0],
        });
    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({
                message: "Friend request is already pending.",
            });
        }

        if (error.code === "23503") {
            return res.status(404).json({
                message: "Receiver account not found.",
            });
        }

        if (error.code === "23514") {
            return res.status(400).json({
                message: "You cannot send a friend request to yourself.",
            });
        }

        logger.error("Creating pending friend request failed", {
            error: error.message,
            stack: error.stack,
            requestedId,
            receiverId,
        });
        return res.status(500).json({
            message: "Unable to send friend request.",
        });
    }
}

async function withdrawPendingRequest(req, res) {
    const requestedId = Number(req.user?.id);
    const receiverId = Number(req.params.receiver_id ?? req.body?.receiver_id);

    if (!Number.isInteger(requestedId) || requestedId <= 0) {
        return res.status(401).json({
            message: "Authenticated sender account is invalid.",
        });
    }

    if (!Number.isInteger(receiverId) || receiverId <= 0) {
        return res.status(400).json({
            message: "A valid receiver_id is required.",
        });
    }

    try {
        const result = await pool.query(
            `DELETE FROM pending_request
             WHERE requested_id = $1 AND receiver_id = $2
             RETURNING id, requested_id, receiver_id`,
            [requestedId, receiverId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Pending friend request not found.",
            });
        }

        return res.status(200).json({
            message: "Handshake request withdrawn.",
            request: result.rows[0],
        });
    } catch (error) {
        logger.error("Withdrawing pending friend request failed", {
            error: error.message,
            stack: error.stack,
            requestedId,
            receiverId,
        });
        return res.status(500).json({
            message: "Unable to withdraw Handshake request.",
        });
    }
}

async function getPendingRequestStatus(req, res) {
    const requestedId = Number(req.user?.id);
    const receiverId = Number(req.params.receiver_id);

    if (!Number.isInteger(requestedId) || requestedId <= 0) {
        return res.status(401).json({
            message: "Authenticated sender account is invalid.",
        });
    }

    if (!Number.isInteger(receiverId) || receiverId <= 0) {
        return res.status(400).json({
            message: "A valid receiver_id is required.",
        });
    }

    try {
        const result = await pool.query(
            `SELECT id, requested_id, receiver_id
             FROM pending_request
             WHERE requested_id = $1 AND receiver_id = $2
             LIMIT 1`,
            [requestedId, receiverId]
        );

        return res.status(200).json({
            pending: result.rows.length > 0,
            request: result.rows[0] || null,
        });
    } catch (error) {
        logger.error("Checking pending friend request failed", {
            error: error.message,
            stack: error.stack,
            requestedId,
            receiverId,
        });
        return res.status(500).json({
            message: "Unable to check Handshake status.",
        });
    }
}

module.exports = pendingRequest;
module.exports.withdraw = withdrawPendingRequest;
module.exports.status = getPendingRequestStatus;