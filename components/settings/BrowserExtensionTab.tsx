import React from 'react';
import { useRouter } from 'next/router';

export default function BrowserExtensionTab() {
  const router = useRouter();
  const basePath = router.basePath || '';

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold mb-1">InstaHMS &amp; PACS Browser Extension</h3>
        <p className="text-sm text-gray-600">
          Bridge patient demographics from InstaHMS into IRLog and ClarityMDT, and open Medsynapse PACS studies directly.
        </p>
      </div>

      {/* Firefox */}
      <div className="p-4 rounded-lg border border-gray-200 space-y-4">
        <div>
          <h4 className="font-semibold text-base">Firefox Extension (Recommended)</h4>
          <p className="text-xs text-gray-500">
            One-click installation for Mozilla Firefox (v0.1.4).
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <a
            href={`${basePath}/api/extensions/firefox`}
            className="btn btn-primary"
          >
            Install Firefox Extension
          </a>
          <a
            href={`${basePath}/downloads/clarity-hms-bridge.xpi`}
            download="clarity-hms-bridge-0.1.4.xpi"
            className="btn btn-secondary"
          >
            Download .xpi File
          </a>
        </div>

        <div className="p-3 rounded bg-gray-50 border border-gray-200 text-sm space-y-1">
          <p className="font-medium">How to use after installing:</p>
          <ol className="list-decimal list-inside space-y-1 text-gray-600 text-xs">
            <li>Open the Firefox Extensions (puzzle) icon and <strong>Pin to Toolbar</strong>.</li>
            <li>Open extension <strong>Options / Preferences</strong> to enable <em>Send to IRLog</em> and site permissions (<code>192.168.10.12</code>, <code>192.168.10.222</code>, <code>192.168.11.143</code>).</li>
            <li>In IRLog, leaving the Patient ID field automatically fetches from InstaHMS if not found locally.</li>
            <li>Use the <strong>PACS</strong> and <strong>EMR</strong> buttons in Procedure Log view mode and Worklist cards.</li>
          </ol>
        </div>
      </div>

      {/* Chrome / Edge */}
      <div className="p-4 rounded-lg border border-gray-200 space-y-4">
        <div>
          <h4 className="font-semibold text-base">Chrome / Edge Extension</h4>
          <p className="text-xs text-gray-500">
            Manual installation package for Google Chrome and Microsoft Edge.
          </p>
        </div>

        <div>
          <a
            href={`${basePath}/downloads/clarity-hms-bridge-chrome.zip`}
            download="clarity-hms-bridge-chrome.zip"
            className="btn btn-secondary"
          >
            Download Chrome Extension (.zip)
          </a>
        </div>

        <div className="p-3 rounded bg-gray-50 border border-gray-200 text-sm space-y-1">
          <p className="font-medium">How to install manually in Chrome / Edge:</p>
          <ol className="list-decimal list-inside space-y-1 text-gray-600 text-xs">
            <li>Download and extract <code>clarity-hms-bridge-chrome.zip</code> to a permanent folder (do not delete it after installing).</li>
            <li>Open <code>chrome://extensions</code> (or <code>edge://extensions</code>) and enable <strong>Developer mode</strong>.</li>
            <li>Click <strong>Load unpacked</strong> and select the extracted folder containing <code>manifest.json</code>.</li>
            <li>Pin <strong>ClarityMDT - InstaHMS Bridge</strong> to your browser toolbar.</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
