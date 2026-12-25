import { describe, expect, it, vi } from 'vitest';
import { returnedOptionValues, runUploadAction } from '../src/lib/plugin-upload.js';

function setup(overrides = {}) {
	const file = { name: 'event.png', size: 100 };
	const call = vi.fn().mockResolvedValue({ success: true });
	return {
		action: { accept: 'image/png', maxFileBytes: 100, confirmOverwrite: true },
		options: { design: 'classic' },
		pickFile: vi.fn().mockResolvedValue(file),
		readFile: vi.fn().mockResolvedValue('encoded'),
		confirm: vi.fn().mockResolvedValue(true),
		call,
		...overrides
	};
}

describe('plugin upload actions', () => {
	it('checks size before reading and accepts the configured limit', async () => {
		const args = setup();
		expect(await runUploadAction(args)).toEqual({ success: true });
		expect(args.pickFile).toHaveBeenCalledWith('image/png');
		expect(args.call).toHaveBeenCalledWith(expect.objectContaining({
			design: 'classic', fileName: 'event.png', fileContent: 'encoded', overwrite: false
		}), ['file_exists']);
		const oversized = setup({ pickFile: vi.fn().mockResolvedValue({ name: 'large.png', size: 101 }) });
		await expect(runUploadAction(oversized)).rejects.toThrow('maximum 100 bytes');
		expect(oversized.readFile).not.toHaveBeenCalled();
		expect(oversized.call).not.toHaveBeenCalled();
	});

	it('retries the same bytes only after confirmation', async () => {
		const call = vi.fn().mockResolvedValueOnce({ success: false, error: 'file_exists' })
			.mockResolvedValueOnce({ success: true, optionValues: { logo: 'event.png' } });
		const args = setup({ call });
		expect(await runUploadAction(args)).toMatchObject({ success: true });
		expect(args.confirm).toHaveBeenCalledWith('event.png');
		expect(args.readFile).toHaveBeenCalledTimes(1);
		expect(call).toHaveBeenLastCalledWith(expect.objectContaining({ fileName: 'event.png', fileContent: 'encoded', overwrite: true }), []);
	});

	it('asks the question given by the server, when there is one', async () => {
		const args = setup({ call: vi.fn().mockResolvedValue({ success: false, error: 'file_exists', confirmMessage: 'Replace the logo?' }) });
		await runUploadAction(args);
		expect(args.confirm).toHaveBeenCalledWith('event.png', 'Replace the logo?');
	});

	it('does not retry after cancellation or a cancelled picker', async () => {
		const cancelled = setup({ call: vi.fn().mockResolvedValue({ success: false, error: 'file_exists' }), confirm: vi.fn().mockResolvedValue(false) });
		expect(await runUploadAction(cancelled)).toBeNull();
		expect(cancelled.call).toHaveBeenCalledTimes(1);
		const noFile = setup({ pickFile: vi.fn().mockResolvedValue(null) });
		expect(await runUploadAction(noFile)).toBeNull();
		expect(noFile.call).not.toHaveBeenCalled();
	});

	it('applies only declared values with the right types, including empty selections', () => {
		const options = [{ key: 'logo', type: 'select' }, { key: 'enabled', type: 'boolean' }, { key: 'count', type: 'number' }];
		expect(returnedOptionValues(options, { logo: '', enabled: false, count: 2, extra: 'ignored' }))
			.toEqual({ logo: '', enabled: false, count: 2 });
		expect(returnedOptionValues(options, { logo: 1, enabled: 'true', count: Infinity })).toEqual({});
	});
});
