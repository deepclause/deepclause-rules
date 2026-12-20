import { handleNative, fixtureVersions } from '../../native.js';
import type { Engine } from '../../../engine/src/index.js';
export const testedFixtureVersion = fixtureVersions.claude;
export const handleClaude = (engine: Engine, raw: unknown, version = testedFixtureVersion) => handleNative(engine, 'claude', version, raw);
