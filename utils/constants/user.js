const userTypes = {
    participant: "USER", // Read, write capabilities for their own account
    admin: "ADMIN", // Read capabilities for all accounts
    researcher: "RESEARCHER", // Limited read-only access to user data for research purposes
}

module.exports = {
    userTypes
}