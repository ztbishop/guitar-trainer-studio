// SPDX-License-Identifier: AGPL-3.0-or-later
function isLocalEdition({hostname, protocol}) {
  const host = hostname.replace(/\.$/, '');
  const ipv4 = /^\d+\.\d+\.\d+\.\d+$/.test(host);
  return protocol === 'file:' || (!host.includes('.') && !host.includes(':')) ||
    host.endsWith('.localhost') || host.endsWith('.local') ||
    (ipv4 && /^(?:127|10|192\.168|172\.(?:1[6-9]|2\d|3[01])|169\.254)\./.test(host)) ||
    host === '[::1]' || /^\[(?:f[cd][\da-f]{2}|fe[89ab][\da-f]):/.test(host);
}

export async function initEdition() {
  const label = document.getElementById('app-version-display');
  if (!label) return;
  if (!isLocalEdition(window.location)) {
    label.textContent = 'Web edition';
    document.getElementById('app-releases-link').textContent = 'Download desktop version';
    const revision = new URL(import.meta.url).searchParams.get('rev');
    if (revision) {
      document.getElementById('app-build-id').textContent = revision;
      document.getElementById('app-build-details').hidden = false;
    }
    return;
  }

  // A missing local manifest must never delay startup or trigger a remote update check.
  label.textContent = 'Local edition';
  try {
    const response = await fetch('./version.json', {cache: 'no-store'});
    if (!response.ok) return;
    const {version} = await response.json();
    if (typeof version === 'string' && version.trim()) label.textContent = 'Version: ' + version.trim();
  } catch {
    // Keep the local label if the server cannot supply the release metadata.
  }
}
