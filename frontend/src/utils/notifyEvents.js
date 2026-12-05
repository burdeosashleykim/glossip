// Lets the sidebar badge refresh right away when a notification is read.
export const NOTIFICATIONS_CHANGED = 'glossip:notifications-changed';
export const notificationsChanged = () => window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));