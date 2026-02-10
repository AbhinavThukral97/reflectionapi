const z = require("zod/v4")
const { accessTypes } = require("../utils/constants/access");
const { userTypes } = require("../utils/constants/user");

const ValidUser = z.object({
    name: z.string(),
    email: z.email(),
    phone: z.e164(),
    password: z.string().min(6),
    userType: z.enum([userTypes.participant, userTypes.admin, userTypes.researcher]),
    createdBy: z.string(),
    gdprConsent: z.boolean().optional(),
    dataProcessingConsent: z.boolean().optional()
})

const ValidLoginAttempt = z.object({
    user: z.email().or(z.e164()),
    password: z.string()
})

const ValidateUser = (body) => ValidUser.safeParseAsync(body)
const ValidateLoginAttempt = (body) => ValidLoginAttempt.safeParseAsync(body)

module.exports = { ValidateUser, ValidateLoginAttempt }