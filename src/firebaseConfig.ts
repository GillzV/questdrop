// STEP 2 of the README: paste your Firebase web app config here.
// Firebase console → Project settings → Your apps → Web app → "SDK setup and configuration" → Config.
// These values are not secret (security comes from firestore.rules), but don't post them publicly anyway.
export const firebaseConfig = {
  apiKey: 'PASTE_API_KEY',
  authDomain: 'PASTE_PROJECT_ID.firebaseapp.com',
  projectId: 'PASTE_PROJECT_ID',
  storageBucket: 'PASTE_PROJECT_ID.firebasestorage.app',
  messagingSenderId: 'PASTE_SENDER_ID',
  appId: 'PASTE_APP_ID',
};

export const isConfigured = !firebaseConfig.apiKey.startsWith('PASTE');
