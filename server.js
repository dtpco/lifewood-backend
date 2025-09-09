const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');

// Load environment variables ASAP so downstream imports can use them
dotenv.config();

const connectDB = require('./config/db');
const applicationRoutes = require('./routes/applicationRoutes');
const authRoutes = require('./routes/authRoutes');
const createDefaultAdmin = require('./seeders/adminSeeder');

// Connect to database
connectDB();

const app = express();

// Middleware
app.use(express.json()); // Body parser for JSON

// CORS configuration for both development and production
const allowedOrigins = [
    'http://localhost:5173', // Development frontend
    'https://lifewood-frontend.vercel.app', // Production frontend
    'https://lifewood-backend.onrender.com' // Backend URL (for any self-referencing requests)
];

app.use(cors({
    origin: function (origin, callback) {
        // Allow requests with no origin (like mobile apps or curl requests)
        if (!origin) return callback(null, true);

        if (allowedOrigins.includes(origin)) {
            return callback(null, true);
        } else {
            console.log('CORS blocked origin:', origin);
            const msg = 'The CORS policy for this site does not allow access from the specified Origin.';
            return callback(new Error(msg), false);
        }
    },
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    credentials: true,
    optionsSuccessStatus: 200 // Some legacy browsers choke on 204
}));

// Routes
app.use('/api/applications', applicationRoutes);
app.use('/api/auth', authRoutes);

// Simple root route
app.get('/', (req, res) => {
    res.send('API is running...');
});

// Call the seeder after successful database connection
createDefaultAdmin();

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
