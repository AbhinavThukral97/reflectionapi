const { S3Client } = require('@aws-sdk/client-s3');
const multer = require('multer');
const multerS3 = require('multer-s3');
const path = require('path');
const { mediaTypes } = require('../utils/constants/media');

// Configure AWS S3 Client
const s3Client = new S3Client({
    region: process.env.AWS_REGION,
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
});

// File filter to accept only images, videos, and audio
const fileFilter = (req, file, cb) => {
    const allowedMimeTypes = [
        'image/jpeg',
        'image/png',
        'image/gif',
        'image/webp',
        'video/mp4',
        'video/mpeg',
        'video/quicktime',
        'audio/mpeg',
        'audio/wav',
        'audio/ogg',
    ];

    if (allowedMimeTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Invalid file type. Only images, videos, and audio files are allowed.'), false);
    }
};

// Determine media type based on mimetype
const getMediaType = (mimetype) => {
    if (mimetype.startsWith('image/')) return mediaTypes.image;
    if (mimetype.startsWith('video/')) return mediaTypes.video;
    if (mimetype.startsWith('audio/')) return mediaTypes.audio;
    return mediaTypes.image; // default
};

// Configure multer with S3 storage
const upload = multer({
    storage: multerS3({
        s3: s3Client,
        bucket: process.env.S3_BUCKET_NAME,
        metadata: (req, file, cb) => {
            cb(null, { fieldName: file.fieldname });
        },
        key: (req, file, cb) => {
            const userId = req.user._id;
            const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
            const ext = path.extname(file.originalname);
            const filename = `journals/${userId}/${uniqueSuffix}${ext}`;
            cb(null, filename);
        },
        contentType: multerS3.AUTO_CONTENT_TYPE,
    }),
    fileFilter: fileFilter,
    limits: {
        fileSize: 50 * 1024 * 1024, // 50MB limit
    },
});

// Middleware to handle multiple file uploads and format them for the journal
const uploadJournalMedia = (req, res, next) => {
    console.log('uploadJournalMedia middleware - Starting');
    upload.array('media', 10)(req, res, (err) => {
        if (err) {
            console.log('uploadJournalMedia middleware - Error:', err);
            if (err instanceof multer.MulterError) {
                return res.status(400).send(`Upload error: ${err.message}`);
            }
            return res.status(400).send(`Error: ${err.message}`);
        }

        // Format uploaded files into mediaLinks array
        if (req.files && req.files.length > 0) {
            const mediaLinks = req.files.map(file => ({
                mediaLink: file.location,
                mediaType: getMediaType(file.mimetype)
            }));

            // Merge with existing mediaLinks from body if any
            const existingMediaLinks = req.body.mediaLinks ? JSON.parse(req.body.mediaLinks) : [];
            req.body.mediaLinks = [...existingMediaLinks, ...mediaLinks];
        } else if (!req.body.mediaLinks) {
            req.body.mediaLinks = [];
        } else if (typeof req.body.mediaLinks === 'string') {
            // Parse if it's a JSON string
            req.body.mediaLinks = JSON.parse(req.body.mediaLinks);
        }

        console.log('uploadJournalMedia middleware - Completed, calling next()');
        next();
    });
};

module.exports = {
    uploadJournalMedia
};
