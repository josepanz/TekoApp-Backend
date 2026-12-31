// Arranque del contenedor. Con `RUN_MIGRATIONS_ON_START=true` aplica las migraciones pendientes antes
// de levantar la app, para los hostings sin un paso de release propio (Render). Si fallan, el proceso
// sale con error y la versión nueva no llega a recibir tráfico.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

if (process.env.RUN_MIGRATIONS_ON_START === 'true') {
  const cli = require.resolve('prisma/build/index.js');
  const { status, error } = spawnSync(
    process.execPath,
    [cli, 'migrate', 'deploy'],
    {
      stdio: 'inherit',
    },
  );

  if (status !== 0) {
    console.error(
      `prisma migrate deploy falló: ${error?.message ?? `código ${status}`}`,
    );
    process.exit(status || 1);
  }
}

// En el mismo proceso: la app sigue siendo PID 1 y recibe las señales del orquestador.
require('./dist/main.js');
