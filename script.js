(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const decoder = globalThis.AutoCheckVin;
  const screens = [...document.querySelectorAll('[data-screen]')];
  const nav = [...document.querySelectorAll('[data-screen-target]')];
  const samples = [
    { id: 'sedan', name: 'City Sedan', year: '2020', body: 'Sedan', engine: '2.0 L', fuel: 'Petrol', gearbox: 'Automatic', color: 'Silver', description: 'A fictional sedan profile for everyday driving.' },
    { id: 'suv', name: 'Family SUV', year: '2022', body: 'Crossover SUV', engine: '2.5 L', fuel: 'Petrol', gearbox: 'Automatic', color: 'Blue', description: 'A fictional crossover profile with a taller body.' },
    { id: 'hatchback', name: 'Compact Hatchback', year: '2021', body: 'Hatchback', engine: '1.4 L', fuel: 'Petrol', gearbox: 'Manual', color: 'White', description: 'A fictional compact profile for city journeys.' }
  ];
  let request = null, requestVersion = 0, lastQuery = null;
  function cancelLookup() {
    requestVersion++;
    request?.abort();
    request = null;
    $('lookup-submit').disabled = false;
    $('lookup-submit').textContent = 'Find vehicle →';
    $('vin-form').setAttribute('aria-busy', 'false');
  }
  function showScreen(name, updateHistory = true) {
    const screen = screens.find(item => item.dataset.screen === name) || screens[0];
    if (screen.dataset.screen !== 'report') cancelLookup();
    screens.forEach(item => { item.hidden = item !== screen; item.classList.toggle('is-active', item === screen); });
    nav.forEach(button => {
      if (!button.classList.contains('nav-link')) return;
      const active = button.dataset.screenTarget === screen.dataset.screen;
      button.classList.toggle('is-current', active);
      if (active) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current');
    });
    if (updateHistory) history.pushState({ screen: screen.dataset.screen }, '', `#${screen.dataset.screen}`);
    window.scrollTo({ top: 0, behavior: 'auto' });
    const heading = screen.querySelector('h1');
    if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
  }
  nav.forEach(button => button.addEventListener('click', event => { event.preventDefault(); showScreen(button.dataset.screenTarget); }));
  function renderSpecs(container, values) {
    container.replaceChildren();
    values.forEach(([label, value]) => {
      const group = document.createElement('div'), term = document.createElement('dt'), detail = document.createElement('dd');
      term.textContent = label; detail.textContent = value || 'Not provided';
      group.append(term, detail); container.append(group);
    });
  }
  function setLookupView(view) {
    $('lookup-loading').hidden = view !== 'loading';
    $('lookup-problem').hidden = view !== 'problem';
    $('lookup-result').hidden = view !== 'result';
  }
  function showProblem(title, description, badge, canRetry = true, warning = '') {
    setLookupView('problem');
    $('problem-title').textContent = title;
    $('problem-description').textContent = description;
    $('lookup-badge').textContent = badge;
    $('retry-lookup').hidden = !canRetry;
    $('problem-source-warning').hidden = !warning;
    $('problem-source-warning').textContent = warning ? `Source message: ${warning}` : '';
  }
  async function runLookup(vin, year) {
    cancelLookup();
    lastQuery = { vin, year };
    const version = requestVersion;
    const controller = new AbortController();
    request = controller;
    $('report-vin').textContent = `VIN: ${vin}${year ? ` · Requested model year: ${year}` : ''}`;
    $('lookup-badge').textContent = 'SEARCHING';
    $('decoder-warning').hidden = true;
    setLookupView('loading');
    showScreen('report');
    $('lookup-submit').disabled = true;
    $('lookup-submit').textContent = 'Looking up…';
    $('vin-form').setAttribute('aria-busy', 'true');
    try {
      const result = await decoder.lookup(vin, year, { signal: controller.signal });
      if (version !== requestVersion) return;
      if (!result.hasIdentity) {
        showProblem('No vehicle details available', 'The source could not identify the make or model. Check the VIN and optional year. Some vehicles sold outside the US are not covered. This result does not confirm whether the vehicle exists.', 'NO DETAILS', false, result.sourceWarning);
        return;
      }
      $('live-vehicle-name').textContent = result.title;
      $('live-result-description').textContent = result.partial ? 'Partial information from the source. Missing fields appear as “Not provided”.' : 'Vehicle specifications returned by NHTSA vPIC.';
      $('lookup-badge').textContent = result.partial ? 'PARTIAL RESULT' : 'VIN DETAILS';
      renderSpecs($('live-specs'), result.specs);
      $('decoder-warning').hidden = !result.warning;
      $('decoder-warning-text').textContent = result.warning;
      $('result-source').href = decoder.buildUrl(vin, year);
      $('lookup-time').textContent = ` · Retrieved ${new Date().toLocaleString('en-GB')}`;
      setLookupView('result');
    } catch (error) {
      if (version !== requestVersion || error.message === 'cancelled') return;
      const messages = {
        timeout: ['The VIN service took too long', 'Please try again. No vehicle details have been substituted.'],
        'rate-limit': ['The VIN service is busy', 'Please wait a short time and try again.'],
        'invalid-response': ['The source response could not be read', 'Please try again or use the official NHTSA decoder.'],
        'vin-mismatch': ['The response did not match this VIN', 'The result was not displayed. Please retry the lookup.'],
        'service-error': ['The VIN service is unavailable', 'Please try again later or use the official NHTSA decoder.'],
        network: ['Could not reach the VIN service', 'Check your internet connection. The request may also be blocked by your browser or network. Try again or open the official NHTSA decoder.']
      };
      const message = messages[error.message] || messages.network;
      showProblem(message[0], message[1], 'LOOKUP UNAVAILABLE');
    } finally {
      if (version === requestVersion) {
        request = null;
        $('lookup-submit').disabled = false;
        $('lookup-submit').textContent = 'Find vehicle →';
        $('vin-form').setAttribute('aria-busy', 'false');
      }
    }
  }
  function clearErrors() {
    $('vin-error').hidden = true;
    $('vin-input').removeAttribute('aria-invalid');
    $('model-year').removeAttribute('aria-invalid');
  }
  $('vin-input').addEventListener('input', () => { $('vin-input').value = $('vin-input').value.toUpperCase(); clearErrors(); });
  $('model-year').addEventListener('input', clearErrors);
  $('vin-form').addEventListener('submit', event => {
    event.preventDefault(); clearErrors();
    const vin = decoder.normalizeVin($('vin-input').value), year = $('model-year').value.trim();
    if (!decoder.validateVin(vin)) {
      $('vin-error').textContent = 'Enter exactly 17 letters and numbers. I, O and Q are not allowed.';
      $('vin-error').hidden = false; $('vin-input').setAttribute('aria-invalid', 'true'); $('vin-input').focus(); return;
    }
    if (!decoder.validateYear(year)) {
      $('vin-error').textContent = 'Enter a model year from 1980 to 2099, or leave it empty.';
      $('vin-error').hidden = false; $('model-year').setAttribute('aria-invalid', 'true'); $('model-year').focus(); return;
    }
    $('vin-input').value = vin;
    void runLookup(vin, year);
  });
  $('retry-lookup').addEventListener('click', () => { if (lastQuery) void runLookup(lastQuery.vin, lastQuery.year); });
  function showSample(id) {
    const vehicle = samples.find(item => item.id === id);
    if (!vehicle) return;
    $('demo-image').src = `assets/${vehicle.id}.png`;
    $('demo-image').alt = `AI-generated illustration of a ${vehicle.color.toLowerCase()} ${vehicle.body.toLowerCase()}`;
    $('demo-vehicle-name').textContent = vehicle.name;
    $('demo-description').textContent = vehicle.description;
    renderSpecs($('demo-specs'), [['Model year', vehicle.year], ['Body type', vehicle.body], ['Engine', vehicle.engine], ['Fuel', vehicle.fuel], ['Gearbox', vehicle.gearbox], ['Color', vehicle.color]]);
    document.querySelectorAll('[data-demo-id]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.demoId === id)));
  }
  samples.forEach(vehicle => {
    const button = document.createElement('button'), image = document.createElement('img'), label = document.createElement('span');
    button.type = 'button'; button.className = 'button button-secondary sample-switch'; button.dataset.demoId = vehicle.id; button.setAttribute('aria-pressed', 'false');
    image.src = `assets/${vehicle.id}.png`; image.alt = ''; image.width = 96; image.height = 54;
    label.textContent = vehicle.name;
    button.append(image, label); button.addEventListener('click', () => showSample(vehicle.id)); $('demo-switches').append(button);
  });
  showSample('sedan');
  showProblem('Start with a VIN', 'Enter a VIN on the check screen to request available vehicle details.', 'NO LOOKUP', false);
  function handleLocation() {
    const name = window.location.hash.slice(1);
    showScreen(name, false);
    if (name === 'report' && $('lookup-loading').hidden === false && !request) showProblem('Lookup cancelled', 'Return to the VIN check or retry your last lookup.', 'NO LOOKUP', Boolean(lastQuery));
  }
  window.addEventListener('popstate', handleLocation);
  if (window.location.hash && window.location.hash !== '#landing') handleLocation();
})();
