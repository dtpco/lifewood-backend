const Application = require('../models/Application');
const nodemailer = require('nodemailer');
const { Types } = require('mongoose');
const path = require('path');

// Configure Nodemailer transporter based on SMTP env with safe fallbacks
// - secure: true only for 465; false for 587/25; enforce TLSv1.2
// - supports both SMTP_* and legacy EMAIL_* env vars
function createTransporter() {
    const hostFromEnv = process.env.SMTP_HOST;
    const user = process.env.SMTP_USER || process.env.EMAIL_USER;
    const pass = process.env.SMTP_PASS || process.env.EMAIL_PASS;

    // If SMTP_HOST not set but EMAIL_USER is present (common with Gmail), default to Gmail host
    const host = hostFromEnv || (user ? 'smtp.gmail.com' : undefined);
    const port = Number(process.env.SMTP_PORT || (host === 'smtp.gmail.com' ? 465 : 587));
    const secure = port === 465; // only true for 465

    if (!host || !user || !pass) {
        return null; // signal misconfiguration
    }

    return nodemailer.createTransport({
        host,
        port,
        secure,
        auth: { user, pass },
        tls: { minVersion: 'TLSv1.2' },
    });
}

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
        const { id } = req.params;
        if (!Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'Invalid id' });
        }

        const application = await Application.findById(id);
        if (!application) {
            return res.status(404).json({ message: 'Application not found' });
        }
        if (application.status === 'accepted') {
            return res.status(409).json({ message: 'Already accepted' });
        }

        // Ensure email transport is configured
        const transporter = createTransporter();
        if (!transporter) {
            console.error('Email transport is not configured. Missing SMTP_HOST/SMTP_USER/SMTP_PASS or EMAIL_USER/EMAIL_PASS.');
            return res.status(500).json({ message: 'Email is not configured on the server.' });
        }

        // Compose email using application data
        const fullName = `${application.firstName} ${application.lastName}`.trim();
        const to = application.email;
        const project = application.projectAppliedFor;

        const mailOptions = {
            from: process.env.MAIL_FROM || process.env.SMTP_USER || process.env.EMAIL_USER,
            to,
            subject: `Your Lifewood Application for ${project} — Accepted`,
            text: `Dear ${fullName},\n\nWe’re pleased to inform you that your application for the ${project} project at Lifewood has been accepted.\n\nWhat happens next:\n• Our team will reach out shortly with onboarding details and timelines.\n• Please be ready to share any documents we may request.\n\nIf you have any questions, reply to this email or contact info@lifewood.com.\n\nBest regards,\nThe Lifewood Team\nLifewood Headquarters · Malaysia`,
            html: `
              <div style="margin:0;padding:0;background:#f6f8fb;font-family:Arial, Helvetica, sans-serif;color:#111827;">
                <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:#f6f8fb;padding:24px 8px;">
                  <tr>
                    <td align="center">
                      <table width="600" cellpadding="0" cellspacing="0" role="presentation" style="max-width:600px;background:#ffffff;border-radius:12px;border:1px solid #e5e7eb;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.05);">
                        <tr>
                          <td align="center" style="padding:20px 24px;background:#ffffff;">
                            <img src="cid:lifewood-logo1" alt="Lifewood" width="160" style="display:block;height:auto;border:0;">
                          </td>
                        </tr>
                        <tr>
                          <td style="padding:28px 28px 6px 28px;">
                            <h1 style="margin:0 0 6px 0;font-size:22px;line-height:1.35;color:#043f2f;">Application Accepted</h1>
                            <p style="margin:0;font-size:14px;color:#6b7280;">${project}</p>
                          </td>
                        </tr>
                        <tr>
                          <td style="padding:6px 28px 8px 28px;">
                            <p style="margin:16px 0 0 0;font-size:16px;line-height:1.7;color:#111827;">Dear ${fullName},</p>
                            <p style="margin:12px 0 0 0;font-size:16px;line-height:1.7;">We are pleased to inform you that your application for the <strong>${project}</strong> project at Lifewood has been accepted.</p>
                            <p style="margin:12px 0 0 0;font-size:16px;line-height:1.7;">Our team will contact you shortly to share onboarding details, timelines, and next steps. Please keep an eye on your inbox.</p>

                            <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin:18px 0 0 0;background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;">
                              <tr>
                                <td style="padding:14px 16px;">
                                  <p style="margin:0 0 6px 0;font-weight:bold;color:#043f2f;font-size:14px;">What happens next</p>
                                  <ul style="margin:8px 0 0 18px;padding:0;color:#374151;font-size:14px;line-height:1.7;">
                                    <li>A coordinator will reach out with onboarding instructions and schedule.</li>
                                    <li>Be prepared to provide any requested documents or confirmations.</li>
                                  </ul>
                                </td>
                              </tr>
                            </table>

                            <div style="margin:18px 0 0 0;padding:14px 16px;background:#ffffff;border:1px solid #e5e7eb;border-radius:8px;">
                              <p style="margin:0 0 4px 0;font-weight:bold;color:#043f2f;font-size:14px;">Questions?</p>
                              <p style="margin:0;font-size:14px;color:#374151;">Reply to this email or contact us at <a href="mailto:info@lifewood.com" style="color:#0ea5e9;text-decoration:none;">info@lifewood.com</a>.</p>
                            </div>

                            <p style="margin:18px 0 0 0;font-size:16px;line-height:1.7;">We look forward to working with you.</p>
                            <p style="margin:12px 0 0 0;font-size:16px;line-height:1.7;">Best regards,<br>The Lifewood Team</p>
                          </td>
                        </tr>
                        <tr>
                          <td style="padding:18px 28px;background:#ffffff;border-top:1px solid #e5e7eb;">
                            <p style="margin:0;font-size:12px;color:#9ca3af;">Lifewood Headquarters · Malaysia</p>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>
              </div>
            `,
            attachments: [
                {
                    filename: 'lifewood-logo1.png',
                    path: path.join(__dirname, '..', 'public', 'lifewood-logo1.png'),
                    cid: 'lifewood-logo1'
                }
            ],
        };

        const info = await transporter.sendMail(mailOptions);
        console.log('Acceptance email sent:', { to, project, messageId: info && info.messageId });

        // Mark accepted only after successful email send
        application.status = 'accepted';
        await application.save();

        return res.status(200).json({ message: 'Acceptance email sent and application marked as accepted.' });
    } catch (error) {
        console.error('Accept route error:', error);
        // Common SMTP hints
        // - ETIMEDOUT: firewall/ISP blocking 465/587/25
        // - CERT issues: verify TLS or set tls.rejectUnauthorized=false (dev only)
        return res.status(500).json({ message: 'Failed to send acceptance email.' });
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