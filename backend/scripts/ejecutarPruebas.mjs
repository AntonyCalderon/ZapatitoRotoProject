import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

// Solo pruebas automatizadas; excluye scripts manuales que utilizan la BD local.
function buscarPruebas(directorio) {
  return readdirSync(directorio, { withFileTypes: true }).flatMap(entrada => {
    const ruta = join(directorio, entrada.name);
    return entrada.isDirectory() ? buscarPruebas(ruta) : entrada.name.endsWith('.test.js') ? [ruta] : [];
  });
}

const pruebas = buscarPruebas(fileURLToPath(new URL('../src/', import.meta.url))).sort();
const resultado = spawnSync(process.execPath, ['--test', ...pruebas], { stdio: 'inherit' });
if (resultado.error) console.error('No se pudo iniciar el verificador de pruebas.');
process.exitCode = resultado.status ?? 1;
