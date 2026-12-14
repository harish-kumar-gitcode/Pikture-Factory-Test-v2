import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
async function load(path){const s=await readFile(new URL('../'+path,import.meta.url),'utf8');return import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'));}
const {galleryCollections,galleryCollectionFor}=await load('lib/galleryCollections.js');
const {defaultCategories}=await load('lib/categories.js');
const expected=['wedding','wedding','family','wedding','family','family','family','family','corporate','corporate','corporate','corporate','creative','creative','creative','creative','corporate','automotive','automotive','automotive','films','films','films','creative'];
assert.equal(defaultCategories.length,expected.length);
for(let i=0;i<expected.length;i++)assert.equal(galleryCollectionFor(defaultCategories[i]),expected[i],defaultCategories[i]);
assert.equal(galleryCollectionFor('Candid photography'),'wedding');assert.equal(galleryCollectionFor('Wedding Photography'),'wedding');assert.equal(galleryCollectionFor('Portrait Sessions'),'creative');assert.equal(galleryCollectionFor('new category'),'other');
assert.equal(galleryCollections.length,7);
const {readMailConfig,resetBase,mailErrorMessage}=await load('lib/mailConfig.js');
const gmail=readMailConfig({EMAIL_USER:'test@example.com',EMAIL_PASS:'new password',SMTP_USER:'old@example.com',SMTP_PASS:'stale'});assert.equal(gmail.user,'test@example.com');assert.equal(gmail.pass,'newpassword');assert.equal(gmail.port,465);assert.equal(gmail.secure,true);
const smtp=readMailConfig({SMTP_HOST:'smtp.example.com',SMTP_USER:'sender@example.com',SMTP_PASS:'password',SMTP_PORT:'587',EMAIL_USER:'other@example.com',EMAIL_PASS:'other'});assert.equal(smtp.user,'sender@example.com');assert.equal(smtp.secure,false);
assert.throws(()=>readMailConfig({SMTP_HOST:'smtp.gmail.com',EMAIL_USER:'user@example.com',EMAIL_PASS:'pass'}),/SMTP_USER/);assert.throws(()=>readMailConfig({SMTP_HOST:'smtp.gmail.com',SMTP_USER:'user@example.com',SMTP_PASS:'pass',SMTP_PORT:'465',SMTP_SECURE:'false'}),/port\/TLS/);
assert.equal(resetBase({APP_URL:'https://example.com',NEXT_PUBLIC_APP_URL:'https://other.com',NODE_ENV:'production'}),'https://example.com');assert.equal(resetBase({NEXT_PUBLIC_APP_URL:'http://localhost:3000'}),'http://localhost:3000');assert.throws(()=>resetBase({APP_URL:'http://localhost:3000',NODE_ENV:'production'}),/public HTTPS/);assert.throws(()=>resetBase({APP_URL:'https://example.com/path'}),/public HTTPS/);assert.match(mailErrorMessage({code:'EAUTH'}),/authentication failed/);
const {tourScripts}=await load('lib/dashboardTour.js');assert.ok(tourScripts.client.length>4);assert.ok(tourScripts.vendor.length>8);for(const steps of Object.values(tourScripts)){assert.equal(new Set(steps.map(s=>s.id)).size,steps.length);for(const s of steps)assert.ok(s.title&&s.text&&s.action&&(s.kind||s.scene));}
console.log('PASS: 24 upload category mappings, legacy/custom categories, 7 collections, Gmail/custom SMTP selection, TLS/URL validation, expanded tour steps.');
