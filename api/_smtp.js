import { connect } from 'node:tls';
import { once } from 'node:events';

export function readMailConfig(environment=process.env) {
  const required=['GMAIL_USER','GMAIL_APP_PASSWORD','ORDER_NOTIFICATION_EMAIL'],missing=required.filter(key=>!environment[key]);
  if(missing.length)throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  const config={gmailUser:environment.GMAIL_USER.trim(),gmailAppPassword:environment.GMAIL_APP_PASSWORD.replace(/\s/g,''),notificationEmail:environment.ORDER_NOTIFICATION_EMAIL.trim()};
  const emailPattern=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if(!emailPattern.test(config.gmailUser)||!emailPattern.test(config.notificationEmail))throw new Error('GMAIL_USER and ORDER_NOTIFICATION_EMAIL must be valid email addresses.');
  return config;
}

const encodeHeader=value=>`=?UTF-8?B?${Buffer.from(value).toString('base64')}?=`;
const normalize=value=>String(value).replace(/\r?\n/g,'\r\n');

export async function sendGmailMessages(messages,config) {
  const socket=connect({host:'smtp.gmail.com',port:465,servername:'smtp.gmail.com',rejectUnauthorized:true});socket.setTimeout(12000,()=>socket.destroy(new Error('Gmail connection timed out.')));
  const replies=[],readers=[];let buffer='',response='';
  const fail=error=>readers.splice(0).forEach(reader=>reader.reject(error)),deliver=reply=>readers.length?readers.shift().resolve(reply):replies.push(reply);
  socket.setEncoding('utf8');socket.on('data',chunk=>{buffer+=chunk;let end;while((end=buffer.indexOf('\r\n'))>=0){const line=buffer.slice(0,end);buffer=buffer.slice(end+2);response+=line+'\n';if(/^\d{3} /.test(line)){deliver(response.trim());response='';}}});socket.on('error',fail);socket.on('close',()=>fail(new Error('Gmail connection closed unexpectedly.')));
  const read=()=>replies.length?Promise.resolve(replies.shift()):new Promise((resolve,reject)=>readers.push({resolve,reject}));
  const expect=async(codes,command)=>{if(command)socket.write(command+'\r\n');const reply=await read(),code=Number(reply.slice(0,3));if(!codes.includes(code))throw new Error(`Gmail rejected the demo message (${code}).`);};
  const command=async(message)=>{await expect([250],`MAIL FROM:<${config.gmailUser}>`);await expect([250,251],`RCPT TO:<${message.to}>`);await expect([354],'DATA');const boundary=`veloura-${Date.now().toString(36)}`,domain=config.gmailUser.split('@')[1],body=[`From: "Veloura Demo" <${config.gmailUser}>`,`To: ${message.to}`,`Subject: ${encodeHeader(message.subject)}`,`Date: ${new Date().toUTCString()}`,`Message-ID: <${Date.now()}.${Math.random().toString(36).slice(2)}@${domain}>`,'MIME-Version: 1.0',`Content-Type: multipart/alternative; boundary="${boundary}"`,'',`--${boundary}`,'Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: 8bit','',normalize(message.text),`--${boundary}`,'Content-Type: text/html; charset=UTF-8','Content-Transfer-Encoding: 8bit','',normalize(message.html),`--${boundary}--`,''].join('\r\n').replace(/^\./gm,'..');socket.write(body+'\r\n.\r\n');await expect([250]);};
  try{await once(socket,'secureConnect');await expect([220]);await expect([250],'EHLO veloura-demo.vercel.app');await expect([334],'AUTH LOGIN');await expect([334],Buffer.from(config.gmailUser).toString('base64'));await expect([235],Buffer.from(config.gmailAppPassword).toString('base64'));for(const message of messages)await command(message);socket.write('QUIT\r\n');}finally{socket.end();}
}
