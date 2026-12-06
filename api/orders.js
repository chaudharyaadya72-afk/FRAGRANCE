import { appendOrder, readGoogleConfig, updateEmailStatus } from './_google.js';
import { createEmailMessages, createOrderNumber, sheetRow, validateDemoOrder } from './_order.js';
import { readMailConfig, sendGmailMessages } from './_smtp.js';

export default async function handler(request,response) {
  response.setHeader('Cache-Control','no-store');
  if(request.method!=='POST')return response.status(405).json({error:'Method not allowed.'});
  try{
    const order=validateDemoOrder(request.body),orderNumber=createOrderNumber(),google=readGoogleConfig(),mail=readMailConfig();
    const rowNumber=await appendOrder(google,sheetRow(order,orderNumber));
    let emailStatus='Store and customer confirmations sent';
    try{await sendGmailMessages(createEmailMessages(order,orderNumber,mail),mail);}catch(error){emailStatus='Recorded — email delivery failed';await updateEmailStatus(google,rowNumber,emailStatus);throw new Error('The demo order was recorded, but confirmation email delivery failed.');}
    await updateEmailStatus(google,rowNumber,emailStatus);
    return response.status(200).json({orderNumber,total:order.total,emailStatus});
  }catch(error){console.error('Demo order error:',error.message);return response.status(400).json({error:error.message||'The demo order could not be completed.'});}
}
