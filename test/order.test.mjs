import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmailMessages, sheetRow, validateDemoOrder } from '../api/_order.js';
import { readGoogleConfig } from '../api/_google.js';
import { readMailConfig } from '../api/_smtp.js';

const input={
  isTestOrder:true,
  website:'',
  customer:{name:'Test Customer',email:'student@example.com',phone:'000-0000',address:'123 Practice Street',city:'Demo City',country:'Nepal'},
  payment:'Demo Card Payment',
  notes:'Fictional assignment order',
  items:[{slug:'ember-veil',size:'75 ml — demo +$18',quantity:2}]
};

test('server calculates the demo total from its own catalog',()=>{
  const order=validateDemoOrder(input);
  assert.equal(order.total,204);
  assert.equal(order.quantity,2);
  assert.equal(sheetRow(order,'DEMO-TEST')[0],'DEMO-TEST');
});

test('customer prices supplied by a browser are ignored',()=>{
  const order=validateDemoOrder({...input,items:[{...input.items[0],price:1}]});
  assert.equal(order.total,204);
});

test('both store and customer receive clearly labelled demo messages',()=>{
  const order=validateDemoOrder(input);
  const messages=createEmailMessages(order,'DEMO-TEST',{notificationEmail:'store@example.com'});
  assert.deepEqual(messages.map(message=>message.to),['store@example.com','student@example.com']);
  assert.ok(messages.every(message=>message.subject.startsWith('[DEMO]')));
  assert.ok(messages.every(message=>message.text.includes('No payment was processed')));
});

test('configuration comes only from environment values',()=>{
  assert.throws(()=>readGoogleConfig({}),/GOOGLE_SHEET_ID/);
  assert.throws(()=>readMailConfig({}),/GMAIL_USER/);
  const google=readGoogleConfig({GOOGLE_SHEET_ID:'test_sheet_id_1234567890',GOOGLE_CLIENT_EMAIL:'service@example.com',GOOGLE_PRIVATE_KEY:'line1\\nline2'});
  assert.equal(google.privateKey,'line1\nline2');
  const fromUrl=readGoogleConfig({GOOGLE_SHEET_ID:'https://docs.google.com/spreadsheets/d/test_sheet_id_1234567890/edit',GOOGLE_CLIENT_EMAIL:'service@example.com',GOOGLE_PRIVATE_KEY:'key'});
  assert.equal(fromUrl.sheetId,'test_sheet_id_1234567890');
  const mail=readMailConfig({GMAIL_USER:'sender@example.com',GMAIL_APP_PASSWORD:'abcd efgh',ORDER_NOTIFICATION_EMAIL:'store@example.com'});
  assert.equal(mail.gmailAppPassword,'abcdefgh');
});
