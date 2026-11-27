import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach } from 'vitest';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { eventBus, registerEventListeners } from '../src/events/index.js';

beforeAll(async () => {
  await connectDatabase(process.env.MONGODB_URI);
  await mongoose.connection.db.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((model) => model.syncIndexes()));
  registerEventListeners();
});

beforeEach(async () => {
  await eventBus.flush();
  await Promise.all(
    Object.values(mongoose.connection.collections).map((collection) => collection.deleteMany({})),
  );
});

afterAll(async () => {
  await eventBus.flush();
  await mongoose.connection.db.dropDatabase();
  await disconnectDatabase();
});
