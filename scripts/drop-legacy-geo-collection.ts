/**
 * Elimina la colección `geo_tracking_logs`, que ya no usa ningún código.
 *
 *   pnpm geo:drop-legacy             # dry-run: informa si existe y cuántos documentos tiene
 *   pnpm geo:drop-legacy --confirm   # la elimina
 *
 * Usa `MONGODB_URI` de la configuración del repo (entorno o `.env`). Irreversible: revisar
 * primero la salida del dry-run.
 */
import { ConfigModule } from '@nestjs/config';
import { MongoClient } from 'mongodb';
import { APP_CONFIG } from '../src/core/config/config-loader';

const LEGACY_COLLECTION = 'geo_tracking_logs';

async function main(): Promise<void> {
  const confirm = process.argv.includes('--confirm');
  void ConfigModule.forRoot();
  const uri = APP_CONFIG().database.mongodbUri;
  if (!uri) throw new Error('MONGODB_URI no está definida');

  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  try {
    await client.connect();
    const db = client.db();
    const found = await db
      .listCollections({ name: LEGACY_COLLECTION })
      .toArray();
    if (found.length === 0) {
      console.log(`${db.databaseName}.${LEGACY_COLLECTION}: no existe.`);
      return;
    }
    const total = await db.collection(LEGACY_COLLECTION).countDocuments();
    console.log(
      `${db.databaseName}.${LEGACY_COLLECTION}: ${total} documentos.`,
    );
    if (!confirm) {
      console.log('Dry-run: no se borró nada. Repetir con --confirm.');
      return;
    }
    await db.collection(LEGACY_COLLECTION).drop();
    console.log('Colección eliminada.');
  } finally {
    await client.close();
  }
}

main().catch((error: unknown) => {
  // Sin el mensaje: podría repetir la URI.
  console.error(
    `Error: ${error instanceof Error ? error.name : 'desconocido'}`,
  );
  process.exitCode = 1;
});
