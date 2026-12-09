import { printReportOnWeb } from '../../utils/printWeb';

/** A tiny fake DOM: appending the frame "loads" it on the next tick. */
function fakeDocument(opts: { load?: boolean; print?: () => void } = {}) {
  const print = jest.fn(opts.print);
  const frameDoc = { title: '' };
  const frame: any = {
    style: {},
    setAttribute: jest.fn(),
    remove: jest.fn(),
    contentWindow: { document: frameDoc, focus: jest.fn(), print },
  };
  const doc = {
    createElement: jest.fn(() => frame),
    body: {
      appendChild: jest.fn(() => {
        if (opts.load !== false) setTimeout(() => frame.onload?.(), 0);
      }),
    },
  };
  (global as any).document = doc;
  return { frame, frameDoc, print };
}

afterEach(() => {
  delete (global as any).document;
  jest.useRealTimers();
});

describe('printReportOnWeb (QA F-09)', () => {
  it('prints the report html in a hidden frame, titled for the PDF name', async () => {
    const { frame, frameDoc, print } = fakeDocument();
    await expect(printReportOnWeb('<h1>Report</h1>', 'Bloom & Bump report')).resolves.toBe(true);
    expect(frame.srcdoc).toBe('<h1>Report</h1>');
    expect(frame.style).toMatchObject({ width: '0', height: '0' });
    expect(frameDoc.title).toBe('Bloom & Bump report');
    expect(print).toHaveBeenCalledTimes(1);
    // Sandboxed before it loads: no scripts, but printable (EM hardening).
    expect(frame.setAttribute).toHaveBeenCalledWith('sandbox', 'allow-same-origin allow-modals');
    expect(frame.setAttribute.mock.calls.find(([k]: [string]) => k === 'sandbox')[1]).not.toMatch(/allow-scripts/);
  });

  it('resolves false without a DOM', async () => {
    await expect(printReportOnWeb('<p/>', 't')).resolves.toBe(false);
  });

  it('resolves false when print throws', async () => {
    fakeDocument({ print: () => { throw new Error('blocked'); } });
    await expect(printReportOnWeb('<p/>', 't')).resolves.toBe(false);
  });

  it('resolves false when the frame never loads', async () => {
    fakeDocument({ load: false });
    await expect(printReportOnWeb('<p/>', 't', 20)).resolves.toBe(false);
  });
});
