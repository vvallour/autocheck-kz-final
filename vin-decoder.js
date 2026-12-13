/* Official source: https://vpic.nhtsa.dot.gov/api/ */
((root) => {
  'use strict';
  const ENDPOINT = 'https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/';
  const clean = value => typeof value === 'string' ? value.trim() : '';
  const field = value => {
    const text = clean(value);
    return /^(?:null|undefined|n\/a|not applicable|not available|unknown)$/i.test(text) ? '' : text;
  };
  function normalizeVin(value) { return String(value ?? '').trim().toUpperCase(); }
  function validateVin(value) { return /^[A-HJ-NPR-Z0-9]{17}$/.test(value); }
  function validateYear(value) { return value === '' || (/^\d{4}$/.test(value) && Number(value) >= 1980 && Number(value) <= 2099); }
  function buildUrl(vin, year = '') {
    const url = new URL(ENDPOINT + encodeURIComponent(vin));
    url.searchParams.set('format', 'json');
    if (year) url.searchParams.set('modelyear', year);
    return url.toString();
  }
  function parseResponse(payload, requestedVin) {
    if (!payload || !Array.isArray(payload.Results)) throw new Error('invalid-response');
    const row = payload.Results[0];
    if (!row || typeof row !== 'object' || Array.isArray(row)) throw new Error('invalid-response');
    if (field(row.VIN) && field(row.VIN).toUpperCase() !== requestedVin) throw new Error('vin-mismatch');
    const codes = clean(row.ErrorCode).split(',').map(value => value.trim()).filter(Boolean);
    const hasWarnings = codes.some(code => code !== '0');
    const sourceWarning = [clean(row.ErrorText), clean(row.AdditionalErrorText)].filter(Boolean).join(' ');
    const make = field(row.Make), model = field(row.Model), year = field(row.ModelYear);
    const hasIdentity = Boolean(make || model);
    const partial = hasWarnings || !make || !model || !year;
    const displacement = field(row.DisplacementL);
    const engine = displacement && Number.isFinite(Number(displacement))
      ? `${Number(displacement).toFixed(1)} L` : '';
    return {
      vin: requestedVin, make, model, year, hasIdentity, partial, hasWarnings,
      warning: hasWarnings ? sourceWarning || 'The source returned a warning. Check the VIN and model year before using these details.' : '',
      sourceWarning, codes,
      title: [make, model, year].filter(Boolean).join(' ') || 'Vehicle details unavailable',
      specs: [['Make', make], ['Model', model], ['Model year', year], ['Body type', field(row.BodyClass)], ['Engine', engine], ['Fuel', field(row.FuelTypePrimary)], ['Transmission', field(row.TransmissionStyle)], ['Drive', field(row.DriveType)], ['Plant country', field(row.PlantCountry)]]
    };
  }
  async function lookup(vin, year = '', options = {}) {
    if (!validateVin(vin) || !validateYear(year)) throw new Error('invalid-input');
    const controller = new AbortController();
    const externalSignal = options.signal;
    const cancel = () => controller.abort();
    if (externalSignal?.aborted) controller.abort();
    else externalSignal?.addEventListener('abort', cancel, { once: true });
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, options.timeout ?? 18000);
    try {
      const fetcher = options.fetcher ?? root.fetch.bind(root);
      const response = await fetcher(buildUrl(vin, year), { signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer', headers: { Accept: 'application/json' } });
      if (controller.signal.aborted) throw new Error(timedOut ? 'timeout' : 'cancelled');
      if (!response.ok) throw new Error(response.status === 429 ? 'rate-limit' : 'service-error');
      let payload;
      try { payload = await response.json(); } catch { throw new Error('invalid-response'); }
      if (controller.signal.aborted) throw new Error(timedOut ? 'timeout' : 'cancelled');
      return parseResponse(payload, vin);
    } catch (error) {
      if (timedOut) throw new Error('timeout');
      if (externalSignal?.aborted) throw new Error('cancelled');
      if (['invalid-input', 'invalid-response', 'vin-mismatch', 'rate-limit', 'service-error'].includes(error.message)) throw error;
      throw new Error('network');
    } finally {
      clearTimeout(timer);
      externalSignal?.removeEventListener('abort', cancel);
    }
  }
  root.AutoCheckVin = Object.freeze({ normalizeVin, validateVin, validateYear, buildUrl, parseResponse, lookup });
})(globalThis);
