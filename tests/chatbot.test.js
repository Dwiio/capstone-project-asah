'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const {generateReply,PACKAGES,WA,PHONE,HOURS,ADDRESS}=require('../src/chatbot');
test('chatbot answers all official membership prices',()=>{const r=generateReply('berapa harga gym?');assert.equal(r.intent,'pricing');assert.match(r.answer,/15\.000/);assert.match(r.answer,/25\.000/);assert.match(r.answer,/150\.000/)});
test('chatbot provides official WhatsApp contact',()=>{const r=generateReply('kontak admin whatsapp');assert.match(r.answer,/0822-2034-8804/);assert.match(r.answer,/https:\/\/wa\.me\/6282220348804/)});
test('chatbot provides hours and location',()=>{assert.match(generateReply('jam operasional').answer,/07\.00–11\.00 WIB dan 15\.00–21\.00 WIB/);assert.match(generateReply('alamat gym').answer,/Jl\. Singosutan No\. 79 B/)});
test('chatbot provides facility answer and polite fallback',()=>{assert.match(generateReply('fasilitas apa saja').answer,/cable station/i);assert.equal(generateReply('ramalan cuaca').intent,'fallback')});
test('official package constants are stable',()=>{assert.deepEqual(PACKAGES.map(p=>p.price),[15000,25000,150000]);assert.equal(WA,'https://wa.me/6282220348804');assert.ok(PHONE);assert.ok(HOURS);assert.ok(ADDRESS)});
test('chatbot uses live package prices and admin WhatsApp settings',()=>{const r=generateReply('berapa harga gym?', [{name:'Daily Pass (Without Treadmill)',price:18000,duration:'per kunjungan'},{name:'Daily Pass (Include Treadmill)',price:28000,duration:'per kunjungan'},{name:'Monthly Pass (Include Treadmill)',price:175000,duration:'30 hari'}], {whatsapp:'081234567890',whatsappUrl:'https://wa.me/6281234567890'});assert.match(r.answer,/18\.000/);assert.match(r.answer,/28\.000/);assert.match(r.answer,/175\.000/);assert.match(r.answer,/081234567890/);assert.match(r.answer,/https:\/\/wa\.me\/6281234567890/)});

test('chatbot understands common typos and casual Indonesian',()=>{
  assert.equal(generateReply('brpa hrga mmbership?').intent,'pricing');
  assert.equal(generateReply('loksi dmana ya?').intent,'location');
  assert.equal(generateReply('jm brp bka smpe ttup?').intent,'hours');
  assert.equal(generateReply('ada tredmil ga?').intent,'facilities');
  assert.equal(generateReply('fasilitsnya apa aj?').intent,'facilities');
});
