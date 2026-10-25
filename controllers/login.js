const pool = require("../config/dbconfig")
const bcrypt = require('bcrypt');
var jwt = require('jsonwebtoken');
const logger = require('../logger');
require("dotenv").config();

async function login(req, res) {
    const { email, password } = req.body;
    logger.info("Login attempt", { email });

  
    try {
        const return_message = await pool.query(`select id , email , password  from register where email = $1`, [email]);
        if (return_message.rows.length === 0) {
            logger.warn("Login rejected: user not found", { email });
            return res.status(401).json({
                'message': "invalid email and password",
            });
        }

        const user = return_message.rows[0];
        const ispassword_match = await bcrypt.compare(password, return_message.rows[0].password)

        const token = jwt.sign(
            {
                id: user.id,
                email: user.email,
            },
            process.env.JWT_SECRET,
            {
                expiresIn: process.env.JWT_EXPIRES_IN || "365h",
            }
        );

        if (!ispassword_match) {
            logger.warn("Login rejected: invalid password", { email });
            return res.status(404).json({
                "message": "invalid email or password"
            })

        }

        logger.info("Login successful", { userId: user.id, email: user.email });

        res.status(200).json({
            'message': "login successfull",
            user: {
                'id ': user.id,
                'email': user.email,
                'token': token
            }
        })

    } catch (err) {
        logger.error("Login failed", { error: err.message, stack: err.stack });
        res.status(500).json({
            'message': 'login failed'
        })
    }
}

module.exports = login;