const pool = require("../config/dbconfig");
const logger = require("../logger");

async function allposts(req, res) {
    try {
        const result = await pool.query("SELECT posts.* , full_name FROM posts LEFT JOIN register ON posts.author_id = register.id ORDER BY posts.created_at DESC");

        const posts = result.rows.map(({ category, ...post }) => post);

        if (posts.length === 0) {
            return res.status(200).json({
                message: "There are no posts.",
                posts: [],
            });
        }

        return res.status(200).json({
            message: "Posts fetched successfully.",
            posts,
        });
    } catch (err) {
        logger.error("Fetching posts failed", {
            error: err.message,
            stack: err.stack,
        });

        return res.status(500).json({
            message: "Unable to fetch posts.",
        });
    }
}

module.exports = allposts;