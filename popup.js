async function connectGmail() {
    const { token } = await chrome.identity.getAuthToken({
        interactive: true
    });

    if (!token) {
        throw new Error("Access token not received");
    }

    return token;
}

async function loadEmails() {
    const status = document.getElementById("status");
    const emailList = document.getElementById("emailList");

    try {
        status.textContent = "Connecting to Gmail...";

        const token = await connectGmail();

        status.textContent = "Fetching emails...";

        const emails = await fetchLast50Emails(token);

        emailList.replaceChildren();

        for (const email of emails) {
            const li = document.createElement("li");

            li.textContent = email.subject || "(No subject)";

            emailList.appendChild(li);
        }

        status.textContent =
            `Successfully fetched ${emails.length} emails`;

    } catch (error) {
        status.textContent = error.message;
    }
}

document.getElementById("connectBtn")
    .addEventListener("click", loadEmails);