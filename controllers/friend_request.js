const pool = require("../config/dbconfig");
const logger = require("../logger");
const { emailSendingQueue } = require("../queues/emailQueue");

async function acceptFriendRequest(req, res) {
    const receiverId = Number(req.user?.id);
    const requestedId = Number(req.params.requested_id ?? req.body.requested_id);

    if (!Number.isInteger(receiverId) || receiverId <= 0) {
        return res.status(401).json({
            message: "Authenticated receiver account is invalid.",
        });
    }

    if (!Number.isInteger(requestedId) || requestedId <= 0) {
        return res.status(400).json({
            message: "A valid requested_id is required.",
        });
    }

    if (requestedId === receiverId) {
        return res.status(400).json({
            message: "You cannot accept a friend request from yourself.",
        });
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const pending = await client.query(
            `SELECT
                pr.id,
                sender.full_name AS requester_name,
                sender.email AS requester_email,
                receiver.full_name AS receiver_name
             FROM pending_request pr
             INNER JOIN register sender ON sender.id = pr.requested_id
             INNER JOIN register receiver ON receiver.id = pr.receiver_id
             WHERE pr.requested_id = $1 AND pr.receiver_id = $2
             LIMIT 1
             FOR UPDATE OF pr`,
            [requestedId, receiverId]
        );

        if (pending.rows.length === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({
                message: "Pending friend request not found.",
            });
        }

        const friend1 = Math.min(requestedId, receiverId);
        const friend2 = Math.max(requestedId, receiverId);

        const friendship = await client.query(
            `INSERT INTO friends (friend1, friend2)
             VALUES ($1, $2)
             ON CONFLICT (friend1, friend2) DO NOTHING
             RETURNING id, friend1, friend2, created_at`,
            [friend1, friend2]
        );

        await client.query(
            `DELETE FROM pending_request
             WHERE requested_id = $1 AND receiver_id = $2`,
            [requestedId, receiverId]
        );

        await client.query("COMMIT");

        try {
            const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:5173")
                .replace(/\/+$/, "");

            await emailSendingQueue.add(
                "friend-accepted",
                {
                    to: pending.rows[0].requester_email,
                    template: "friend-accepted",
                    context: {
                        recipientName: pending.rows[0].requester_name,
                        friendName: pending.rows[0].receiver_name,
                        feedUrl: `${frontendUrl}/feed`,
                    },
                },
                { jobId: `friend-accepted-email_${pending.rows[0].id}` }
            );
            logger.info("Friend-accepted email queued", {
                requestId: pending.rows[0].id,
                requestedId,
                receiverId,
            });
        } catch (queueError) {
            logger.error("Enqueuing friend-accepted email failed", {
                error: queueError.message,
                stack: queueError.stack,
                requestedId,
                receiverId,
            });
        }

        return res.status(200).json({
            message: "Friend request accepted.",
            friendship: friendship.rows[0] || {
                friend1,
                friend2,
            },
        });
    } catch (error) {
        await client.query("ROLLBACK");

        if (error.code === "23503") {
            return res.status(404).json({
                message: "Sender or receiver account not found.",
            });
        }

        logger.error("Accepting friend request failed", {
            error: error.message,
            stack: error.stack,
            requestedId,
            receiverId,
        });
        return res.status(500).json({
            message: "Unable to accept friend request.",
        });
    } finally {
        client.release();
    }
}

async function getFriendRequestNotifications(req, res) {
    const receiverId = Number(req.user?.id);

    if (!Number.isInteger(receiverId) || receiverId <= 0) {
        return res.status(401).json({
            message: "Authenticated receiver account is invalid.",
        });
    }

    try {
        const result = await pool.query(
            `SELECT
                pr.id AS request_id,
                pr.requested_id,
                pr.receiver_id,
                r.full_name,
                r.college_document AS profile_pic,
                r.college_name
             FROM pending_request pr
             INNER JOIN register r ON r.id = pr.requested_id
             WHERE pr.receiver_id = $1
             ORDER BY pr.id DESC`,
            [receiverId]
        );

        return res.status(200).json({
            count: result.rows.length,
            notifications: result.rows,
        });
    } catch (error) {
        logger.error("Fetching friend request notifications failed", {
            error: error.message,
            stack: error.stack,
            receiverId,
        });
        return res.status(500).json({
            message: "Unable to fetch friend request notifications.",
        });
    }
}

async function getFriendshipStatus(req, res) {
    const currentUserId = Number(req.user?.id);
    const otherUserId = Number(req.params.other_id);

    if (!Number.isInteger(currentUserId) || currentUserId <= 0) {
        return res.status(401).json({
            message: "Authenticated user account is invalid.",
        });
    }

    if (!Number.isInteger(otherUserId) || otherUserId <= 0) {
        return res.status(400).json({
            message: "A valid other_id is required.",
        });
    }

    try {
        const friend1 = Math.min(currentUserId, otherUserId);
        const friend2 = Math.max(currentUserId, otherUserId);

        const result = await pool.query(
            `SELECT id, friend1, friend2, created_at
             FROM friends
             WHERE friend1 = $1 AND friend2 = $2
             LIMIT 1`,
            [friend1, friend2]
        );

        return res.status(200).json({
            friends: result.rows.length > 0,
            friendship: result.rows[0] || null,
        });
    } catch (error) {
        logger.error("Checking friendship status failed", {
            error: error.message,
            stack: error.stack,
            currentUserId,
            otherUserId,
        });
        return res.status(500).json({
            message: "Unable to check friendship status.",
        });
    }
}

async function removeFriendship(req, res) {
    const currentUserId = Number(req.user?.id);
    const otherUserId = Number(req.params.other_id);

    if (!Number.isInteger(currentUserId) || currentUserId <= 0) {
        return res.status(401).json({
            message: "Authenticated user account is invalid.",
        });
    }

    if (!Number.isInteger(otherUserId) || otherUserId <= 0) {
        return res.status(400).json({
            message: "A valid other_id is required.",
        });
    }

    if (currentUserId === otherUserId) {
        return res.status(400).json({
            message: "You cannot remove yourself from your friend list.",
        });
    }

    try {
        const friend1 = Math.min(currentUserId, otherUserId);
        const friend2 = Math.max(currentUserId, otherUserId);
        const result = await pool.query(
            `DELETE FROM friends
             WHERE friend1 = $1 AND friend2 = $2
             RETURNING id, friend1, friend2`,
            [friend1, friend2]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Friendship not found.",
            });
        }

        return res.status(200).json({
            message: "Friend removed.",
            friendship: result.rows[0],
        });
    } catch (error) {
        logger.error("Removing friend failed", {
            error: error.message,
            stack: error.stack,
            currentUserId,
            otherUserId,
        });
        return res.status(500).json({
            message: "Unable to remove friend.",
        });
    }
}

module.exports = acceptFriendRequest;
module.exports.notifications = getFriendRequestNotifications;
module.exports.status = getFriendshipStatus;
module.exports.remove = removeFriendship;
