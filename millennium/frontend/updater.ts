import nacl from 'tweetnacl';
import {
	UPDATE_CHECK_DELAY_MS,
	UPDATE_CHECK_INTERVAL_MS,
	UPDATE_MANIFEST_URL,
	UPDATE_PUBLIC_KEY,
	availableUpdate,
	base64ToBytes,
	bytesToHex,
	type UpdateFile,
} from '../../shared/updates';
import { VERSION } from '../../shared/version';

type Listener = (update: UpdateFile | null) => void;

let current: UpdateFile | null = null;
let started = false;
const listeners = new Set<Listener>();

async function check() {
	try {
		const manifest: unknown = await backend.fetch_text(UPDATE_MANIFEST_URL);
		const raw = typeof manifest === 'string' ? JSON.parse(manifest) : manifest;
		current = raw ? availableUpdate(raw, 'millennium', VERSION) : null;
	} catch (err) {
		console.warn('[download-all] Update check failed', err);
	}
	listeners.forEach((listener) => listener(current));
}

export function subscribeUpdate(listener: Listener): () => void {
	listeners.add(listener);
	listener(current);
	if (!started) {
		started = true;
		setTimeout(check, UPDATE_CHECK_DELAY_MS);
		setInterval(check, UPDATE_CHECK_INTERVAL_MS);
	}
	return () => listeners.delete(listener);
}

/** Downloads the new plugin through the Lua backend, verifies its signature, installs it and restarts Steam. */
export async function installUpdate(update: UpdateFile): Promise<void> {
	const encoded: unknown = await backend.fetch_text(update.url);
	if (typeof encoded !== 'string') throw new Error('download failed');
	const bytes = base64ToBytes(encoded.trim());
	if (!nacl.sign.detached.verify(bytes, base64ToBytes(update.signature), base64ToBytes(UPDATE_PUBLIC_KEY))) {
		throw new Error('signature check failed');
	}
	if (!(await backend.install_update(bytesToHex(bytes)))) throw new Error('install failed');
	SteamClient.User.StartRestart(false);
}
