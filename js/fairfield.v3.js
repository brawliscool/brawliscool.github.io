'use strict';

// This page intentionally has no booking API. Do not send personal data to the
// previous Nova backend until its service catalog and pricing are reconciled.
const byId = id => document.getElementById(id);
const menu = document.querySelector('.menu-toggle');
const nav = byId('navlinks');
const mobile = matchMedia('(max-width: 700px)');
const dialog = byId('receptionModal');
const form = byId('bookingForm');
const fields = byId('bookingFields');
const result = byId('bookingResult');
const requestText = byId('requestText');
const copyStatus = byId('copyStatus');
const bookingStatus = byId('bookingStatus');
const packages = new Map([['Exterior', 45], ['Interior', 70], ['Full Detail', 110]]);
let request = '';
let opener = null;

function setMenu(open) {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  menu.textContent = open ? '×' : '☰';
}
menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav.addEventListener('click', event => { if (event.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    setMenu(false);
    menu.focus();
  }
});
mobile.addEventListener('change', () => setMenu(false));

for (const trigger of document.querySelectorAll('.receptionist')) {
  trigger.addEventListener('click', () => {
    setMenu(false);
    if (dialog.open) return;
    opener = trigger;
    dialog.showModal();
  });
}
dialog.querySelector('.close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const {left, right, top, bottom} = dialog.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dialog.close();
});
dialog.addEventListener('close', () => { opener?.focus({preventScroll: true}); opener = null; });

function clearPreview() {
  request = '';
  requestText.textContent = '';
  copyStatus.textContent = '';
  result.hidden = true;
}
function clean(value) {
  return String(value ?? '').normalize('NFC').trim();
}
function validate(data) {
  const name = clean(data.get('name'));
  const phone = clean(data.get('phone'));
  const vehicle = clean(data.get('vehicle'));
  const service = clean(data.get('service'));
  const notes = clean(data.get('notes'));
  const unsafe = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u;
  if ([name, phone, vehicle, service, notes].some(value => unsafe.test(value))) return {error: 'Remove unsupported control characters.'};
  if (name.length < 2 || name.length > 80 || /[\r\n]/.test(name)) return {field:'name',error:'Enter your name (2–80 characters).'};
  if (!/^\+?[\d(). -]+$/.test(phone) || !/^[2-9]\d{2}[2-9]\d{6}$/.test(phone.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''))) return {field:'phone',error:'Enter a valid US phone number, including area code.'};
  if (vehicle.length < 2 || vehicle.length > 120 || /[\r\n]/.test(vehicle)) return {field:'vehicle',error:'Enter your vehicle (2–120 characters).'};
  if (!packages.has(service)) return {field:'service',error:'Choose one of the listed packages.'};
  if (notes.length > 500) return {field:'notes',error:'Keep your notes under 500 characters.'};
  return {name, phone, vehicle, service, notes};
}
for (const trigger of document.querySelectorAll('[data-service]')) {
  trigger.addEventListener('click', event => {
    if (!packages.has(trigger.dataset.service)) return;
    event.preventDefault();
    byId('service').value = trigger.dataset.service;
    clearPreview();
    bookingStatus.textContent = '';
    byId('book').scrollIntoView();
    byId('name').focus({preventScroll: true});
  });
}
form.addEventListener('input', () => { clearPreview(); bookingStatus.textContent = ''; });
form.addEventListener('reset', () => { clearPreview(); bookingStatus.textContent = ''; });
form.addEventListener('submit', event => {
  event.preventDefault();
  clearPreview();
  bookingStatus.textContent = '';
  if (!form.reportValidity()) return;
  const data = validate(new FormData(form));
  if (data.error) {
    bookingStatus.textContent = data.error;
    if (data.field) byId(data.field).focus();
    return;
  }
  request = [
    'Hi Fairfield Mobile Detailing! I would like to request an appointment.',
    `Name: ${data.name}`, `Phone: ${data.phone}`, `Vehicle: ${data.vehicle}`,
    `Package: ${data.service} (from $${packages.get(data.service)})`,
    `Notes: ${data.notes || 'None'}`,
  ].join('\n');
  requestText.textContent = request;
  result.hidden = false;
  byId('requestHeading').focus({preventScroll: true});
  result.scrollIntoView({block: 'nearest'});
});
byId('copyRequest').addEventListener('click', async () => {
  if (!request) return;
  const snapshot = request;
  try {
    await navigator.clipboard.writeText(snapshot);
    if (request === snapshot) copyStatus.textContent = 'Copied. Nothing was sent.';
  } catch {
    if (request !== snapshot) return;
    const selection = window.getSelection();
    if (selection) {
      const range = document.createRange();
      range.selectNodeContents(requestText);
      selection.removeAllRanges();
      selection.addRange(range);
    }
    copyStatus.textContent = 'Select and copy the request manually.';
  }
});
byId('clearRequest').addEventListener('click', () => { form.reset(); byId('name').focus(); });
byId('year').textContent = new Date().getFullYear();
// Enable interaction only after every handler is registered. If loading fails,
// controls stay disabled and no customer information can be submitted.
fields.disabled = false;
byId('bookingUnavailable').hidden = true;
document.documentElement.classList.add('interactive');
