const fs = require('fs');
const path = require('node:path');

const db = require('../src/db');

const RAIZ = path.join(__dirname, '..');
const CARPETA_BACKUPS = path.join(RAIZ, 'backups');

function marcaDeTiempo() {
  const f = new Date();
  const dos = (n) => String(n).padStart(2, '0');
  return (
    `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())}` +
    `_${dos(f.getHours())}-${dos(f.getMinutes())}-${dos(f.getSeconds())}`
  );
}

async function main() {
  const carpeta = path.join(CARPETA_BACKUPS, marcaDeTiempo());
  fs.mkdirSync(carpeta, { recursive: true });

  const destino = path.join(carpeta, 'database.db');
  await db.backup(destino);
  console.log(`Base copiada a ${destino}`);

  const origenUploads = path.join(RAIZ, 'uploads');
  if (fs.existsSync(origenUploads)) {
    fs.cpSync(origenUploads, path.join(carpeta, 'uploads'), { recursive: true });
    console.log('Carpeta uploads copiada');
  }

  // Retención: conservar los últimos 30 backups
  const todas = fs
    .readdirSync(CARPETA_BACKUPS, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort()
    .reverse();

  for (const vieja of todas.slice(30)) {
    fs.rmSync(path.join(CARPETA_BACKUPS, vieja), { recursive: true, force: true });
    console.log(`Backup eliminado por retención: ${vieja}`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => {
    db.close();
  });
