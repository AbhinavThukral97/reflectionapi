const z = require("zod/v4")
const { mediaTypes } = require("../utils/constants/media")

const ValidJournal = z.object({
    reportingScaleId: z.string().min(1),
    reportedValue: z.number().int().gte(0).lte(99999),
    mediaLinks: z.array(z.object({
        mediaLink: z.url(),
        mediaType: z.literal(Object.values(mediaTypes))
    })),
    tags: z.array(z.string(100)),
    description: z.string().max(1000),
})

const ValidateJournal = (body) => ValidJournal.safeParseAsync(body)

module.exports = { ValidateJournal }