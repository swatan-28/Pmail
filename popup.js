let authToken = null;
let accountEmail = "";
let allEmails = [];
let currentFilter = "ALL";
let isLoading = false;

const connectBtn = document.getElementById("connectBtn");
const analyzeBtn = document.getElementById("analyzeBtn");
const refreshBtn = document.getElementById("refreshBtn");
const disconnectBtn = document.getElementById("disconnectBtn");

const status = document.getElementById("status");
const loader = document.getElementById("loader");
const emailList = document.getElementById("emailList");

const filterButtons = document.querySelectorAll(".filter-btn");

const priorityScores = {
    HIGH: 3,
    MEDIUM: 2,
    LOW: 1
};

function updateButtons() {
    connectBtn.disabled = isLoading || Boolean(authToken);
    analyzeBtn.disabled = isLoading || !authToken;
    refreshBtn.disabled = isLoading || !authToken;
    disconnectBtn.disabled = isLoading || !authToken;

    connectBtn.textContent = authToken
        ? "Connected"
        : "Connect Gmail";
}

function setLoading(value) {
    isLoading = value;
    loader.hidden = !value;
    updateButtons();
}

async function connectGmail(interactive = true) {
    try {
        setLoading(true);
        status.textContent = "Connecting to Gmail...";

        const { token } = await chrome.identity.getAuthToken({
            interactive
        });

        if (!token) {
            throw new Error("Access token not received");
        }

        const response = await fetch(
            "https://gmail.googleapis.com/gmail/v1/users/me/profile",
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        if (!response.ok) {
            throw new Error("Could not fetch Gmail profile");
        }

        const profile = await response.json();

        authToken = token;
        accountEmail = profile.emailAddress;

        localStorage.setItem("pmailConnected", "true");

        status.textContent = `Connected as ${accountEmail}`;

    } catch (error) {
        authToken = null;
        accountEmail = "";

        localStorage.removeItem("pmailConnected");

        status.textContent = error.message;

    } finally {
        setLoading(false);
    }
}

function updateStats() {
    const counts = {
        HIGH: 0,
        MEDIUM: 0,
        LOW: 0
    };

    allEmails.forEach(email => {
        counts[email.priority]++;
    });

    document.getElementById("highCount").textContent =
        counts.HIGH;

    document.getElementById("mediumCount").textContent =
        counts.MEDIUM;

    document.getElementById("lowCount").textContent =
        counts.LOW;
}

function hasDeadline(email) {
    const text = `${email.subject} ${email.snippet}`;

    const pattern =
        /\b(deadline|due date|last date|submit by|apply by|register by|closes on|closes tomorrow|due tomorrow|due today)\b/i;

    return pattern.test(text);
}

function openInGmail(email) {
    const id = encodeURIComponent(email.threadId || email.id);

    const account = encodeURIComponent(accountEmail || "0");

    const url =
        `https://mail.google.com/mail/u/${account}/#all/${id}`;

    chrome.tabs.create({ url });
}

function createElement(tag, className, content) {
    const element = document.createElement(tag);

    element.className = className;

    if (content !== undefined) {
        element.textContent = content;
    }

    return element;
}

function createEmailCard(email) {
    const priority = email.priority.toLowerCase();

    const card = createElement(
        "article",
        `email-card ${priority}`
    );

    const badges = createElement("div", "badges");

    const priorityBadge = createElement(
        "span",
        `badge ${priority}`,
        email.priority
    );

    badges.appendChild(priorityBadge);

    if (hasDeadline(email)) {
        const deadlineBadge = createElement(
            "span",
            "badge deadline",
            "Deadline mentioned"
        );

        badges.appendChild(deadlineBadge);
    }

    const subject = createElement(
        "h3",
        "subject",
        email.subject || "(No subject)"
    );

    const sender = createElement(
        "p",
        "sender",
        `From: ${email.from}`
    );

    const summary = createElement(
        "p",
        "summary",
        email.summary
    );

    const reason = createElement(
        "p",
        "reason",
        `Reason: ${email.reason}`
    );

    const footer = createElement("div", "email-footer");

    const openBtn = createElement(
        "button",
        "open-btn",
        "Open in Gmail"
    );

    openBtn.addEventListener("click", () => {
        openInGmail(email);
    });

    const score = createElement(
        "span",
        "score",
        `Priority: ${priorityScores[email.priority]}/3`
    );

    footer.append(openBtn, score);

    card.append(
        badges,
        subject,
        sender,
        summary,
        reason,
        footer
    );

    return card;
}

function renderEmails() {
    emailList.replaceChildren();

    const filteredEmails = currentFilter === "ALL"
        ? allEmails
        : allEmails.filter(email =>
            email.priority === currentFilter
        );

    if (filteredEmails.length === 0) {
        const emptyState = createElement(
            "div",
            "empty-state",
            "No emails to display."
        );

        emailList.appendChild(emptyState);
        return;
    }

    filteredEmails.forEach(email => {
        emailList.appendChild(createEmailCard(email));
    });
}

async function loadEmails() {
    if (!authToken || isLoading) return;

    try {
        setLoading(true);

        const { token } = await chrome.identity.getAuthToken({
            interactive: false
        });

        if (!token) {
            throw new Error("Please reconnect Gmail");
        }

        authToken = token;

        status.textContent = "Fetching and analyzing emails...";

        const result = await fetchAndAnalyzeEmails(authToken);

        allEmails = result.emails;

        allEmails.sort((a, b) =>
            priorityScores[b.priority] -
            priorityScores[a.priority]
        );

        updateStats();
        renderEmails();

        status.textContent =
            `Successfully analyzed ${allEmails.length} emails`;

    } catch (error) {
        status.textContent = error.message;

    } finally {
        setLoading(false);
    }
}

async function disconnectGmail() {
    const token = authToken;

    try {
        setLoading(true);

        if (token) {
            await chrome.identity.removeCachedAuthToken({
                token
            });
        }

        status.textContent = "Gmail disconnected";

    } catch (error) {
        status.textContent =
            "Disconnected locally. Could not clear cached token.";

    } finally {
        authToken = null;
        accountEmail = "";
        allEmails = [];

        localStorage.removeItem("pmailConnected");

        updateStats();
        renderEmails();
        setLoading(false);
    }
}

filterButtons.forEach(button => {
    button.addEventListener("click", () => {
        currentFilter = button.dataset.filter;

        filterButtons.forEach(btn => {
            btn.classList.remove("active");
        });

        button.classList.add("active");

        renderEmails();
    });
});

connectBtn.addEventListener("click", () => {
    connectGmail(true);
});

analyzeBtn.addEventListener("click", loadEmails);

refreshBtn.addEventListener("click", loadEmails);

disconnectBtn.addEventListener("click", disconnectGmail);

updateButtons();

if (localStorage.getItem("pmailConnected") === "true") {
    connectGmail(false);
}