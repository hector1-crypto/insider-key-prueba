/* node --import ./demo/hook.mjs --test tests/ : runs the server tests on the demo database. */
import { registerHooks } from 'node:module';
const demo = new URL('./sqlite.mjs', import.meta.url).href;
registerHooks({ resolve: (name, ctx, next) => (name === 'node:sqlite' ? { url: demo, shortCircuit: true } : next(name, ctx)) });
