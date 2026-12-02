// One throwaway world per eval run: the built server in --demo mode, with its
// own state file. Demo mode cans the weather and the parks, the geocoder is a
// local stand-in, and every other outbound URL points at a closed port, so a
// run is repeatable and nothing leaves the machine.

import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { connect, toAnthropicTools } from "./mcp-stdio.mjs";

const SERVER = fileURLToPath(new URL("../../dist/index.js", import.meta.url));
const NOWHERE = "http://127.0.0.1:1";
const EMPTY = { last_grass: null, rage_count: 0, location: null };

// Places the cases use that the server's own table does not hold.
const EXTRA_PLACES = { "rivadavia 6500": { label: "Flores", lat: -34.6287, lon: -58.4627 } };

const plain = (s) => s.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");

let geocoder = null;

/**
 * A stand-in for the geocoder, answering from the server's own neighborhood
 * table. The server only matches that table on a bare name, so "Palermo, Buenos
 * Aires" would otherwise fail offline and the model would be marked down for a
 * correct argument.
 */
function startGeocoder() {
  geocoder ??= (async () => {
    const { NEIGHBORHOODS } = await import(new URL("../../dist/lib/config.js", import.meta.url).href);
    const places = { ...NEIGHBORHOODS, ...EXTRA_PLACES };
    const http = createServer((req, res) => {
      const q = plain(new URL(req.url, NOWHERE).searchParams.get("q") ?? "");
      const key = Object.keys(places).find((name) => q.includes(name));
      const hit = key && places[key];
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify(hit ? [{ lat: String(hit.lat), lon: String(hit.lon), display_name: hit.label, address: { suburb: hit.label } }] : []));
    });
    await new Promise((resolve) => http.listen(0, "127.0.0.1", resolve));
    http.unref();
    return `http://127.0.0.1:${http.address().port}/search`;
  })();
  return geocoder;
}

/** A case's `state` in the shape the server keeps on disk. */
function seedState(seed) {
  return {
    last_grass:
      seed.last_grass_minutes_ago == null
        ? null
        : { timestamp: new Date(Date.now() - seed.last_grass_minutes_ago * 60_000).toISOString() },
    rage_count: seed.rage_count ?? 0,
    location: seed.location ?? null
  };
}

function read(path) {
  if (!existsSync(path)) return { ...EMPTY };
  return { ...EMPTY, ...JSON.parse(readFileSync(path, "utf8")) };
}

export async function openSandbox(seed) {
  if (!existsSync(SERVER)) throw new Error("dist/index.js is missing: run `npm run build` first");
  const statePath = join(tmpdir(), `grass-eval-${randomUUID()}.json`);
  if (seed && Object.keys(seed).length) writeFileSync(statePath, JSON.stringify(seedState(seed), null, 2));
  const stateBefore = read(statePath);
  let server;
  try {
    server = await connect(process.execPath, [SERVER, "--demo"], {
      env: {
        ...process.env,
        GRASS_STATE_FILE: statePath,
        GRASS_GEO_URL: `${NOWHERE}/geo`,
        GRASS_PARKS_URL: `${NOWHERE}/parks`,
        GRASS_GEOCODE_URL: await startGeocoder(),
        GRASS_WEATHER_URL: `${NOWHERE}/weather`
      }
    });
  } catch (e) {
    rmSync(statePath, { force: true });
    throw e;
  }
  return {
    tools: toAnthropicTools(server.tools),
    instructions: server.instructions,
    callTool: server.callTool,
    statePath,
    stateBefore,
    readState: () => read(statePath),
    async close() {
      await server.close();
      rmSync(statePath, { force: true });
    }
  };
}
