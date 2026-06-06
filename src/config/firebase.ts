import * as admin from 'firebase-admin';

if (!admin.apps.length) {
  // Las variables FB_* están disponibles en todos los entornos:
  // - Local: cargadas desde .env por dotenv
  // - Desplegado: Firebase CLI carga el .env como runtime variables automáticamente
  const {
    FB_PROJECT_ID,
    FB_PRIVATE_KEY,
    FB_CLIENT_EMAIL,
  } = process.env;

  console.log('[firebase.ts] FB_PROJECT_ID:', FB_PROJECT_ID ?? 'UNDEFINED');
  console.log('[firebase.ts] FB_CLIENT_EMAIL:', FB_CLIENT_EMAIL ?? 'UNDEFINED');
  console.log('[firebase.ts] FB_PRIVATE_KEY present:', FB_PRIVATE_KEY ? 'YES' : 'NO');

  if (!FB_PROJECT_ID || !FB_PRIVATE_KEY || !FB_CLIENT_EMAIL) {
    throw new Error(
      'Faltan variables de entorno de Firebase. Revisa tu archivo .env (FB_PROJECT_ID, FB_PRIVATE_KEY, FB_CLIENT_EMAIL).'
    );
  }

  const serviceAccount = {
    projectId: FB_PROJECT_ID,
    privateKey: FB_PRIVATE_KEY.replace(/\\n/g, '\n'),
    clientEmail: FB_CLIENT_EMAIL,
  } satisfies admin.ServiceAccount;

  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

const db = admin.firestore();
// La base de datos fue creada como "default" (sin paréntesis), no como "(default)"
db.settings({ databaseId: 'default', preferRest: true, ignoreUndefinedProperties: true });

export { admin, db };
