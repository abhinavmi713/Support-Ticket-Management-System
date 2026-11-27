import { eventBus } from './eventBus.js';
import { registerActivityLogListener } from './listeners/activityLog.listener.js';
import { registerNotificationListener } from './listeners/notification.listener.js';

let registered = false;

export function registerEventListeners() {
  if (registered) return;
  registerActivityLogListener(eventBus);
  registerNotificationListener(eventBus);
  registered = true;
}

export { eventBus } from './eventBus.js';
export { EVENTS } from './eventTypes.js';
