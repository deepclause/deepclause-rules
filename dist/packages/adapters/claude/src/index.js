import { handleNative, fixtureVersions } from '../../native.js';
export const testedFixtureVersion = fixtureVersions.claude;
export const handleClaude = (engine, raw, version = testedFixtureVersion) => handleNative(engine, 'claude', version, raw);
//# sourceMappingURL=index.js.map