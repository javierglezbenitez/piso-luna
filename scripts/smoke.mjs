#!/usr/bin/env node
/**
 * Smoke test local: espera a que la app responda y comprueba /health.
 * Uso: node scripts/smoke.mjs http://localhost:5001
 */
const url = (process.argv[2] ?? "http://localhost:5000").replace(/\/+$/, "");
const limite = Date.now() + 30_000;

const dormir = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function comprobar() {
  const respuesta = await fetch(`${url}/health`);
  if (!respuesta.ok) {
    throw new Error(`/health respondió ${respuesta.status}`);
  }
  const cuerpo = await respuesta.json();
  if (cuerpo?.status !== "ok") {
    throw new Error(`/health no está sano: ${JSON.stringify(cuerpo)}`);
  }
}

let ultimoError = "sin respuesta";
while (Date.now() < limite) {
  try {
    await comprobar();
    console.log(`smoke OK: ${url}`);
    process.exit(0);
  } catch (error) {
    ultimoError = error instanceof Error ? error.message : String(error);
    await dormir(1_000);
  }
}

console.error(`smoke FALLIDO: ${url} (${ultimoError})`);
process.exit(1);
