'use strict';

const test = require('node:test');
const assert = require('node:assert');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return {
    id: 7,
    sku: 'SKU-7',
    name: 'Test product',
    hsn: '1006',
    price: 10,
    stock: stock,
    reserved: reserved
  };
}

function routeLineItem(productRecord, qty) {
  // Match the line-item object constructed by routes/orders.js.
  return {
    id: productRecord.id,
    sku: productRecord.sku,
    name: productRecord.name,
    hsn: productRecord.hsn,
    price: productRecord.price,
    qty: qty
  };
}

test('FIXED BEHAVIOUR: check allows buying exactly one remaining sellable unit', function () {
  const p = product(1, 0);
  assert.deepStrictEqual(inventory.check([p], [routeLineItem(p, 1)]), { ok: true });
});

test('CURRENT BEHAVIOUR: check rejects a quantity above one sellable unit', function () {
  const p = product(1, 0);
  assert.strictEqual(inventory.check([p], [routeLineItem(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: check allows a zero quantity when one unit is sellable', function () {
  const p = product(1, 0);
  assert.deepStrictEqual(inventory.check([p], [routeLineItem(p, 0)]), { ok: true });
});

test('FIXED BEHAVIOUR: check allows the one unreserved unit from stock 4 with reserved 3', function () {
  const p = product(4, 3);
  assert.strictEqual(inventory.getSellableStock(p), 1);
  assert.deepStrictEqual(inventory.check([p], [routeLineItem(p, 1)]), { ok: true });
});

test('FIXED BEHAVIOUR: cancelling a pending order restores stock and preserves reserved', function () {
  const p = product(6, 2);
  const items = [routeLineItem(p, 2)];
  const db = {
    products: [p],
    orders: [{
      id: 42,
      status: 'pending',
      paymentMode: 'cash',
      customerId: null,
      total: 20,
      items: items
    }]
  };

  const beforeOrder = { stock: p.stock, reserved: p.reserved };
  inventory.reserve(db.products, items);
  const afterReserve = { stock: p.stock, reserved: p.reserved };
  const result = orders.cancel(db, 42, 'characterization');
  const afterCancel = { stock: p.stock, reserved: p.reserved };

  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.order.status, 'cancelled');
  assert.deepStrictEqual({ beforeOrder, afterReserve, afterCancel }, {
    beforeOrder: { stock: 6, reserved: 2 },
    afterReserve: { stock: 4, reserved: 2 },
    afterCancel: { stock: 6, reserved: 2 }
  });
});

test('CORRECT BEHAVIOUR: permits exactly the remaining sellable quantity and rejects more', function () {
  const p = product(1, 0);
  assert.deepStrictEqual(inventory.check([p], [routeLineItem(p, 1)]), { ok: true });
  assert.strictEqual(inventory.check([p], [routeLineItem(p, 2)]).ok, false);
});

test('CORRECT BEHAVIOUR: cancellation restores reserved sale stock exactly once', function () {
  const p = product(6, 2);
  const items = [routeLineItem(p, 2)];
  const db = {
    products: [p],
    orders: [{
      id: 43,
      status: 'pending',
      paymentMode: 'cash',
      customerId: null,
      total: 20,
      items: items
    }]
  };

  inventory.reserve(db.products, items);
  const afterReserve = { stock: p.stock, reserved: p.reserved };
  const firstCancel = orders.cancel(db, 43, 'correct behaviour assertion');
  const afterFirstCancel = { stock: p.stock, reserved: p.reserved };
  const secondCancel = orders.cancel(db, 43, 'duplicate cancellation assertion');
  const afterSecondCancel = { stock: p.stock, reserved: p.reserved };

  assert.strictEqual(firstCancel.ok, true);
  assert.deepStrictEqual(afterReserve, { stock: 4, reserved: 2 });
  assert.deepStrictEqual(afterFirstCancel, { stock: 6, reserved: 2 });
  assert.strictEqual(secondCancel.ok, false);
  assert.deepStrictEqual(afterSecondCancel, afterFirstCancel);
});

test('FIXED BEHAVIOUR: check aggregates repeated product lines before checking stock', function () {
  const p = product(3, 0);
  const repeatedLines = [routeLineItem(p, 2), routeLineItem(p, 2)];
  assert.strictEqual(inventory.check([p], repeatedLines).ok, false);
});

test('CORRECT BEHAVIOUR: repeated product lines cannot exceed sellable stock in total', function () {
  const p = product(3, 0);
  const repeatedLines = [routeLineItem(p, 2), routeLineItem(p, 2)];
  assert.strictEqual(inventory.check([p], repeatedLines).ok, false);
});

test('CORRECT BEHAVIOUR: DRY-001 can sell its last sellable unit', function () {
  const ghee = {
    id: 6,
    sku: 'DRY-001',
    name: 'A2 Gir Cow Ghee 500ml',
    hsn: '0405',
    price: 450,
    stock: 1,
    reserved: 0
  };
  const line = routeLineItem(ghee, 1);

  assert.strictEqual(inventory.getSellableStock(ghee), 1);
  assert.deepStrictEqual(inventory.check([ghee], [line]), { ok: true });
  inventory.reserve([ghee], [line]);
  assert.deepStrictEqual({ stock: ghee.stock, reserved: ghee.reserved }, { stock: 0, reserved: 0 });
});

test('CORRECT BEHAVIOUR: SPC-001 can sell exactly stock minus reserved units', function () {
  const chilli = {
    id: 11,
    sku: 'SPC-001',
    name: 'Byadgi Kashmiri Chilli Powder 500g',
    hsn: '0904',
    price: 220,
    stock: 4,
    reserved: 3
  };
  const oneUnit = routeLineItem(chilli, 1);

  assert.strictEqual(inventory.getSellableStock(chilli), 1);
  assert.deepStrictEqual(inventory.check([chilli], [oneUnit]), { ok: true });
  assert.strictEqual(inventory.check([chilli], [routeLineItem(chilli, 2)]).ok, false);
  inventory.reserve([chilli], [oneUnit]);
  assert.deepStrictEqual({ stock: chilli.stock, reserved: chilli.reserved }, { stock: 3, reserved: 3 });
});

test('CORRECT BEHAVIOUR: cancelling pending order #1007 restores its exact items once', function () {
  const ghee = {
    id: 6,
    sku: 'DRY-001',
    name: 'A2 Gir Cow Ghee 500ml',
    hsn: '0405',
    price: 450,
    stock: 3,
    reserved: 0
  };
  const oil = {
    id: 4,
    sku: 'OIL-001',
    name: 'Cold-Pressed Sunflower Oil 1L',
    hsn: '1512',
    price: 190,
    stock: 8,
    reserved: 4
  };
  const items = [routeLineItem(ghee, 2), routeLineItem(oil, 2)];
  const db = {
    products: [ghee, oil],
    customers: [{
      id: 4,
      name: 'Suresh Deshmukh',
      openingBalance: 1200,
      totalBilled: 1407,
      totalSettled: 1000,
      balance: 1607
    }],
    orders: [{
      id: 1007,
      status: 'pending',
      paymentMode: 'khata',
      customerId: 4,
      total: 1407,
      items: items
    }]
  };
  const beforeOrder = {
    ghee: { stock: ghee.stock, reserved: ghee.reserved },
    oil: { stock: oil.stock, reserved: oil.reserved }
  };

  inventory.reserve(db.products, items);
  const afterReserve = {
    ghee: { stock: ghee.stock, reserved: ghee.reserved },
    oil: { stock: oil.stock, reserved: oil.reserved }
  };
  const firstCancel = orders.cancel(db, 1007, 'inventory regression test');
  const afterCancel = {
    ghee: { stock: ghee.stock, reserved: ghee.reserved },
    oil: { stock: oil.stock, reserved: oil.reserved }
  };
  const secondCancel = orders.cancel(db, 1007, 'duplicate cancellation test');
  const afterSecondCancel = {
    ghee: { stock: ghee.stock, reserved: ghee.reserved },
    oil: { stock: oil.stock, reserved: oil.reserved }
  };

  assert.strictEqual(firstCancel.ok, true);
  assert.strictEqual(firstCancel.order.status, 'cancelled');
  assert.deepStrictEqual(beforeOrder, {
    ghee: { stock: 3, reserved: 0 },
    oil: { stock: 8, reserved: 4 }
  });
  assert.deepStrictEqual(afterReserve, {
    ghee: { stock: 1, reserved: 0 },
    oil: { stock: 6, reserved: 4 }
  });
  assert.deepStrictEqual(afterCancel, beforeOrder);
  assert.strictEqual(secondCancel.ok, false);
  assert.deepStrictEqual(afterSecondCancel, afterCancel);
});
