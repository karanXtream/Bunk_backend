const express = require("express")
const router = express.Router();
const register = require("../controllers/registration")
const login = require("../controllers/login")
const post = require("../controllers/create_post")
const auth_middlewere = require("../middlewere/auth_middlewere")

router.post("/register",register);
router.post("/user-login",login);
router.post("/make_post",auth_middlewere , post);

module.exports = router;