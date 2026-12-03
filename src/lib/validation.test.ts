import assert from 'node:assert/strict';
import test from 'node:test';
import {
  confirmQuoteSchema,
  constantsSchema,
  createEmployeeSchema,
  createMakerSchema,
  createOrderSchema,
  createQuoteRequestSchema,
  sendInquiryMessageSchema,
  shopInquiryReplySchema,
  updateEmployeeSchema,
  updateInquiryThreadSchema,
  updateMakerSchema,
  updateOrderSchema,
} from './validation';

test('constantsSchema accepts valid positive daily rates and rejects negative rates', () => {
  const valid = constantsSchema.parse({
    gold_rate_per_tola: '160000',
    making_charge_per_piece: '1500',
    making_charge_per_tola: '4000',
  });
  assert.equal(valid.gold_rate_per_tola, 160000);

  assert.throws(() =>
    constantsSchema.parse({
      gold_rate_per_tola: -10,
      making_charge_per_piece: 1000,
      making_charge_per_tola: 2000,
    })
  );
});

test('createOrderSchema validates phone digits, items, and depreciation bounds', () => {
  const valid = createOrderSchema.parse({
    customer_name: 'Rama Devi',
    customer_phone: '98410-00001',
    items: [
      {
        item_name: 'Ring',
        quantity: 1,
        gold_tola: 0.5,
        purity: 22,
      },
    ],
    old_gold_entries: [
      {
        gold_tola: 0.25,
        purity: 20,
        depreciation_percentage: 20,
      },
    ],
    advance_amount: 10000,
  });

  assert.equal(valid.items.length, 1);
  assert.equal(valid.old_gold_entries[0].depreciation_percentage, 20);

  assert.throws(() =>
    createOrderSchema.parse({
      customer_name: 'Rama',
      customer_phone: '123',
      items: [{ item_name: 'Ring', quantity: 1, gold_tola: 0.5, purity: 22 }],
    })
  );

  assert.throws(() =>
    createOrderSchema.parse({
      customer_name: 'Rama',
      customer_phone: '9841000001',
      items: [{ item_name: 'Ring', quantity: 1, gold_tola: 0.5, purity: 22 }],
      old_gold_entries: [
        { gold_tola: 0.5, purity: 22, depreciation_percentage: 120 },
      ],
    })
  );
});

test('createQuoteRequestSchema accepts item specs without any pricing fields', () => {
  const valid = createQuoteRequestSchema.parse({
    items: [{ item_name: 'Ring', quantity: 1, gold_tola: 0.5, purity: 22 }],
    old_gold_entries: [{ gold_tola: 0.25, purity: 20 }],
  });

  assert.equal(valid.items.length, 1);
  assert.equal(valid.old_gold_entries.length, 1);
  assert.equal(
    'making_charge_per_piece' in valid.items[0],
    false
  );

  assert.throws(() =>
    createQuoteRequestSchema.parse({ items: [], old_gold_entries: [] })
  );
});

test('confirmQuoteSchema validates rate, per-item making charges, and depreciation bounds', () => {
  const valid = confirmQuoteSchema.parse({
    gold_rate_per_tola: 160000,
    items: [
      {
        id: 'abc123',
        making_charge_per_piece: 1500,
        making_charge_per_tola: 4000,
      },
    ],
    old_gold_entries: [{ id: 'def456', depreciation_percentage: 20 }],
    advance_amount: 10000,
  });

  assert.equal(valid.gold_rate_per_tola, 160000);
  assert.equal(valid.items[0].making_charge_per_piece, 1500);

  assert.throws(() =>
    confirmQuoteSchema.parse({
      gold_rate_per_tola: 0,
      items: [
        { id: 'abc123', making_charge_per_piece: 1500, making_charge_per_tola: 4000 },
      ],
    })
  );

  assert.throws(() =>
    confirmQuoteSchema.parse({
      gold_rate_per_tola: 160000,
      items: [
        { id: 'abc123', making_charge_per_piece: 1500, making_charge_per_tola: 4000 },
      ],
      old_gold_entries: [{ id: 'def456', depreciation_percentage: 150 }],
    })
  );
});

test('updateOrderSchema prevents specifying advance_amount and add_payment together', () => {
  assert.doesNotThrow(() =>
    updateOrderSchema.parse({ status: 'ready', add_payment: 5000 })
  );

  assert.throws(() =>
    updateOrderSchema.parse({ advance_amount: 5000, add_payment: 1000 })
  );
});

test('createMakerSchema and updateMakerSchema validate minimal maker fields', () => {
  const valid = createMakerSchema.parse({
    name: 'Ramesh Sunar',
    phone: '98410-00002',
  });
  assert.equal(valid.name, 'Ramesh Sunar');
  assert.equal(valid.address, '');

  assert.throws(() =>
    createMakerSchema.parse({ name: '', phone: '9841000002' })
  );
  assert.throws(() =>
    createMakerSchema.parse({ name: 'Ramesh', phone: '123' })
  );

  const updated = updateMakerSchema.parse({ address: 'New Road' });
  assert.equal(updated.address, 'New Road');
});

test('employee and inquiry schemas validate fields properly', () => {
  const emp = createEmployeeSchema.parse({
    name: 'Anjali Verma',
    phone: '98410-00010',
  });
  assert.equal(emp.name, 'Anjali Verma');
  assert.equal(emp.address, '');

  assert.throws(() =>
    createEmployeeSchema.parse({ name: 'Anjali', phone: '12' })
  );

  const empPatch = updateEmployeeSchema.parse({ is_active: false });
  assert.equal(empPatch.is_active, false);

  const msg = sendInquiryMessageSchema.parse({
    body: '  Is this 22K necklace available?  ',
    catalog_item_id: 'abc123',
  });
  assert.equal(msg.body, 'Is this 22K necklace available?');

  assert.throws(() => sendInquiryMessageSchema.parse({ body: '   ' }));
  assert.throws(() => shopInquiryReplySchema.parse({ body: '' }));

  const threadUpdate = updateInquiryThreadSchema.parse({ status: 'resolved' });
  assert.equal(threadUpdate.status, 'resolved');
});
