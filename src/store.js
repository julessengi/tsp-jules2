import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { defaults } from './domain.js';

export function createStore(directory) {
  const file = path.join(directory, 'tsp-data.json');
  let state = defaults();
  let queue = Promise.resolve();
  async function init() {
    await mkdir(directory, { recursive: true });
    try {
      const loaded = JSON.parse(await readFile(file, 'utf8'));
      if (loaded.version !== 1 || !Array.isArray(loaded.observations) || !Array.isArray(loaded.trades)) {
        throw new Error('Format de données incompatible');
      }
      state = { ...defaults(), ...loaded, settings: { ...defaults().settings, ...loaded.settings } };
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      await persist();
    }
  }
  async function persist() {
    const tmp = file + '.tmp';
    await writeFile(tmp, JSON.stringify(state, null, 2), { mode: 0o600 });
    await rename(tmp, file);
  }
  function snapshot() { return structuredClone(state); }
  function mutate(fn) {
    const task = queue.then(async () => {
      const next = structuredClone(state);
      const value = fn(next);
      const tmp = file + '.tmp';
      await writeFile(tmp, JSON.stringify(next, null, 2), { mode: 0o600 });
      await rename(tmp, file);
      state = next;
      return value;
    });
    queue = task.catch(() => {});
    return task;
  }
  return { init, snapshot, mutate, file };
}
