// Public values only. The publishable key is meant for browsers; access is enforced in the database.
window.RECIBO = {
  url: 'https://qieigwblsbqeafsvaoyp.supabase.co',
  key: 'sb_publishable_hJzrED1UX3khTATKOB-tAw_JC3PgNqG',
  emailCode: false, // turn on once custom SMTP and the code email template are set
  sendMail: true, // false hides every promise of an email to a client
  signed: false, // turn on once receipts carry an electronic signature, together with receipts_signed() in the database
  mailReminders: false, // turn on once automatic reminders are built
  keepTestPdfs: false, // true keeps the PDFs of test documents too, for a rehearsal. Real documents are always kept
  beta: true, // the beta accepts only the test user
};
