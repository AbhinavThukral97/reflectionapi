const z = require("zod/v4")

const ValidJournal = z.object({

})

const ValidateJournal = (body) => ValidJournal.safeParseAsync(body)

module.exports = { ValidateJournal }