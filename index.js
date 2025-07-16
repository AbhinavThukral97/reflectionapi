const express = require('express')
const dotenv = require('dotenv').config();
const { default: mongoose } = require('mongoose')


const port = process.env.PORT || 8000

const app = express();

// Connect to DB
mongoose.connect(process.env.MONGO_URI).then(() => {
    console.log("MongoDB Connected")
}).catch((err) => {
    console.log(`Error connecting to MongoDB: ${err}`)
});

// Import Routes
const baseRoutes = require('./routes/base')
const authRoutes = require('./routes/auth')
const journalRoutes = require('./routes/journal')
const reportingScaleRoutes = require('./routes/scale')

// Use JSON Middleware
app.use(express.json({limit: '50mb', extended: true}));

// Route Middleware
app.use('/', baseRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/journal', journalRoutes)
app.use('/api/scale', reportingScaleRoutes)

app.listen(port, () => console.log(`Server running on ${port}`))