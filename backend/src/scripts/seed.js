// Seeds demo users, tickets, comments and activity. Usage: npm run seed [-- --reset]
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { DEMO_USERS, seedDemoData } from '../services/demoData.service.js';

async function run() {
  await connectDatabase();
  const reset = process.argv.includes('--reset');
  const result = await seedDemoData({ reset });

  if (!result) {
    console.log('Database already has tickets. Run with --reset to recreate demo data.');
  } else {
    console.log(`Seeded ${result.users} users and ${result.tickets} tickets`);
    console.table(DEMO_USERS.map(({ email, password, role }) => ({ email, password, role })));
  }
  await disconnectDatabase();
}

run().catch(async (error) => {
  console.error(error);
  await disconnectDatabase();
  process.exit(1);
});
