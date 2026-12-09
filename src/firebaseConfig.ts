// Firebase web app config for the questdrop-5ff07 project.
// These values are not secret (security comes from firestore.rules), but keep the repo private anyway.
export const firebaseConfig = {
  apiKey: 'AIzaSyAokGVKMfJDtVamUuVk_Vi_dzRtX8ooMwQ',
  authDomain: 'questdrop-5ff07.firebaseapp.com',
  projectId: 'questdrop-5ff07',
  storageBucket: 'questdrop-5ff07.firebasestorage.app',
  messagingSenderId: '722385508922',
  appId: '1:722385508922:web:44345805f91ae98b71f303',
};

export const isConfigured = !firebaseConfig.apiKey.startsWith('PASTE');
