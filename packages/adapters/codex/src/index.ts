import { handleNative, fixtureVersions } from '../../native.js';
import type { Engine } from '../../../engine/src/index.js';
export const testedFixtureVersion = fixtureVersions.codex;
export const handleCodex = (engine: Engine, raw: unknown, version = testedFixtureVersion) => handleNative(engine, 'codex', version, raw);
