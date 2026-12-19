import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const makeStore = (scheduled: number[], unqueued: number[] = []) => ({
	m_DownloadItems: new Map(),
	ScheduledTransfers: scheduled.map((appid) => ({ appid })),
	UnqueuedTransfers: unqueued.map((appid) => ({ appid })),
	CurrentViewingRemoteClientID: '0',
	RegisterForDownloadItemsUpdate(cb: (changed: boolean) => void) {
		cb(true);
		return { Unregister() {} };
	},
});

describe('downloads store', () => {
	beforeEach(() => {
		vi.resetModules();
		vi.spyOn(console, 'log').mockImplementation(() => {});
		vi.spyOn(console, 'error').mockImplementation(() => {});
	});
	afterEach(() => {
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	it('reads the global store when nothing is exported', async () => {
		vi.stubGlobal('downloadsStore', makeStore([10], [20]));
		const { configureDownloads, subscribePending } = await import('./downloads');
		configureDownloads(() => undefined);
		const listener = vi.fn();
		subscribePending(listener);
		expect(listener).toHaveBeenCalledWith([10, 20]);
	});

	it('falls back to exported modules', async () => {
		const exported = makeStore([30]);
		const { configureDownloads, getPendingAppIds } = await import('./downloads');
		configureDownloads((filter) => (filter(exported) ? exported : undefined));
		expect(getPendingAppIds()).toEqual([30]);
	});

	it('reports a missing store as unreadable, not up to date', async () => {
		const { configureDownloads, downloadLabel, subscribePending } = await import('./downloads');
		configureDownloads(() => undefined);
		const listener = vi.fn();
		subscribePending(listener);
		expect(listener).toHaveBeenCalledWith(null);
		expect(downloadLabel(null)).not.toBe(downloadLabel([]));
	});

	it('resumes every pending update with the client id', async () => {
		const ResumeAppUpdate = vi.fn();
		vi.stubGlobal('downloadsStore', makeStore([10], [20]));
		vi.stubGlobal('SteamClient', { Downloads: { ResumeAppUpdate, EnableAllDownloads: vi.fn() } });
		const { configureDownloads, downloadAll } = await import('./downloads');
		configureDownloads(() => undefined);
		expect(downloadAll()).toBe(2);
		expect(ResumeAppUpdate.mock.calls).toEqual([[10, '0'], [20, '0']]);
	});
});
