const User = require('../models/User');

const createDefaultAdmin = async () => {
    try {
        // Check if admin user already exists
        const existingAdmin = await User.findOne({ username: 'admin' });

        if (!existingAdmin) {
            const adminUser = new User({
                username: 'admin',
                email: 'deitytee@gmail.com',
                password: '2011-80185',
                role: 'admin'
            });

            await adminUser.save();
            console.log('Default admin user created successfully');
        } else {
            console.log('Admin user already exists');
        }
    } catch (error) {
        console.error('Error creating default admin user:', error);
    }
};

module.exports = createDefaultAdmin;
