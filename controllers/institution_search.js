const logger = require("../logger");

async function searchInstitutions(req, res) {
    const state = String(req.query.state || "").trim();
    const query = String(req.query.q || "").trim();

    if (!state || query.length < 3) {
        return res.status(400).json({
            message: "State and a college search query of at least 3 characters are required.",
        });
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    try {
        const params = new URLSearchParams({ state, q: query });
        const response = await fetch(`https://indian-colleges-list.vercel.app/api/institutions/search?${params}`, {
            signal: controller.signal,
        });
        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            logger.error("Institution search failed", {
                statusCode: response.status,
                state,
                query,
            });
            return res.status(response.status).json({
                message: data.message || "Institution search failed.",
            });
        }

        return res.status(200).json(data);
    } catch (error) {
        if (error.name === "AbortError") {
            logger.error("Institution search timed out", { state, query });
            return res.status(504).json({
                message: "Institution search timed out. Please try again.",
            });
        }

        logger.error("Institution search request failed", {
            error: error.message,
            stack: error.stack,
            state,
            query,
        });
        return res.status(502).json({
            message: "Institution search is temporarily unavailable.",
        });
    } finally {
        clearTimeout(timeoutId);
    }
}

module.exports = searchInstitutions;
