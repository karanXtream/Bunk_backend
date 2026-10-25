const jwt = require('jsonwebtoken');

function authentication(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            message: "Access token is required",
        });
    }

    const token = authHeader.split(" ")[1];

    try{
        const decode = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decode;
        next();
    } catch (err) {
        return res.status(403).json({
            message: "Invalid or expired token",
        });
    }
}

module.exports = authentication;