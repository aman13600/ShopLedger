'use strict';

const test = require('node:test');
const assert = require('node:assert');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');

test('orders.list puts #1008 ahead of older #1004 and #1001', function () {
  const db = {
    orders: [
      { id: 1001, date: '28/12/2021' },
      { id: 1004, date: '30/01/2022' },
      { id: 1008, date: '15/03/2022' },
      { id: 1003, date: '14/01/2022' }
    ]
  };

  assert.deepStrictEqual(orders.list(db, {}).map(function (order) {
    return order.id;
  }), [1008, 1004, 1003, 1001]);
});

test('orders.list applies inclusive ISO date range across month and year boundaries', function () {
  const db = {
    orders: [
      { id: 1001, date: '28/12/2021' },
      { id: 1004, date: '30/01/2022' },
      { id: 1008, date: '15/03/2022' },
      { id: 1009, date: '31/03/2022' },
      { id: 1010, date: '01/04/2022' }
    ]
  };

  assert.deepStrictEqual(orders.list(db, { from: '2022-01-30', to: '2022-03-31' }).map(function (order) {
    return order.id;
  }), [1009, 1008, 1004]);
});

test('ledger.recordSettlement adds ₹500 numerically to Meera Joshi’s ₹1,200 settled', function () {
  const db = {
    nextSettlementId: 505,
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: []
  };

  const result = ledger.recordSettlement(db, 1, '500', 'upi', 'Regression test');

  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.customer.totalSettled, 1700);
  assert.strictEqual(result.customer.balance, 732.01);
  assert.strictEqual(result.settlement.amount, 500);
  assert.strictEqual(db.settlements.length, 1);
  assert.strictEqual(db.settlements[0].amount, 500);
});
