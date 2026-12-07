'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const {generateReply,PACKAGES,WA,PHONE,HOURS,ADDRESS}=require('../src/chatbot');
test('chatbot answers all official membership prices',()=>{const r=generateReply('berapa harga gym?');assert.equal(r.intent,'pricing');assert.match(r.answer,/15\.000/);assert.match(r.answer,/25\.000/);assert.match(r.answer,/150\.000/)});
test('chatbot provides official WhatsApp contact',()=>{const r=generateReply('kontak admin whatsapp');assert.match(r.answer,/0896-7610-5566/);assert.match(r.answer,/https:\/\/wa\.me\/6289676105566/)});
test('chatbot provides hours and location',()=>{assert.match(generateReply('jam operasional').answer,/07\.00–11\.00 WIB dan 15\.00–21\.00 WIB/);assert.match(generateReply('alamat gym').answer,/Jl\. Singosutan No\. 79 B/)});
test('chatbot provides facility answer and polite fallback',()=>{assert.match(generateReply('fasilitas apa saja').answer,/cable station/i);assert.equal(generateReply('ramalan cuaca').intent,'fallback')});
test('official package constants are stable',()=>{assert.deepEqual(PACKAGES.map(p=>p.price),[15000,25000,150000]);assert.equal(WA,'https://wa.me/6289676105566');assert.ok(PHONE);assert.ok(HOURS);assert.ok(ADDRESS)});
