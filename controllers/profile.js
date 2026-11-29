const pool = require("../config/dbconfig");
const logger = require("../logger");

async function getProfile(req, res) {
    try {
        const result = await pool.query(
            `SELECT id, full_name, email, phone_number, college_name, state,
                    district, course, gitHub_id, bio, created_at
             FROM register
             WHERE id = $1`,
            [req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: "Profile not found." });
        }

        return res.status(200).json({ user: result.rows[0] });
    } catch (err) {
        logger.error("Fetching profile failed", { error: err.message, stack: err.stack });
        return res.status(500).json({ message: "Unable to fetch profile." });
    }
}

async function updateProfile(req, res) {
    const { full_name, phone_number, gitHub_id, bio } = req.body;

    try {
        const result = await pool.query(
            `UPDATE register
             SET full_name = $1, phone_number = $2, gitHub_id = $3, bio = $4
             WHERE id = $5
             RETURNING id, full_name, email, phone_number, college_name, state,
                       district, course, gitHub_id, bio, created_at`,
            [full_name, phone_number, gitHub_id, bio, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: "Profile not found." });
        }

        return res.status(200).json({
            message: "Profile updated successfully.",
            user: result.rows[0],
        });
    } catch (err) {
        logger.error("Updating profile failed", { error: err.message, stack: err.stack });
        return res.status(500).json({ message: "Unable to update profile." });
    }
}

module.exports = { getProfile, updateProfile };
