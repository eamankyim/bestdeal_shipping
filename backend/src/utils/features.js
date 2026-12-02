// Parts of the app that are built but not switched on for everyone yet.
// Each one is read from the server's settings (/opt/bestdeal/.env on the server) and stays off
// unless it is set to "on". Change the setting, then restart the backend (see deploy/README.md).

const isOn = (value) => ['on', 'true', 'yes', '1'].includes(String(value || '').trim().toLowerCase());

/**
 * Customer tracking: the public tracking page (/track) and the tracking link in customer texts
 * and emails. While it is off, only signed-in staff can look a parcel up, and customer messages
 * leave the link out. Switch it on with CUSTOMER_TRACKING=on.
 */
const customerTrackingOn = () => isOn(process.env.CUSTOMER_TRACKING);

module.exports = { customerTrackingOn };
