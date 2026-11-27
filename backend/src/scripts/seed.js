// Seeds demo users, tickets, comments and activity. Usage: npm run seed [-- --reset]
process.env.EMAIL_ENABLED = 'false';

const { connectDatabase, disconnectDatabase } = await import('../config/db.js');
const { registerEventListeners, eventBus } = await import('../events/index.js');
const models = await import('../models/index.js');
const ticketService = await import('../services/ticket.service.js');
const commentService = await import('../services/comment.service.js');

const { User, Ticket, Comment, ActivityLog, Notification, Counter } = models;

const DEMO_USERS = [
  { name: 'Asha Admin', email: 'admin@helpdesk.com', password: 'Admin@1234', role: 'admin' },
  { name: 'Sam Support', email: 'support@helpdesk.com', password: 'Support@1234', role: 'admin' },
  { name: 'John Carter', email: 'john@example.com', password: 'User@1234', role: 'user' },
  { name: 'Priya Sharma', email: 'priya@example.com', password: 'User@1234', role: 'user' },
];

const DEMO_TICKETS = [
  { owner: 2, title: 'Unable to reset my password', description: 'The password reset email never arrives. I have checked spam and tried twice.', category: 'account', priority: 'high', status: 'resolved', assignee: 0, daysAgo: 12, comments: [[2, 'Still waiting on this, I am locked out.'], [0, 'We found a mail delivery issue on our side and fixed it. Please try again.'], [2, 'Works now, thanks!']] },
  { owner: 2, title: 'Invoice shows wrong billing amount', description: 'My November invoice charges for 10 seats but our plan only has 5 seats.', category: 'billing', priority: 'medium', status: 'in_progress', assignee: 1, daysAgo: 6, comments: [[1, 'Thanks for reporting. I am checking with the billing team.']] },
  { owner: 2, title: 'Dashboard charts not loading', description: 'Charts on the analytics page spin forever on Chrome 120. Firefox works fine.', category: 'bug', priority: 'urgent', status: 'open', daysAgo: 1 },
  { owner: 2, title: 'Request: export tickets to CSV', description: 'It would help our team to export the list of tickets to CSV for monthly reports.', category: 'feature_request', priority: 'low', status: 'open', daysAgo: 3 },
  { owner: 3, title: 'Two-factor codes rejected', description: 'Authenticator app codes are always rejected even though the phone time is synced.', category: 'account', priority: 'urgent', status: 'in_progress', assignee: 0, daysAgo: 2, comments: [[0, 'Can you confirm which authenticator app you are using?'], [3, 'Google Authenticator on Android 14.']] },
  { owner: 3, title: 'API returns 500 on bulk upload', description: 'Uploading more than 200 records through the import API fails with a 500 error.', category: 'technical', priority: 'high', status: 'open', daysAgo: 4 },
  { owner: 3, title: 'Update company address on account', description: 'Our office moved. Please update the billing address to the new location.', category: 'general', priority: 'low', status: 'closed', assignee: 1, daysAgo: 13, comments: [[1, 'Address updated. Closing this ticket.']] },
  { owner: 3, title: 'Slow page loads in the reports module', description: 'Reports take around 30 seconds to load since last week. Other pages are fine.', category: 'technical', priority: 'medium', status: 'resolved', assignee: 0, daysAgo: 9, comments: [[0, 'We added a missing index, reports should load in under 2 seconds now.']] },
  { owner: 2, title: 'Refund for duplicate payment', description: 'I was charged twice for the annual plan on the same day. Please refund one charge.', category: 'billing', priority: 'high', status: 'open', daysAgo: 0 },
  { owner: 3, title: 'Dark mode for the mobile app', description: 'Please consider adding a dark theme to the mobile app for night time use.', category: 'feature_request', priority: 'low', status: 'open', daysAgo: 7 },
];

const STATUS_PATH = {
  open: [],
  in_progress: ['in_progress'],
  resolved: ['in_progress', 'resolved'],
  closed: ['in_progress', 'resolved', 'closed'],
};

async function seed() {
  await connectDatabase();
  registerEventListeners();

  const reset = process.argv.includes('--reset');
  if (reset) {
    await Promise.all(
      [User, Ticket, Comment, ActivityLog, Notification, Counter].map((model) => model.deleteMany({})),
    );
    console.log('Existing data removed');
  } else if (await Ticket.exists({})) {
    console.log('Database already has tickets. Run with --reset to recreate demo data.');
    await disconnectDatabase();
    return;
  }

  const users = [];
  for (const data of DEMO_USERS) {
    const user = (await User.findOne({ email: data.email })) || (await User.create(data));
    users.push({ _id: user._id, name: user.name, email: user.email, role: user.role });
  }

  for (const spec of DEMO_TICKETS) {
    const owner = users[spec.owner];
    const ticket = await ticketService.createTicket(
      { title: spec.title, description: spec.description, category: spec.category, priority: spec.priority },
      owner,
    );

    if (spec.assignee !== undefined) {
      await ticketService.assignTicket(ticket._id, users[spec.assignee]._id, users[spec.assignee]);
    }
    for (const [authorIndex, body] of spec.comments ?? []) {
      await commentService.addComment(ticket._id, { body }, users[authorIndex]);
    }
    const admin = users[spec.assignee ?? 0];
    for (const status of STATUS_PATH[spec.status]) {
      await ticketService.updateStatus(ticket._id, status, admin);
    }

    const createdAt = new Date(Date.now() - spec.daysAgo * 24 * 3600 * 1000 - 3600 * 1000);
    const backdated = { createdAt };
    if (spec.status === 'resolved' || spec.status === 'closed') {
      backdated.resolvedAt = new Date(createdAt.getTime() + (6 + spec.daysAgo * 3) * 3600 * 1000);
    }
    await Ticket.collection.updateOne({ _id: ticket._id }, { $set: backdated });
  }

  await eventBus.flush();
  console.log(`Seeded ${users.length} users and ${DEMO_TICKETS.length} tickets`);
  console.table(DEMO_USERS.map(({ email, password, role }) => ({ email, password, role })));
  await disconnectDatabase();
}

seed().catch(async (error) => {
  console.error(error);
  await disconnectDatabase();
  process.exit(1);
});
