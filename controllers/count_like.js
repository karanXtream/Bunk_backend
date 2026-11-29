const pool = require("../config/dbconfig")
const logger = require("../logger");

async function like_tracker(req, res) {
    const { post_id } = req.body;
    const user_id = req.user?.id;

    if (!user_id || !post_id) {
        return res.status(400).json({
            message: "A valid post_id is required.",
        });
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const existingLike = await client.query(
            `SELECT *
             FROM post_like
             WHERE post_id = $1 AND user_id_who_liked = $2
             LIMIT 1`,
            [post_id, user_id]
        );

        if (existingLike.rows.length > 0) {

            const delete_like = await client.query(
                `DELETE FROM post_like
         WHERE post_id = $1
         AND user_id_who_liked = $2
         RETURNING *`,
                [post_id, user_id]
            );

            if (delete_like.rows.length > 0) {

                const postResult = await client.query(
                    `UPDATE posts
             SET likes_count = GREATEST(likes_count - 1, 0)
             WHERE id = $1
             RETURNING likes_count`,
                    [post_id]
                );

                if (postResult.rows.length === 0) {
                    throw new Error("Post not found while updating unlike count.");
                }

                await client.query("COMMIT");

                return res.status(200).json({
                    message: "Post unliked successfully",
                    alreadyLiked: false,
                    likeCount: postResult.rows[0].likes_count
                });
            }
        }


        const result = await client.query(`insert  into post_like 
            ( post_id , user_id_who_liked) 
             values ($1 , $2) returning *`,
            [post_id, user_id])

        if (result.rows.length == 0) {
            await client.query("ROLLBACK");
            return res.status(401).json({
                'message': "technical glitch"
            })
        }

        const postResult = await client.query(
            `UPDATE posts
              SET likes_count = likes_count + 1
              WHERE id = $1
              RETURNING likes_count`,
            [post_id]
        );

        if (postResult.rows.length === 0) {
            throw new Error("Post not found while updating like count.");
        }

        await client.query("COMMIT");
        const likeCount = postResult.rows[0]?.likes_count;
        console.log("Updated like count:", likeCount);

        return res.status(201).json({
            message: "Post liked successfully.",
            alreadyLiked: true,
            response: result.rows[0],
            likeCount,
        })
    } catch (err) {
        await client.query("ROLLBACK").catch((rollbackError) => {
            logger.error("Rolling back like transaction failed", {
                error: rollbackError.message,
                stack: rollbackError.stack,
            });
        });
        logger.error("Like transaction failed", {
            error: err.message,
            stack: err.stack,
        });
        return res.status(500).json({
            message: "Unable to like post.",
        })
    } finally {
        client.release();
    }

}

async function like_status(req, res) {
    const user_id = req.user?.id;
    const { post_id } = req.params;

    if (!user_id || !post_id) {
        return res.status(400).json({ message: "A valid post_id is required." });
    }

    try {
        const result = await pool.query(
            `SELECT EXISTS(
                SELECT 1
                FROM post_like
                WHERE post_id = $1 AND user_id_who_liked = $2
             ) AS "alreadyLiked",
             (SELECT likes_count FROM posts WHERE id = $1) AS "likeCount"`,
            [post_id, user_id]
        );

        return res.status(200).json(result.rows[0]);
    } catch (err) {
        return res.status(500).json({ message: err.message });
    }
}

module.exports = like_tracker
module.exports.like_status = like_status;