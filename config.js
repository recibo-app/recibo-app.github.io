// Public values only. The publishable key is meant for browsers; access is enforced in the database.
window.RECIBO = {
  url: 'https://qieigwblsbqeafsvaoyp.supabase.co',
  key: 'sb_publishable_hJzrED1UX3khTATKOB-tAw_JC3PgNqG',
  emailCode: false, // turn on once custom SMTP and the code email template are set
  sendMail: false, // turn on once sending works. Until then nothing on the screens promises an email to a client
  keepTestPdfs: false, // true keeps the PDFs of test documents too, for a rehearsal. Real documents are always kept
  beta: true, // the beta accepts only the test user
};
