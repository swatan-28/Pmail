async function fetchEmailIds(token) {
    //right now fetching last 50 msgs -> later avoid reptition we can fetch last 50 threads
    const url =
        "https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=50&labelIds=INBOX";

    const response = await fetch(url, {
        method: "GET",
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    if (!response.ok) {
        throw new Error(`Gmail API error: ${response.status}`);
    }

    const data = await response.json();

    return data.messages || [];
}


async function fetchEmailDetails(token, id) {
    const url =
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=full&fields=id,snippet,payload(headers)`;

    const response = await fetch(url, {
        method: "GET",
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    if (!response.ok) {
        throw new Error(`Gmail API error: ${response.status}`);
    }

    return await response.json();
}


function extractEmailData(email) {
    const headers = email.payload.headers;

    function getHeader(name) {
        return headers.find(
            header => header.name.toLowerCase() === name.toLowerCase()
        )?.value || "";
    }

    return {
        id: email.id,
        from: getHeader("From"),
        subject: getHeader("Subject"),
        date: getHeader("Date"),
        snippet: email.snippet
    };
}


async function fetchLast50Emails(token) {
    const messages = await fetchEmailIds(token);
    const emails = [];

    for (const message of messages) {
        const details = await fetchEmailDetails(
            token,
            message.id
        );

        emails.push({
            ...extractEmailData(details),
            threadId: message.threadId
        });
    }

    return emails;
}

async function fetchAndAnalyzeEmails(token) {
    const emails = await fetchLast50Emails(token);

    if (emails.length === 0) {
        return {
            success: true,
            emails: []
        };
    }

    const response = await fetch(
        "http://127.0.0.1:3000/api/analyze",
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                emails: emails.map(email => ({
                    subject: email.subject,
                    from: email.from,
                    snippet: email.snippet
                }))
            })
        }
    );

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.error || "Analysis failed");
    }

    const enrichedEmails = result.emails.map(item => ({
        ...emails[item.index],
        ...item
    }));

    return {
        success: true,
        emails: enrichedEmails
    };
}