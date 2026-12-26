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

        status.textContent = "Fetching and analyzing emails...";

        const result = await fetchAndAnalyzeEmails(token);

        const emails = result.emails;

        console.table(emails);

        emailList.replaceChildren();

        for (const email of emails) {
            const li = document.createElement("li");

            li.textContent =
                `[${email.priority}] ${email.summary} - ${email.reason}`;

            emailList.appendChild(li);
        }

        status.textContent =
            `Successfully analyzed ${emails.length} emails`;

    } catch (error) {
        status.textContent = error.message;
        console.error(error);
    }
}

document.getElementById("connectBtn")
    .addEventListener("click", loadEmails);