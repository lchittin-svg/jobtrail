// Creates (or resets) a demo account with sample applications.
// Usage: npm run seed
import { connectDB, disconnectDB } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { Application } from '../src/models/Application.js';
import { User } from '../src/models/User.js';

const DEMO = { name: 'Demo User', email: 'demo@jobtrail.dev', password: 'password123' };

const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);

const SAMPLES = [
  {
    company: 'Northwind Labs',
    position: 'Full Stack Developer',
    status: 'interview',
    location: 'Remote',
    salary: 72000,
    appliedAt: daysAgo(12),
    jobUrl: 'https://example.com/jobs/northwind',
    notes: 'Technical interview booked. Revise MongoDB aggregation and React hooks.',
  },
  {
    company: 'Bluefin Health',
    position: 'Frontend Engineer (React)',
    status: 'applied',
    location: 'London',
    salary: 65000,
    appliedAt: daysAgo(5),
  },
  {
    company: 'Orbital Freight',
    position: 'Node.js Backend Developer',
    status: 'offer',
    location: 'Manchester (hybrid)',
    salary: 70000,
    appliedAt: daysAgo(30),
    notes: 'Offer received, respond by Friday.',
  },
  {
    company: 'Greenleaf Energy',
    position: 'Junior Software Engineer',
    status: 'rejected',
    location: 'Bristol',
    appliedAt: daysAgo(21),
  },
  {
    company: 'Pixel & Pine',
    position: 'MERN Stack Developer',
    status: 'wishlist',
    location: 'Remote',
    notes: 'Referral possible through Sam.',
  },
  {
    company: 'Cobalt Analytics',
    position: 'Software Engineer, Data Platform',
    status: 'applied',
    location: 'Edinburgh',
    salary: 68000,
    appliedAt: daysAgo(2),
  },
  {
    company: 'Harbor Bank',
    position: 'JavaScript Developer',
    status: 'interview',
    location: 'Leeds',
    salary: 60000,
    appliedAt: daysAgo(9),
  },
];

async function seed() {
  await connectDB(env.mongoUri);

  const existing = await User.findOne({ email: DEMO.email });
  if (existing) {
    await Application.deleteMany({ user: existing._id });
    await existing.deleteOne();
  }

  const user = await User.create(DEMO);
  for (const sample of SAMPLES) {
    await Application.create({ ...sample, user: user._id });
  }

  console.log(`Seeded ${SAMPLES.length} applications.`);
  console.log(`Log in with ${DEMO.email} / ${DEMO.password}`);
  await disconnectDB();
}

seed().catch(async (err) => {
  console.error(err);
  await disconnectDB();
  process.exit(1);
});
