import express from "express";
import { analyzeEmails } from "../services/gemini.js";

const analyzeRouter = express.Router();

analyzeRouter.post("/", async (req, res) => {
    try {
        const { emails } = req.body;

        if (!Array.isArray(emails) || emails.length === 0 || emails.length > 50) {
            return res.status(400).json({
                error: "Provide between 1 and 50 emails"
            });
        }

        if (emails.some(email =>
            !email ||
            typeof email.subject !== "string" ||
            typeof email.from !== "string" ||
            typeof email.snippet !== "string"
        )) {
            return res.status(400).json({
                error: "Invalid email format"
            });
        }

        const minimizedEmails = emails.map((email, index) => ({
            index,
            subject: email.subject.slice(0, 200),
            from: email.from.slice(0, 200),
            snippet: email.snippet.slice(0, 500)
        }));

        const result = await analyzeEmails(minimizedEmails);

        const valid = Array.isArray(result) &&
            result.length === emails.length &&
            result.every(item =>
                item &&
                Number.isInteger(item.index) &&
                item.index >= 0 &&
                item.index < emails.length &&
                ["HIGH", "MEDIUM", "LOW"].includes(item.priority) &&
                typeof item.summary === "string" &&
                typeof item.reason === "string"
            ) &&
            new Set(result.map(item => item.index)).size === emails.length;

        if (!valid) {
            return res.status(502).json({
                error: "Invalid AI response"
            });
        }

        const order = { HIGH: 0, MEDIUM: 1, LOW: 2 };

        result.sort((a, b) => order[a.priority] - order[b.priority]);

        res.json({
            success: true,
            emails: result
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: "Failed to analyze emails"
        });
    }
});

export  {analyzeRouter};