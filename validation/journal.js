const z = require("zod/v4")
const { mediaTypes } = require("../utils/constants/media")

const ValidJournal = z.object({
    reportingScaleId: z.string().min(1),
    reportedValue: z.coerce.number().int().gte(0).lte(99999),
    journalDate: z.coerce.date(),
    mediaLinks: z.array(z.object({
        mediaLink: z.string().min(1),
        mediaType: z.enum(Object.values(mediaTypes))
    })).optional().default([]),
    tags: z.array(z.string().max(100)).optional().default([]),
    description: z.string().max(1000).optional().default(''),
    // Phase active when the report was submitted (1 or 2). Optional for older clients.
    phase: z.coerce.number().int().refine((value) => value === 1 || value === 2).optional(),
})

const ValidateJournal = (body) => ValidJournal.safeParseAsync(body)

module.exports = { ValidateJournal }