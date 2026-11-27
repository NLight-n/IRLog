export interface HmsPatientData {
  mrn?: string;
  patientName?: string;
  age?: string | number;
  gender?: string;
}

export function normalizeHmsSex(raw?: string): 'M' | 'F' | 'O' | '' {
  const v = (raw || '').trim().toLowerCase();
  if (v === 'm' || v === 'male') return 'M';
  if (v === 'f' || v === 'female') return 'F';
  if (v === 'o' || v === 'other') return 'O';
  return '';
}

/**
 * Requests patient demographics from the ClarityMDT-InstaHMS browser extension
 * via window.postMessage. Resolves to null if the extension is not installed
 * or if the lookup fails/times out.
 */
export function requestHmsLookup(mrn: string): Promise<HmsPatientData | null> {
  if (typeof window === 'undefined' || !mrn.trim()) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    const requestId = `hms_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const timeout = window.setTimeout(() => {
      window.removeEventListener('message', onMessage);
      resolve(null);
    }, 6000);

    function onMessage(event: MessageEvent) {
      if (event.source !== window || event.origin !== window.location.origin) {
        return;
      }
      if (
        event.data?.type !== 'IRLOG_HMS_LOOKUP_RESULT' ||
        event.data?.requestId !== requestId
      ) {
        return;
      }
      window.clearTimeout(timeout);
      window.removeEventListener('message', onMessage);
      resolve(event.data.ok ? (event.data.payload as HmsPatientData) : null);
    }

    window.addEventListener('message', onMessage);
    window.postMessage(
      { type: 'IRLOG_HMS_LOOKUP_REQUEST', requestId, mrn: mrn.trim() },
      window.location.origin
    );
  });
}

export function openPacsForMrn(mrn: string): void {
  if (typeof window === 'undefined' || !mrn.trim()) return;
  window.postMessage(
    { type: 'IRLOG_OPEN_PACS', mrn: mrn.trim() },
    window.location.origin
  );
}
