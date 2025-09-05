const express = require('express');
const {
    createApplication,
    getApplications,
    getApplicationById,
    updateApplication,
    deleteApplication,
    acceptApplication,
} = require('../controllers/applicationController');
const { protect, authorize } = require('../middleware/auth');
const router = express.Router();

// Public route for submitting applications
router.post('/', createApplication);

// Admin-only routes for managing applications
// Protect all these routes and ensure the user has 'admin' role
router.get('/', protect, authorize('admin'), getApplications);
router.get('/:id', protect, authorize('admin'), getApplicationById);
router.put('/:id', protect, authorize('admin'), updateApplication);
router.delete('/:id', protect, authorize('admin'), deleteApplication);
router.post('/:id/accept', protect, authorize('admin'), acceptApplication);

module.exports = router;