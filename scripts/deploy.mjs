#!/usr/bin/env node
/**
 * Despliegue local en Docker: staging (5001) y producción (5000).
 *
 * Uso:
 *   node scripts/deploy.mjs staging
 *   node scripts/deploy.mjs prod
 *   node scripts/deploy.mjs rollback
 *   node scripts/deploy.mjs down
 *
 * Antes de desplegar en producción se guarda la imagen anterior como
 * `app:prod-previous`; el rollback la restaura. Así el despliegue puede fallar
 * un smoke test y volver a la versión que funcionaba.
 */
import { spawnSync } from "node:child_process";

const ESTADOS = {
  staging: { proyecto: "app-staging", env: ".env.staging", imagen: "app:staging" },
  prod: { proyecto: "app-prod", env: ".env.prod", imagen: "app:prod" },
};

function ejecutar(comando, args) {
  const resultado = spawnSync(comando, args, { stdio: "inherit" });
  if (resultado.error) {
    console.error(`No se pudo ejecutar ${comando}: ${resultado.error.message}`);
    process.exit(1);
  }
  if (resultado.status !== 0) process.exit(resultado.status ?? 1);
}

function existeImagen(imagen) {
  return spawnSync("docker", ["image", "inspect", imagen], { stdio: "ignore" }).status === 0;
}

function compose(estado, accion) {
  ejecutar("docker", [
    "compose",
    "-p",
    estado.proyecto,
    "--env-file",
    estado.env,
    ...accion,
  ]);
}

const accion = process.argv[2];
if (!accion) {
  console.error("Uso: node scripts/deploy.mjs <staging|prod|rollback|down>");
  process.exit(2);
}

if (accion === "staging") {
  const estado = ESTADOS.staging;
  ejecutar("docker", ["build", "-t", estado.imagen, "."]);
  compose(estado, ["up", "-d", "--force-recreate"]);
  console.log("staging desplegado en http://localhost:5001");
} else if (accion === "prod") {
  const estado = ESTADOS.prod;
  if (existeImagen(estado.imagen)) {
    ejecutar("docker", ["tag", estado.imagen, "app:prod-previous"]);
  }
  ejecutar("docker", ["tag", ESTADOS.staging.imagen, estado.imagen]);
  compose(estado, ["up", "-d", "--force-recreate"]);
  console.log("producción desplegada en http://localhost:5000");
} else if (accion === "rollback") {
  const estado = ESTADOS.prod;
  if (existeImagen("app:prod-previous")) {
    ejecutar("docker", ["tag", "app:prod-previous", estado.imagen]);
    compose(estado, ["up", "-d", "--force-recreate"]);
    console.log("rollback: versión anterior restaurada en http://localhost:5000");
  } else {
    console.error("rollback: no hay versión anterior; se detiene producción");
    compose(estado, ["down"]);
  }
} else if (accion === "down") {
  compose(ESTADOS.staging, ["down"]);
  compose(ESTADOS.prod, ["down"]);
  console.log("staging y producción detenidos");
} else {
  console.error(`Acción desconocida: ${accion}`);
  process.exit(2);
}
