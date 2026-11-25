// Run on MongoDB primary to enforce append-only (insert + find) on commission_transactions
db = db.getSiblingDB('accountantcareer');

db.createRole({
  role: 'commissionTxAppendOnly',
  privileges: [
    {
      resource: { db: 'accountantcareer', collection: 'commission_transactions' },
      actions: ['insert', 'find'],
    },
    {
      resource: { db: 'accountantcareer', collection: 'ledger_entries' },
      actions: ['insert', 'find'],
    },
  ],
  roles: [],
});
