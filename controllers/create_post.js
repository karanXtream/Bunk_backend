const pool = require("../config/dbconfig");
const logger = require("../logger");

async function create_post(req, res) {
    const { content, visibility, category = "DISCUSSION" } = req.body;

    const author_id = req.user?.id;

    if (!author_id) {
        return res.status(401).json({
            success: false,
            message: "Unauthorized: Missing verified user",
        });
    }

    if (!content?.trim()) {
        return res.status(400).json({
            success: false,
            message: "Content is required."
        });
    }

    const postVisibility = visibility === 'ALL_COLLEGES' ? 'ALL_COLLEGES' : 'CAMPUS_ONLY';

    try {
        const result = await pool.query(
            `INSERT INTO posts
            (author_id, college_name, content, visibility, category,
             is_flagged, likes_count, comments_count)
            VALUES
            ($1, (SELECT college_name FROM register WHERE id = $1),
             $2, $3, $4, false, 0, 0)
            RETURNING *`,
            [
                author_id,
                content.trim(),
                postVisibility,
                category,
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Post created successfully",
            post: result.rows[0],
        });
    } catch (err) {
        logger.error("Create post failed", { error: err.message, stack: err.stack });

        return res.status(500).json({
            success: false,
            message: "Unable to create post",
            error: err.message,
        });
    }
}

module.exports = create_post;