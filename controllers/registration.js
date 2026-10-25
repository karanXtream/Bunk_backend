const pool = require('../config/dbconfig');
const bcrypt = require('bcrypt');
const logger = require('../logger');
const saltRounds = 10;


async function password_hash(pass) {
    return await bcrypt.hash(pass, saltRounds);
}

const register = async (req, res) => {
    const { full_name, email, phone_number, college_name, state, district, college_document, course, gitHub_id, bio, password } = req.body;
    const hashed_pass = await password_hash(password);
    try {

        const result = await pool.query(`INSERT INTO register (full_name, email, phone_number, college_name, state, district, college_document, course, gitHub_id, bio, password ) 
            VALUES ($1 , $2 , $3 , $4 , $5 , $6 , $7 , $8 , $9 , $10 , $11) 
            RETURNING id , full_name , email , created_at`,
            [full_name, email, phone_number, college_name, state, district, college_document, course, gitHub_id, bio, hashed_pass]);
        res.status(201).json({
            'message': "Registration successful",
            'user': result.rows[0],
        });

    } catch (err) {

        logger.error("Registration failed", { error: err.message, stack: err.stack });

        res.status(500).json({
            'message': "registration false",
            'error': err.message,
        })
    }

};

module.exports = register;