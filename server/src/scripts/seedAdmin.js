import env from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import User from '../models/User.js';
import { ROLES } from '../utils/constants.js';

async function seedInitialAdmin() {
  const name = process.env.INITIAL_ADMIN_NAME || 'Hostel Mess Admin';
  const email = (process.env.INITIAL_ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.INITIAL_ADMIN_PASSWORD || '';

  if (!env.mongoUri) {
    throw new Error('MONGO_URI is required in server/.env');
  }
  if (!email || !password) {
    throw new Error(
      'INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD must be set in server/.env or environment variables.'
    );
  }
  if (password.length < 8) {
    throw new Error('INITIAL_ADMIN_PASSWORD must be at least 8 characters.');
  }

  await connectDB();

  try {
    const existingAdmin = await User.findOne({ role: ROLES.ADMIN });
    if (existingAdmin) {
      console.log(`Admin account already exists (${existingAdmin.email}). Skipping creation.`);
      return;
    }

    const existingEmail = await User.findOne({ email });
    if (existingEmail) {
      throw new Error(`Email ${email} already exists with role ${existingEmail.role}.`);
    }

    const passwordHash = await User.hashPassword(password);
    const admin = await User.create({
      name,
      email,
      passwordHash,
      role: ROLES.ADMIN,
      isActive: true,
    });

    console.log(`Initial admin account created successfully: ${admin.email}`);
  } finally {
    await disconnectDB();
  }
}

seedInitialAdmin().catch((err) => {
  console.error('Admin seed failed:', err.message);
  process.exit(1);
});
