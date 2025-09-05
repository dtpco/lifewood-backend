const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const connectDB = require('./config/db');
const applicationRoutes = require('./routes/applicationRoutes');
const authRoutes = require('./routes/authRoutes');
const createDefaultAdmin = require('./seeders/adminSeeder');

// Load environment variables
dotenv.config();

// Connect to database
connectDB();

const app = express();

// Middleware
app.use(express.json()); // Body parser for JSON
app.use(cors({
    origin: 'http://localhost:5173', // Allow your frontend's origin (Vite default)
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    credentials: true,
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
