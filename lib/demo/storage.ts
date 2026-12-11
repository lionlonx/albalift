import { stateSchema, type State, type Command } from "./schema";
import { seed } from "./seed";
import { applyCommand } from "./engine";
const DATABASE = "albalift-demo-v2";
let connection: Promise<IDBDatabase> | undefined;
function db() {
  return (connection ??= new Promise((resolve, reject) => {
    const r = indexedDB.open(DATABASE, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("app");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  }));
}
export async function loadState(): Promise<State> {
  const conn = await db();
  return new Promise((resolve, reject) => {
    const tx = conn.transaction("app", "readwrite");
    const store = tx.objectStore("app");
    const r = store.get("state");
    let state: State;
    r.onsuccess = () => {
      try {
        state = r.result ? stateSchema.parse(r.result) : seed();
        if (!r.result) store.put(state, "state");
      } catch (e) {
        reject(e);
        tx.abort();
      }
    };
    tx.oncomplete = () => resolve(state);
    tx.onerror = () => reject(tx.error);
  });
}
export async function transact(
  expected: number,
  command: Command,
  actor: string,
): Promise<State> {
  return write(expected, (s) => applyCommand(s, command, actor));
}
async function write(expected: number, fn: (s: State) => State) {
  const conn = await db();
  return new Promise<State>((resolve, reject) => {
    const tx = conn.transaction("app", "readwrite");
    const store = tx.objectStore("app");
    let result: State;
    const r = store.get("state");
    r.onsuccess = () => {
      try {
        const current = stateSchema.parse(r.result);
        if (current.revision !== expected)
          throw Error(
            "Otra pestaña guardó cambios. Se actualizó la vista: revisa y vuelve a intentarlo.",
          );
        result = fn(current);
        store.put(result, "state");
      } catch (e) {
        reject(e);
        tx.abort();
      }
    };
    tx.oncomplete = () => {
      const channel =
        typeof BroadcastChannel === "undefined"
          ? null
          : new BroadcastChannel(DATABASE);
      channel?.postMessage("changed");
      channel?.close();
      resolve(result);
    };
    tx.onerror = () =>
      reject(
        tx.error ??
          Error("No se pudo guardar. Revisa el espacio del navegador."),
      );
  });
}
export async function replaceState(expected: number, next: State) {
  return write(expected, (s) => ({
    ...stateSchema.parse(next),
    revision: s.revision + 1,
  }));
}
export function listen(onChange: () => void) {
  if (typeof BroadcastChannel === "undefined") return () => {};
  const channel = new BroadcastChannel(DATABASE);
  channel.onmessage = onChange;
  return () => channel.close();
}
