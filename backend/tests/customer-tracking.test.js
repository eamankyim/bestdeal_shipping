const test = require('node:test');
const assert = require('node:assert/strict');
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
const express = require('express');
const { customerTrackingOn } = require('../src/utils/features');
const { CUSTOMER_MESSAGES, render, withoutTrackingLink } = require('../src/services/customerMessageService');
const trackingRoutes = require('../src/routes/trackingRoutes');

const withSetting = async (value, run) => {
  const before = process.env.CUSTOMER_TRACKING;
  if (value === undefined) delete process.env.CUSTOMER_TRACKING;
  else process.env.CUSTOMER_TRACKING = value;
  try {
    return await run();
  } finally {
    if (before === undefined) delete process.env.CUSTOMER_TRACKING;
    else process.env.CUSTOMER_TRACKING = before;
  }
};

test('customer tracking is off unless the server setting says on', async () => {
  await withSetting(undefined, () => assert.equal(customerTrackingOn(), false));
  await withSetting('', () => assert.equal(customerTrackingOn(), false));
  await withSetting('off', () => assert.equal(customerTrackingOn(), false));
  await withSetting('on', () => assert.equal(customerTrackingOn(), true));
  await withSetting(' ON ', () => assert.equal(customerTrackingOn(), true));
  await withSetting('true', () => assert.equal(customerTrackingOn(), true));
});

test('the tracking link and the words leading into it are left out of the standard messages', () => {
  const booked = CUSTOMER_MESSAGES.find((message) => message.key === 'pending_collection');
  const shipped = CUSTOMER_MESSAGES.find((message) => message.key === 'shipped');
  assert.equal(
    withoutTrackingLink(booked.smsBody),
    'Hi {{customerName}}, your shipment {{trackingId}} is booked. - {{companyName}}',
  );
  assert.equal(
    withoutTrackingLink(shipped.smsBody),
    'Hi {{customerName}}, your shipment {{trackingId}} has been shipped. - {{companyName}}',
  );
  assert.equal(
    withoutTrackingLink(booked.body),
    'Hello {{customerName}},\n\nYour shipment has been booked. Your tracking ID is {{trackingId}}.\n\nThank you,\n{{companyName}}',
  );
  for (const message of CUSTOMER_MESSAGES) {
    for (const text of [message.subject, message.body, message.smsBody]) {
      assert.doesNotMatch(withoutTrackingLink(text), /trackingLink|Track it/i, message.key);
    }
  }
});

test('messages without a tracking link are not changed', () => {
  const text = 'Hi {{customerName}},\n\n  Your parcel {{trackingId}} is on its way.  ';
  assert.equal(withoutTrackingLink(text), text);
});

test('customers get the tracking link only when customer tracking is on', async () => {
  const values = { customerName: 'Ama', trackingId: 'SHIP-1', trackingLink: 'https://example.com/track', companyName: 'BestDeal' };
  const template = 'Hi {{customerName}}, your shipment {{trackingId}} is booked. Track it at {{trackingLink}} - {{companyName}}';
  await withSetting(undefined, () => assert.equal(render(template, values), 'Hi Ama, your shipment SHIP-1 is booked. - BestDeal'));
  await withSetting('on', () => assert.equal(render(template, values), 'Hi Ama, your shipment SHIP-1 is booked. Track it at https://example.com/track - BestDeal'));
});

test('while customer tracking is off, looking a parcel up needs a staff sign-in', async () => {
  const app = express();
  app.use('/api/tracking', trackingRoutes);
  const server = app.listen(0);
  try {
    const { port } = server.address();
    await withSetting(undefined, async () => {
      const response = await fetch(`http://127.0.0.1:${port}/api/tracking/SHIP-20261201-ZOROG`);
      assert.equal(response.status, 401);
    });
  } finally {
    server.close();
  }
});
