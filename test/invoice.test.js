'use strict';

const test = require('node:test');
const assert = require('node:assert');
const invoice = require('../lib/invoice');

const order = {
  id: 77,
  total: 957.6,
  coupon: 'SAVE10',
  items: [
    { id: 1, sku: 'RICE-1', name: 'Rice', hsn: '1006', price: 400, qty: 2 },
    { id: 2, sku: 'GHEE-1', name: 'Ghee', hsn: '0405', price: 200, qty: 1 }
  ]
};

test('invoice uses HSN GST and ledger coupon allocation', function () {
  const figures = invoice.computeInvoiceFigures(order);

  assert.deepStrictEqual({
    subtotal: figures.subtotal,
    discount: figures.discount,
    tax: figures.tax,
    cgst: figures.cgst,
    sgst: figures.sgst,
    total: figures.total
  }, {
    subtotal: 1000,
    discount: 100,
    tax: 57.6,
    cgst: 28.8,
    sgst: 28.8,
    total: 957.6
  });
  assert.deepStrictEqual(figures.rows.map(function (row) {
    return { gstPercent: row.gstPercent, line: row.line, lineTax: row.lineTax };
  }), [
    { gstPercent: 5, line: 800, lineTax: 36 },
    { gstPercent: 12, line: 200, lineTax: 21.6 }
  ]);
  assert.doesNotMatch(invoice.render(order), /Accountant Reconciliation Notice/);
});
