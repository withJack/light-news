import { initializeApp, getApps } from 'firebase/app'
import { getFirestore } from 'firebase/firestore'

let db: ReturnType<typeof getFirestore> | null = null

export function getDb(): ReturnType<typeof getFirestore> | null {
  if (db) return db

  // If required env vars are not present, don't attempt to initialize Firebase.
  // This allows the frontend to fall back to the local API during development.
  if (!process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) return null

  if (!getApps().length) {
    const config = {
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID
    }
    initializeApp(config)
  }
  db = getFirestore()
  return db
}
