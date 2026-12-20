import { type ExtensionAPI, type ExtensionContext } from '@earendil-works/pi-coding-agent';
import { Engine } from '../../../engine/src/index.js';
import { type AuthoringDependencies } from './authoring.js';
export default function rulesExtension(pi: ExtensionAPI, dependencies?: AuthoringDependencies & {
    engineFactory?: (ctx: ExtensionContext) => Engine;
}): void;
