import { handleNative, fixtureVersions } from '../../native.js';
export const testedFixtureVersion = fixtureVersions.codex;
export const handleCodex = (engine, raw, version = testedFixtureVersion) => handleNative(engine, 'codex', version, raw);
//# sourceMappingURL=index.js.map