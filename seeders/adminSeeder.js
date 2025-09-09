const User = require('../models/User');

const createDefaultAdmin = async () => {
    try {
        const username = process.env.ADMIN_USERNAME;
        const email = process.env.ADMIN_EMAIL;
        const password = process.env.ADMIN_PASSWORD;

        if (!username || !email || !password) {
            console.warn('SEED_DEFAULT_ADMIN is enabled but ADMIN_USERNAME/ADMIN_EMAIL/ADMIN_PASSWORD are not fully set. Skipping admin seeding.');
            return;
        }

        const existing = await User.findOne({ $or: [{ username }, { email }] });

        if (!existing) {
            const adminUser = new User({
                username,
                email,
                password, // hashed by pre-save hook
                role: 'admin',
            });

            await adminUser.save();
            console.log('Default admin user created successfully');
        } else {
            console.log('Admin user already exists (by username or email)');
        }
    } catch (error) {
        console.error('Error creating default admin user:', error);
    }
};

module.exports = createDefaultAdmin;
