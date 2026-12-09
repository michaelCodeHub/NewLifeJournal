/**
 * Web only: print the report itself (QA F-09). expo-print's printToFileAsync on
 * web ignores the html, prints the app page and resolves undefined. Instead the
 * report goes into a hidden iframe and that frame is printed; the browser's
 * print dialog offers "Save as PDF". No pop-up, so pop-up blockers don't matter.
 * The frame is sandboxed with no `allow-scripts`, so nothing in the report can
 * run; `allow-same-origin` lets this page reach the frame to call print(), and
 * `allow-modals` lets print() open the dialog.
 *
 * Resolves true once the print dialog was opened, false if this browser can't
 * do it (no DOM, or the frame never loaded); the caller then tells the person
 * the PDF export is in the app. Never throws.
 */
/** Scripts can't run in the print frame; the parent can still print it. */
export const PRINT_FRAME_SANDBOX = 'allow-same-origin allow-modals';

export function printReportOnWeb(html: string, title: string, timeoutMs = 5000): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      if (typeof document === 'undefined') return resolve(false);
      const frame = document.createElement('iframe');
      frame.setAttribute('aria-hidden', 'true');
      frame.setAttribute('sandbox', PRINT_FRAME_SANDBOX);
      frame.title = title;
      Object.assign(frame.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' });
      let done = false;
      const finish = (ok: boolean) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        // Remove after the dialog closes (print() blocks in most browsers; delay for the rest).
        setTimeout(() => frame.remove(), 60_000);
        resolve(ok);
      };
      const timer = setTimeout(() => finish(false), timeoutMs);
      frame.onload = () => {
        try {
          const win = frame.contentWindow;
          if (!win) return finish(false);
          win.document.title = title; // becomes the suggested PDF file name
          win.focus();
          win.print();
          finish(true);
        } catch {
          finish(false);
        }
      };
      frame.srcdoc = html;
      document.body.appendChild(frame);
    } catch {
      resolve(false);
    }
  });
}
