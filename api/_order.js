const catalog = new Map([
  ['ember-veil',{name:'Ember Veil',price:84}],
  ['moonlit-fig',{name:'Moonlit Fig',price:78}],
  ['silk-neroli',{name:'Silk Neroli',price:72}],
  ['verdant-rain',{name:'Verdant Rain',price:76}],
  ['rose-archive',{name:'Rose Archive',price:88}],
  ['nocturne-cacao',{name:'Nocturne Cacao',price:92}]
]);

const clean = (value,max=200) => String(value ?? '').trim().slice(0,max);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const escapeHtml = value => clean(value,2000).replace(/[&<>"']/g,character=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));

export function validateDemoOrder(input) {
  if (!input || input.isTestOrder !== true) throw new Error('Confirm that this is a fictional test order.');
  if (input.website) throw new Error('Unable to accept this submission.');
  if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 20) throw new Error('Add at least one demo fragrance.');
  const customer = {
    name:clean(input.customer?.name,100),email:clean(input.customer?.email,200),phone:clean(input.customer?.phone,50),
    address:clean(input.customer?.address,200),city:clean(input.customer?.city,100),country:clean(input.customer?.country,100)
  };
  if (Object.values(customer).some(value=>!value)) throw new Error('Complete every fictional customer field.');
  if (!emailPattern.test(customer.email)) throw new Error('Enter a valid test email address.');
  let quantity=0,total=0;
  const items=input.items.map(item=>{
    const product=catalog.get(clean(item.slug,80)),size=clean(item.size,30),count=Number(item.quantity);
    if(!product||!['50 ml','75 ml — demo +$18'].includes(size)||!Number.isInteger(count)||count<1||count>9) throw new Error('The demo cart contains an invalid item.');
    const unitPrice=product.price+(size.startsWith('75')?18:0),lineTotal=unitPrice*count;
    quantity+=count;total+=lineTotal;
    return {name:product.name,size,quantity:count,unitPrice,lineTotal};
  });
  return {customer,items,quantity,total,payment:clean(input.payment,60)||'Not selected',notes:clean(input.notes,1000)||'None'};
}

export function createOrderNumber(now=new Date()) {
  const stamp=now.toISOString().replace(/\D/g,'').slice(2,14);
  return `DEMO-${stamp}-${Math.floor(100+Math.random()*900)}`;
}

export function createEmailMessages(order,orderNumber,config) {
  const itemText=order.items.map(item=>`${item.name} — ${item.size} × ${item.quantity} — $${item.lineTotal.toFixed(2)}`).join('\n');
  const itemHtml=order.items.map(item=>`<li style="margin:8px 0">${escapeHtml(item.name)} — ${escapeHtml(item.size)} × ${item.quantity} — $${item.lineTotal.toFixed(2)}</li>`).join('');
  const frame=content=>`<div style="margin:0;background:#fffaf2;padding:28px;font-family:Arial,sans-serif;color:#2a2226"><div style="max-width:640px;margin:auto;background:#fff;border:1px solid #eadfce"><div style="background:#4b1728;color:#fff;padding:26px 30px"><div style="color:#d6b36a;font-size:12px;font-weight:700;letter-spacing:2px">VELOURA • DEMO ONLY</div><h1 style="font-family:Georgia,serif;font-weight:500;margin:8px 0 0">Test order confirmation</h1></div><div style="padding:28px 30px">${content}<p style="margin-top:28px;padding-top:18px;border-top:1px solid #eadfce;color:#6b5d63;font-size:13px">No payment was processed and no real purchase was created.</p></div></div></div>`;
  const customerBody=frame(`<p>Thank you, ${escapeHtml(order.customer.name)}. Your fictional Veloura test order has been recorded.</p><p><strong>${escapeHtml(orderNumber)}</strong></p><ul style="padding-left:20px">${itemHtml}</ul><p style="font-size:19px"><strong>Demo total: $${order.total.toFixed(2)}</strong></p>`);
  const storeBody=frame(`<p>A new fictional test order was submitted.</p><p><strong>${escapeHtml(orderNumber)}</strong></p><ul style="padding-left:20px">${itemHtml}</ul><p><strong>Demo total: $${order.total.toFixed(2)}</strong></p><h2 style="font-family:Georgia,serif;color:#4b1728">Test customer</h2><p>${escapeHtml(order.customer.name)}<br>${escapeHtml(order.customer.email)}<br>${escapeHtml(order.customer.phone)}<br>${escapeHtml(order.customer.address)}<br>${escapeHtml(order.customer.city)}, ${escapeHtml(order.customer.country)}</p><p><strong>Simulated payment:</strong> ${escapeHtml(order.payment)}</p><p><strong>Notes:</strong> ${escapeHtml(order.notes)}</p>`);
  const footer='\n\nNo payment was processed and no real purchase was created.';
  return [
    {to:config.notificationEmail,subject:`[DEMO] Veloura test order ${orderNumber}`,text:`VELOURA DEMO — TEST ORDER ONLY\n\n${orderNumber}\n\n${itemText}\n\nDemo total: $${order.total.toFixed(2)}\n\nCustomer: ${order.customer.name}\n${order.customer.email}\n${order.customer.phone}\n${order.customer.address}\n${order.customer.city}, ${order.customer.country}${footer}`,html:storeBody},
    {to:order.customer.email,subject:`[DEMO] Your Veloura test order ${orderNumber}`,text:`VELOURA DEMO — TEST ORDER ONLY\n\nThank you, ${order.customer.name}. Your fictional test order was recorded.\n\n${orderNumber}\n\n${itemText}\n\nDemo total: $${order.total.toFixed(2)}${footer}`,html:customerBody}
  ];
}

export function sheetRow(order,orderNumber,emailStatus='Pending') {
  const googleDateSerial=Date.now()/86400000+25569;
  return [orderNumber,googleDateSerial,order.customer.name,order.customer.email,order.customer.phone,order.customer.address,order.customer.city,order.customer.country,order.items.map(item=>`${item.name} — ${item.size} × ${item.quantity}`).join('\n'),order.quantity,order.total,order.payment,order.notes,'Recorded',emailStatus];
}
