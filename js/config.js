/* Gymzaro — settings for Gymzaro online, the database that carries members' QR check-ins to their gym's phone.
   Fill in the two values from your Firebase project: Project settings → Your apps → Web app → firebaseConfig.
   They are safe to put here: they only say which project to use. What anyone may read or write is decided by
   the rules in firestore.rules. Never put a service account key or a password in this file.
   While the two values are empty, QR check-in stays switched off and the rest of Gymzaro works as before. */
(function () {
  'use strict';
  const CB = (window.CB = window.CB || {});
  // A page can set window.GYMZARO_CONFIG before this file loads (used by tests).
  const own = window.GYMZARO_CONFIG || {};
  CB.config = {
    firebase: Object.assign({ apiKey: 'AIzaSyAh3amQVTY_ZJ2yoFieOyAC2eXgypr9FMQ', projectId: 'gymzaro' }, own.firebase || {}),
    authUrl: own.authUrl || 'https://identitytoolkit.googleapis.com/v1',
    tokenUrl: own.tokenUrl || 'https://securetoken.googleapis.com/v1',
    dbUrl: own.dbUrl || 'https://firestore.googleapis.com/v1',
    /* The gyms' own Gymzaro plan (js/plan.js): trialDays free, then price a month, paid by UPI to upi. Gyms are
       reminded remindDays before their plan ends, and Gymzaro closes for a gym when its plan ends unpaid.
       While upi is empty the plan is switched off: no gym sees it, and no gym is ever closed.
       name is shown in the gym's UPI app when it pays. whatsapp (digits with the country code, like 919876543210)
       is where gyms can message Gymzaro about a payment. Both upi and whatsapp are shown to every gym.
       Gyms pay for 1, 3, 6 or 12 months at a time. deals are lower prices for paying ahead: { 6: 5499 } means
       ₹5,499 for 6 months instead of 6 × price. Any number of months without a deal costs price a month, and a deal
       that isn't lower than that is left out. If you change price, change deals to match. */
    billing: Object.assign({ upi: 'umeshdeora739@oksbi', name: 'Gymzaro', whatsapp: '', price: 999, deals: { 6: 5499, 12: 9999 }, trialDays: 7, remindDays: 2 }, own.billing || {}),
    /* Gymzaro's support email. The website shows it (in the footer under Help, and as the last question) so gym
       owners can write to you, and so do Gymzaro's bills to gyms (js/bill.js). Members' apps don't. Anyone can see it.
       Leave it empty ('') to hide it. */
    support: Object.assign({ email: 'gymzora@gmail.com' }, own.support || {}),
  };
})();
