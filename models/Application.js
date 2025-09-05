const mongoose = require('mongoose');

const ApplicationSchema = new mongoose.Schema({
    firstName: {
        type: String,
        required: true,
    },
    lastName: {
        type: String,
        required: true,
    },
    age: {
        type: Number,
        required: true,
        min: 18,
    },
    degree: {
        type: String,
        required: true,
    },
    relevantExperience: {
        type: String,
        required: true,
    },
    email: {
        type: String,
        required: true,
        match: [/\S+@\S+\.\S+/, 'is invalid'],
    },
    projectAppliedFor: {
        type: String,
        required: true,
    },
    submissionDate: {
        type: Date,
        default: Date.now,
    },
    status: { // New field for application status
        type: String,
        enum: ['pending', 'accepted', 'rejected'],
        default: 'pending',
    },
});

module.exports = mongoose.model('Application', ApplicationSchema);