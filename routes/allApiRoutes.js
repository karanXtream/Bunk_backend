const express = require("express")
const router = express.Router();
const register = require("../controllers/registration")
const login = require("../controllers/login")
const post = require("../controllers/create_post")
const getpost = require("../controllers/allposts")
const searchInstitutions = require("../controllers/institution_search")
const { getProfile, updateProfile } = require("../controllers/profile")
const auth_middlewere = require("../middlewere/auth_middlewere")
const liketraker = require("../controllers/count_like")
const pendingRequest = require("../controllers/pendingrequest")
const acceptFriendRequest = require("../controllers/friend_request")

router.post("/register",register);
router.post("/user-login",login);
router.post("/make_post" , auth_middlewere , post);
router.get("/get_all_posts" ,  getpost);
router.get("/institutions/search", searchInstitutions);
router.get("/me", auth_middlewere, getProfile);
router.patch("/me", auth_middlewere, updateProfile);
router.post("/like", auth_middlewere, liketraker);
router.get("/like/:post_id", auth_middlewere, liketraker.like_status);
router.post("/pending-request", auth_middlewere, pendingRequest);
router.post("/pending_request", auth_middlewere, pendingRequest);
router.delete("/pending-request/:receiver_id", auth_middlewere, pendingRequest.withdraw);
router.get("/pending-request/:receiver_id", auth_middlewere, pendingRequest.status);
router.post("/friend-request/accept/:requested_id", auth_middlewere, acceptFriendRequest);
router.get("/friend-request/notifications", auth_middlewere, acceptFriendRequest.notifications);
router.get("/friends/status/:other_id", auth_middlewere, acceptFriendRequest.status);
router.delete("/friends/:other_id", auth_middlewere, acceptFriendRequest.remove);

module.exports = router;