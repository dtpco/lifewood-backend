const Application = require('../models/Application');
const nodemailer = require('nodemailer');

// Configure nodemailer transporter (add your email service details)
const transporter = nodemailer.createTransport({
    service: 'gmail', // Or 'outlook', 'yahoo', etc.
    auth: {
        user: process.env.EMAIL_USER, // Your email address
        pass: process.env.EMAIL_PASS, // Your email password or app-specific password
    },
});
// @desc    Submit a new application
// @route   POST /api/applications
// @access  Public
const createApplication = async (req, res) => {
    const { firstName, lastName, age, degree, relevantExperience, email, projectAppliedFor } = req.body;

    // Basic validation
    if (!firstName || !lastName || !age || !degree || !relevantExperience || !email || !projectAppliedFor) {
        return res.status(400).json({ message: 'Please fill in all fields' });
    }

    // Email format validation (can also be done in schema but good to check here for immediate feedback)
    if (!/\S+@\S+\.\S+/.test(email)) {
        return res.status(400).json({ message: 'Please enter a valid email address' });
    }

    try {
        console.log('Creating application with data:', { firstName, lastName, age, degree, relevantExperience, email, projectAppliedFor });

        const newApplication = new Application({
            firstName,
            lastName,
            age,
            degree,
            relevantExperience,
            email,
            projectAppliedFor,
        });

        console.log('Application object created, attempting to save...');
        const savedApplication = await newApplication.save();
        console.log('Application saved successfully:', savedApplication._id);

        res.status(201).json({ message: 'Application submitted successfully!', application: savedApplication });
    } catch (error) {
        console.error('Detailed error submitting application:', {
            name: error.name,
            message: error.message,
            stack: error.stack,
            code: error.code
        });

        // Handle Mongoose validation errors
        if (error.name === 'ValidationError') {
            const errors = {};
            for (let field in error.errors) {
                errors[field] = error.errors[field].message;
            }
            return res.status(400).json({ message: 'Validation failed', errors });
        }

        // Handle MongoDB connection errors
        if (error.name === 'MongoError' || error.name === 'MongoServerError') {
            return res.status(503).json({ message: 'Database connection error. Please try again later.' });
        }

        res.status(500).json({
            message: 'Server error during application submission.',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// @desc    Get all applications
// @route   GET /api/applications
// @access  Private (Admin only)
const getApplications = async (req, res) => {
    try {
        const applications = await Application.find().sort({ submissionDate: -1 }); // Latest first
        res.status(200).json(applications);
    } catch (error) {
        console.error('Error fetching applications:', error);
        res.status(500).json({ message: 'Server error fetching applications.' });
    }
};

// @desc    Get a single application by ID
// @route   GET /api/applications/:id
// @access  Private (Admin only)
const getApplicationById = async (req, res) => {
    try {
        const application = await Application.findById(req.params.id);
        if (!application) {
            return res.status(404).json({ message: 'Application not found.' });
        }
        res.status(200).json(application);
    } catch (error) {
        console.error('Error fetching application by ID:', error);
        if (error.name === 'CastError') {
            return res.status(400).json({ message: 'Invalid application ID.' });
        }
        res.status(500).json({ message: 'Server error fetching application.' });
    }
};

// @desc    Update an application by ID
// @route   PUT /api/applications/:id
// @access  Private (Admin only)
const updateApplication = async (req, res) => {
    try {
        const application = await Application.findById(req.params.id);
        if (!application) {
            return res.status(404).json({ message: 'Application not found.' });
        }

        const updatedApplication = await Application.findByIdAndUpdate(
            req.params.id,
            req.body,
            { new: true, runValidators: true } // Return updated document and run schema validators
        );

        res.status(200).json({ message: 'Application updated successfully!', application: updatedApplication });
    } catch (error) {
        console.error('Error updating application:', error);
        if (error.name === 'CastError') {
            return res.status(400).json({ message: 'Invalid application ID.' });
        }
        if (error.name === 'ValidationError') {
            const errors = {};
            for (let field in error.errors) {
                errors[field] = error.errors[field].message;
            }
            return res.status(400).json({ message: 'Validation failed', errors });
        }
        res.status(500).json({ message: 'Server error updating application.' });
    }
};

// @desc    Delete an application by ID
// @route   DELETE /api/applications/:id
// @access  Private (Admin only)
const deleteApplication = async (req, res) => {
    try {
        const application = await Application.findById(req.params.id);
        if (!application) {
            return res.status(404).json({ message: 'Application not found.' });
        }

        await application.deleteOne(); // Use deleteOne() instead of remove()
        res.status(200).json({ message: 'Application deleted successfully!' });
    } catch (error) {
        console.error('Error deleting application:', error);
        if (error.name === 'CastError') {
            return res.status(400).json({ message: 'Invalid application ID.' });
        }
        res.status(500).json({ message: 'Server error deleting application.' });
    }
};

// @desc    Accept an application and send email
// @route   POST /api/applications/:id/accept
// @access  Private (Admin only)
const acceptApplication = async (req, res) => {
    try {
        const application = await Application.findById(req.params.id);
        if (!application) {
            return res.status(404).json({ message: 'Application not found.' });
        }

        // Optional: Update application status in DB (e.g., add a 'status' field to Application model)
        // If you add a 'status' field, make sure to update your Application.js schema as well.
        // For now, we'll just send the email.
        if (application.status !== 'accepted') { // Prevent sending multiple emails if already accepted
            application.status = 'accepted';
            await application.save();
        }


        const { applicantName, projectName, email } = req.body;

        // Email content
        const mailOptions = {
            from: process.env.EMAIL_USER,
            to: email,
            subject: `Congratulations! Your Lifewood Application for ${projectName} has been Accepted!`,
            html: `
                <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
                    <h2 style="color: #046241;">Dear ${applicantName},</h2>
                    <p>We are thrilled to inform you that your application for the <strong>${projectName}</strong> project at Lifewood has been accepted!</p>
                    <p>This is an exciting opportunity to join our team and contribute to groundbreaking AI initiatives.</p>
                    <p>Our team will be in touch shortly to discuss the next steps, including onboarding and project details. Please keep an eye on your inbox for further communications.</p>
                    <p>In the meantime, if you have any immediate questions, feel free to reply to this email or contact us at <a href="mailto:info@lifewood.com" style="color: #FFB347;">info@lifewood.com</a>.</p>
                    <p>We look forward to welcoming you to the Lifewood family!</p>
                    <br>
                    <p>Best regards,</p>
                    <p>The Lifewood Team</p>
                    <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;">
                    <p style="font-size: 0.8em; color: #777;">Lifewood Headquarters: Malaysia</p>
                </div>
            `,
        };

        await transporter.sendMail(mailOptions);
        console.log(`Acceptance email sent to ${email} for project ${projectName}`);

        res.status(200).json({ message: 'Acceptance email sent successfully!' });
    } catch (error) {
        console.error('Error accepting application and sending email:', error);

        if (error.name === 'CastError') {
            return res.status(400).json({ message: 'Invalid application ID.' });
        }
        if (error.name === 'ValidationError') {
            return res.status(400).json({ message: 'Validation failed.', errors: error.errors });
        }

        res.status(500).json({
            message: 'Server error during application acceptance or email sending.',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

module.exports = {
    createApplication,
    getApplications,
    getApplicationById,
    updateApplication,
    deleteApplication,
    acceptApplication, // Export the new function
};