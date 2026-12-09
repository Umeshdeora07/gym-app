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
  };
})();
