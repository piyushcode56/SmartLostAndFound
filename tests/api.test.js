// End-to-end API test. Uses its own database (<name>_test), which is dropped at the end.
// Run with: npm test   (MySQL must be running)
import 'dotenv/config';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import mysql from 'mysql2/promise';
import { closeDb, initDb } from '../src/server/config/db.js';
import { setup } from '../src/server/config/setup.js';
import { createApp } from '../src/server/app.js';
import { compare } from '../src/server/utils/matching.js';

Object.assign(process.env, {
  NODE_ENV: 'test',
  MYSQL_DATABASE: 'smart_lost_found_test',
  JWT_SECRET: 'test-secret',
  ADMIN_EMAIL: 'root@test.local',
  ADMIN_PASSWORD: 'password123',
  UPLOAD_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'findback-')),
  SMTP_HOST: '',
  AI_MATCHING: 'false',
});

let server;
let base;
const tokens = {};
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

async function dropDatabase() {
  const connection = await mysql.createConnection({
    host: process.env.MYSQL_HOST || 'localhost',
    port: Number(process.env.MYSQL_PORT) || 3306,
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    ...(process.env.MYSQL_SSL === 'true' && { ssl: { rejectUnauthorized: true } }),
  });
  await connection.query('DROP DATABASE IF EXISTS `smart_lost_found_test`');
  await connection.end();
}

before(async () => {
  await dropDatabase();
  await initDb();
  await setup();
  server = createApp().listen(0);
  base = `http://localhost:${server.address().port}/api`;
});

after(async () => {
  server.close();
  await closeDb();
  await dropDatabase();
  fs.rmSync(process.env.UPLOAD_DIR, { recursive: true, force: true });
});

async function call(method, url, { as, json, form, status = 200 } = {}) {
  const headers = as ? { Authorization: `Bearer ${tokens[as]}` } : {};
  if (json) headers['Content-Type'] = 'application/json';
  const res = await fetch(base + url, { method, headers, body: json ? JSON.stringify(json) : form });
  const type = res.headers.get('content-type') || '';
  const data = type.includes('json') ? await res.json() : await res.arrayBuffer();
  assert.equal(res.status, status, `${method} ${url} -> ${res.status} ${type.includes('json') ? JSON.stringify(data) : ''}`);
  return data;
}

function form(fields, fileField, content = PNG) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  if (fileField) data.append(fileField, new Blob([content]), 'photo.png');
  return data;
}

const today = new Date().toLocaleDateString('en-CA');
const report = (extra) => ({
  category_id: 1, name: 'Black Samsung phone', brand: 'Samsung', color: 'black',
  description: 'Black smartphone with a cracked screen protector and blue cover', location: 'Central Library, Pune',
  event_date: today, secret_detail: 'Wallpaper is a dog', ...extra,
});

test('matching engine scores similar reports high and unrelated ones low', () => {
  const lost = report();
  const found = report({ name: 'Samsung mobile', description: 'Smartphone with blue cover and cracked screen' });
  assert.ok(compare(lost, found).score >= 75);
  const other = report({ name: 'Brown leather wallet', brand: '', color: 'brown', category_id: 3, description: 'Wallet containing some cards' });
  assert.ok(compare(lost, other).score < 40);
});

test('registration, login and validation', async () => {
  for (const name of ['owner', 'finder', 'thief']) {
    const data = await call('POST', '/auth/register', { json: { name, email: `${name}@test.local`, password: 'password123' }, status: 201 });
    assert.equal(data.user.role, 'user');
    tokens[name] = data.token;
  }
  await call('POST', '/auth/register', { json: { name: 'owner', email: 'owner@test.local', password: 'password123' }, status: 409 });
  await call('POST', '/auth/register', { json: { name: 'x', email: 'bad', password: '1' }, status: 400 });
  await call('POST', '/auth/login', { json: { email: 'owner@test.local', password: 'wrong' }, status: 401 });
  tokens.admin = (await call('POST', '/auth/login', { json: { email: 'root@test.local', password: 'password123' } })).token;
  await call('GET', '/auth/me', { status: 401 });
  await call('GET', '/admin/stats', { as: 'owner', status: 403 });
});

let lostId;
let foundId;

test('reports: create, upload checks, duplicates, approval', async () => {
  await call('POST', '/items/lost', { as: 'owner', form: form(report(), 'image', Buffer.from('<script>')), status: 400 });
  await call('POST', '/items/lost', { as: 'owner', form: form(report({ event_date: '2999-01-01' })), status: 400 });
  lostId = (await call('POST', '/items/lost', { as: 'owner', form: form(report(), 'image'), status: 201 })).id;
  await call('POST', '/items/lost', { as: 'owner', form: form(report()), status: 409 });
  foundId = (await call('POST', '/items/found', { as: 'finder', form: form(report({ name: 'Samsung mobile' }), 'image'), status: 201 })).id;

  // Pending reports are private
  assert.equal((await call('GET', '/items/found', { as: 'owner' })).total, 0);
  await call('GET', `/items/found/${foundId}`, { as: 'owner', status: 404 });

  await call('PUT', `/admin/reports/lost/${lostId}`, { as: 'admin', json: { action: 'approve' } });
  const approved = await call('PUT', `/admin/reports/found/${foundId}`, { as: 'admin', json: { action: 'approve' } });
  assert.equal(approved.matches, 1);
});

test('search, filters, privacy and matches', async () => {
  const hit = await call('GET', '/items/found?q=cellphone+library&color=black&category=1', { as: 'owner' });
  assert.equal(hit.total, 1);
  assert.equal((await call('GET', '/items/found?q=umbrella', { as: 'owner' })).total, 0);
  const detail = await call('GET', `/items/found/${foundId}`, { as: 'owner' });
  assert.equal(detail.secret_detail, undefined);
  const mine = await call('GET', '/matches', { as: 'owner' });
  assert.equal(mine.items[0].level, 'High');
  assert.equal((await call('GET', '/matches', { as: 'thief' })).total, 0);
  await call('GET', '/items/users', { as: 'owner', status: 404 });
  await call('PUT', `/items/lost/${lostId}`, { as: 'thief', form: form(report()), status: 403 });
});

test('claim, verification and return', async () => {
  const proof = { found_id: foundId, lost_id: lostId, proof: 'The wallpaper is a photo of my dog Bruno.' };
  await call('POST', '/claims', { as: 'finder', form: form({ ...proof, lost_id: '' }), status: 400 });
  const claim = (await call('POST', '/claims', { as: 'owner', form: form(proof, 'proof_image'), status: 201 })).id;
  await call('POST', '/claims', { as: 'owner', form: form(proof), status: 409 });
  const rival = (await call('POST', '/claims', { as: 'thief', form: form({ found_id: foundId, proof: 'I think this is my phone, please.' }), status: 201 })).id;

  await call('GET', `/claims/${claim}/proof`, { as: 'thief', status: 404 });
  await call('GET', `/claims/${claim}/proof`, { as: 'owner' });
  assert.equal((await call('GET', '/claims', { as: 'owner' })).made[0].contact_email, null);
  await call('PUT', `/claims/${claim}/return`, { as: 'finder', json: {}, status: 400 });

  await call('PUT', `/admin/claims/${claim}`, { as: 'admin', json: { action: 'approve' } });
  await call('PUT', `/admin/claims/${rival}`, { as: 'admin', json: { action: 'approve' }, status: 400 });
  assert.equal((await call('GET', '/claims', { as: 'owner' })).made[0].contact_email, 'finder@test.local');
  assert.equal((await call('GET', '/claims', { as: 'thief' })).made[0].status, 'rejected');
  await call('DELETE', `/items/found/${foundId}`, { as: 'finder', status: 400 });

  await call('PUT', `/claims/${claim}/return`, { as: 'thief', json: {}, status: 404 });
  await call('PUT', `/claims/${claim}/return`, { as: 'finder', json: { note: 'Handed over at the library' } });
  assert.equal((await call('GET', `/items/lost/${lostId}`, { as: 'owner' })).status, 'returned');
  assert.equal((await call('GET', '/admin/returns', { as: 'admin' })).total, 1);
  assert.equal((await call('GET', '/dashboard', { as: 'owner' })).counts.returned, 1);
});

test('notifications, admin management and pagination', async () => {
  const notes = await call('GET', '/notifications', { as: 'owner' });
  assert.ok(notes.unread > 0);
  await call('PUT', `/notifications/${notes.items[0].id}/read`, { as: 'owner' });
  await call('PUT', '/notifications/read-all', { as: 'owner' });
  assert.equal((await call('GET', '/notifications', { as: 'owner' })).unread, 0);
  await call('DELETE', `/notifications/${notes.items[0].id}`, { as: 'owner' });

  await call('GET', '/admin/stats', { as: 'admin' });
  await call('GET', '/admin/matches?level=High', { as: 'admin' });
  await call('POST', '/admin/matches/rescan', { as: 'admin' });
  await call('GET', '/admin/claims?status=returned', { as: 'admin' });
  await call('GET', '/admin/reports/lost?status=returned&q=phone', { as: 'admin' });
  await call('GET', '/admin/notifications', { as: 'admin' });
  await call('POST', '/admin/notifications', { as: 'admin', json: { title: 'Hello', message: 'Welcome all' } });

  const category = await call('POST', '/admin/categories', { as: 'admin', json: { name: 'Umbrellas' }, status: 201 });
  await call('POST', '/admin/categories', { as: 'admin', json: { name: 'Umbrellas' }, status: 409 });
  await call('PUT', `/admin/categories/${category.id}`, { as: 'admin', json: { name: 'Rain gear' } });
  await call('DELETE', `/admin/categories/${category.id}`, { as: 'admin' });
  await call('DELETE', '/admin/categories/1', { as: 'admin', status: 409 });

  const users = await call('GET', '/admin/users?limit=2', { as: 'admin' });
  assert.equal(users.items.length, 2);
  assert.equal(users.pages, 2);
  const thief = (await call('GET', '/admin/users?q=thief', { as: 'admin' })).items[0];
  await call('PUT', `/admin/users/${thief.id}`, { as: 'admin', json: { status: 'blocked' } });
  await call('GET', '/auth/me', { as: 'thief', status: 403 });
  await call('DELETE', `/admin/users/${thief.id}`, { as: 'admin' });
  await call('GET', '/auth/me', { as: 'thief', status: 401 });

  const changed = await call('PUT', '/auth/password', { as: 'owner', json: { currentPassword: 'password123', newPassword: 'newpassword1' } });
  await call('GET', '/auth/me', { as: 'owner', status: 401 });
  tokens.owner = changed.token;
  await call('PUT', '/auth/profile', { as: 'owner', json: { name: 'New Name', phone: '+91 9876543210' } });
});
