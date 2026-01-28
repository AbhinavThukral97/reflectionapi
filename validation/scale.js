const z = require("zod/v4")

const ValidScale = z.object({
    min: z.number().int().gte(0).lte(99999),
    max: z.number().int().gte(0).lte(99999),
    interval: z.number().int().gte(0).lte(99999),
    scaleReference: z.string().optional(),
})

const ValidateScale = (body) => ValidScale.safeParseAsync(body)

module.exports = { ValidateScale }