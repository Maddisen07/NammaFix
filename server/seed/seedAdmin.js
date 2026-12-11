require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const { isStrongPassword, PASSWORD_POLICY_MESSAGE } = require('../utils/passwordPolicy');

const seedAdmin = async () => {
  try {
    const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD || '';
    const name = (process.env.ADMIN_NAME || 'NammaFix Admin').trim();

    if (!email || !password) {
      throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD must be set in environment variables.');
    }

    if (!isStrongPassword(password)) {
      throw new Error(`ADMIN_PASSWORD policy violation: ${PASSWORD_POLICY_MESSAGE}`);
    }

    await connectDB();

    const existing = await User.findOne({ email });
    if (existing) {
      let updated = false;
      if (!existing.isEmailVerified) {
        existing.isEmailVerified = true;
        updated = true;
      }
      if (existing.isActive === false) {
        existing.isActive = true;
        updated = true;
      }
      if (updated) {
        await existing.save({ validateBeforeSave: false });
      }
      console.log(`Admin already exists (${email}) — verified & active.`);
    } else {
      await User.create({
        name,
        email,
        password,
        role: 'admin',
        ward: '',
        department: 'BBMP Central Administration',
        isEmailVerified: true,
        isActive: true,
      });
      console.log(`Created first verified admin: ${email}`);
    }

    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error(`Admin seed failed: ${error.message}`);
    process.exit(1);
  }
};

seedAdmin();
