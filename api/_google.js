import { createSign } from 'node:crypto';

const sheetName='Orders';
const headers=['Order ID','Submitted At','Customer','Email','Phone','Address','City','Country','Items','Quantity','Demo Total','Payment','Notes','Status','Email Status'];
const api='https://sheets.googleapis.com/v4/spreadsheets';
const base64url=value=>Buffer.from(value).toString('base64url');

export function readGoogleConfig(environment=process.env) {
  const required=['GOOGLE_SHEET_ID','GOOGLE_CLIENT_EMAIL','GOOGLE_PRIVATE_KEY'];
  const missing=required.filter(key=>!environment[key]);
  if(missing.length) throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  const rawSheetId=environment.GOOGLE_SHEET_ID.trim().replace(/^GOOGLE_SHEET_ID\s*=\s*/i,'').replace(/^['"`]|['"`]$/g,'');
  const urlMatch=rawSheetId.match(/\/d\/([A-Za-z0-9_-]+)/);
  const sheetId=(urlMatch?.[1]||rawSheetId).replace(/[\s\u200B-\u200D\uFEFF]/g,''),clientEmail=environment.GOOGLE_CLIENT_EMAIL.trim();
  if(!/^[A-Za-z0-9_-]{20,}$/.test(sheetId))throw new Error('GOOGLE_SHEET_ID must contain only the ID between /d/ and /edit.');
  return {sheetId,clientEmail,privateKey:environment.GOOGLE_PRIVATE_KEY.replace(/\\n/g,'\n').trim()};
}

const step=async(label,operation)=>{try{return await operation();}catch(error){throw new Error(`${label}: ${error.message}`);}};

async function accessToken(config) {
  const now=Math.floor(Date.now()/1000),header=base64url(JSON.stringify({alg:'RS256',typ:'JWT'})),claims=base64url(JSON.stringify({iss:config.clientEmail,scope:'https://www.googleapis.com/auth/spreadsheets',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600}));
  const signer=createSign('RSA-SHA256');signer.update(`${header}.${claims}`);signer.end();
  const assertion=`${header}.${claims}.${signer.sign(config.privateKey).toString('base64url')}`;
  const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion})});
  const data=await response.json();if(!response.ok)throw new Error(data.error_description||'Google authentication failed.');return data.access_token;
}

async function googleFetch(config,path,options={}) {
  const token=await accessToken(config),response=await fetch(`${api}/${config.sheetId}${path}`,{...options,headers:{authorization:`Bearer ${token}`,'content-type':'application/json',...(options.headers||{})}}),raw=await response.text();
  let data={};try{data=raw?JSON.parse(raw):{};}catch{}
  if(!response.ok)throw new Error(data.error?.message||`Google Sheets request failed (${response.status} ${response.statusText}).`);return data;
}

export async function appendOrder(config,row) {
  const metadata=await step('Reading the spreadsheet',()=>googleFetch(config,''));
  let target=metadata.sheets?.find(sheet=>sheet.properties.title===sheetName);
  if(!target){
    const request={requests:[{addSheet:{properties:{title:sheetName,index:0,gridProperties:{rowCount:1000,columnCount:15,frozenRowCount:4,hideGridlines:true}}}}]};
    const created=await step('Creating the Orders tab',()=>googleFetch(config,':batchUpdate',{method:'POST',body:JSON.stringify(request)}));
    target=created.replies[0].addSheet;
  }
  const numericId=target.properties.sheetId;
  await step('Formatting the Orders tab',()=>initializeSheet(config,numericId));
  const appended=await step('Appending the order row',()=>googleFetch(config,`/values/${encodeURIComponent(sheetName+'!A:O')}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS&includeValuesInResponse=true`,{method:'POST',body:JSON.stringify({values:[row]})}));
  const match=appended.updates?.updatedRange?.match(/!(?:[A-Z]+)(\d+):/),rowNumber=match?Number(match[1]):5;
  await step('Styling the order row',()=>styleRow(config,numericId,rowNumber));
  return rowNumber;
}

export async function updateEmailStatus(config,rowNumber,status) {
  await googleFetch(config,`/values/${encodeURIComponent(sheetName+'!O'+rowNumber)}?valueInputOption=USER_ENTERED`,{method:'PUT',body:JSON.stringify({values:[[status]]})});
}

async function initializeSheet(config,sheetId) {
  await googleFetch(config,`/values/${encodeURIComponent(sheetName+'!A1:O4')}?valueInputOption=USER_ENTERED`,{method:'PUT',body:JSON.stringify({values:[['Veloura Demo Orders'],['Fictional practice orders only • No payments or real purchases'],[],headers]})});
  const widths=[185,175,165,225,125,250,125,125,340,80,110,165,270,110,200];
  const requests=[
    {unmergeCells:{range:{sheetId,startRowIndex:0,endRowIndex:2,startColumnIndex:0,endColumnIndex:15}}},
    {mergeCells:{range:{sheetId,startRowIndex:0,endRowIndex:1,startColumnIndex:0,endColumnIndex:15},mergeType:'MERGE_ALL'}},{mergeCells:{range:{sheetId,startRowIndex:1,endRowIndex:2,startColumnIndex:0,endColumnIndex:15},mergeType:'MERGE_ALL'}},
    {repeatCell:{range:{sheetId,startRowIndex:0,endRowIndex:1,startColumnIndex:0,endColumnIndex:15},cell:{userEnteredFormat:{backgroundColor:{red:.294,green:.09,blue:.157},textFormat:{foregroundColor:{red:1,green:1,blue:1},fontFamily:'Arial',fontSize:18,bold:true},horizontalAlignment:'LEFT',verticalAlignment:'MIDDLE'}},fields:'userEnteredFormat'}},
    {repeatCell:{range:{sheetId,startRowIndex:1,endRowIndex:2,startColumnIndex:0,endColumnIndex:15},cell:{userEnteredFormat:{backgroundColor:{red:.957,green:.922,blue:.867},textFormat:{foregroundColor:{red:.37,green:.302,blue:.329},fontFamily:'Arial',fontSize:10,italic:true},horizontalAlignment:'LEFT',verticalAlignment:'MIDDLE'}},fields:'userEnteredFormat'}},
    {repeatCell:{range:{sheetId,startRowIndex:3,endRowIndex:4,startColumnIndex:0,endColumnIndex:15},cell:{userEnteredFormat:{backgroundColor:{red:.204,green:.361,blue:.29},textFormat:{foregroundColor:{red:1,green:1,blue:1},fontFamily:'Arial',fontSize:10,bold:true},wrapStrategy:'WRAP',verticalAlignment:'MIDDLE'}},fields:'userEnteredFormat'}},
    {repeatCell:{range:{sheetId,startRowIndex:4,endRowIndex:1000,startColumnIndex:0,endColumnIndex:15},cell:{userEnteredFormat:{textFormat:{foregroundColor:{red:.165,green:.133,blue:.149},fontFamily:'Arial',fontSize:10},wrapStrategy:'WRAP',verticalAlignment:'TOP'}},fields:'userEnteredFormat.textFormat,userEnteredFormat.wrapStrategy,userEnteredFormat.verticalAlignment'}},
    {repeatCell:{range:{sheetId,startRowIndex:4,endRowIndex:1000,startColumnIndex:1,endColumnIndex:2},cell:{userEnteredFormat:{numberFormat:{type:'DATE_TIME',pattern:'mmm d, yyyy h:mm AM/PM'}}},fields:'userEnteredFormat.numberFormat'}},
    {repeatCell:{range:{sheetId,startRowIndex:4,endRowIndex:1000,startColumnIndex:10,endColumnIndex:11},cell:{userEnteredFormat:{numberFormat:{type:'CURRENCY',pattern:'$0.00'}}},fields:'userEnteredFormat.numberFormat'}},
    {repeatCell:{range:{sheetId,startRowIndex:4,endRowIndex:1000,startColumnIndex:9,endColumnIndex:11},cell:{userEnteredFormat:{horizontalAlignment:'CENTER'}},fields:'userEnteredFormat.horizontalAlignment'}},
    {repeatCell:{range:{sheetId,startRowIndex:4,endRowIndex:1000,startColumnIndex:13,endColumnIndex:15},cell:{userEnteredFormat:{horizontalAlignment:'CENTER'}},fields:'userEnteredFormat.horizontalAlignment'}},
    {updateSheetProperties:{properties:{sheetId,gridProperties:{frozenRowCount:4,frozenColumnCount:0,hideGridlines:true},tabColor:{red:.294,green:.09,blue:.157}},fields:'gridProperties.frozenRowCount,gridProperties.frozenColumnCount,gridProperties.hideGridlines,tabColor'}},
    {updateDimensionProperties:{range:{sheetId,dimension:'ROWS',startIndex:0,endIndex:1},properties:{pixelSize:38},fields:'pixelSize'}},{updateDimensionProperties:{range:{sheetId,dimension:'ROWS',startIndex:1,endIndex:2},properties:{pixelSize:28},fields:'pixelSize'}},{updateDimensionProperties:{range:{sheetId,dimension:'ROWS',startIndex:2,endIndex:3},properties:{pixelSize:12},fields:'pixelSize'}},{updateDimensionProperties:{range:{sheetId,dimension:'ROWS',startIndex:3,endIndex:4},properties:{pixelSize:38},fields:'pixelSize'}},
    ...widths.map((pixelSize,index)=>({updateDimensionProperties:{range:{sheetId,dimension:'COLUMNS',startIndex:index,endIndex:index+1},properties:{pixelSize},fields:'pixelSize'}})),
    {setBasicFilter:{filter:{range:{sheetId,startRowIndex:3,endRowIndex:4,startColumnIndex:0,endColumnIndex:15}}}}
  ];
  await googleFetch(config,':batchUpdate',{method:'POST',body:JSON.stringify({requests})});
}

async function styleRow(config,sheetId,rowNumber) {
  const start=rowNumber-1,background=rowNumber%2===0?{red:.984,green:.965,blue:.933}:{red:1,green:1,blue:1};
  const requests=[
    {repeatCell:{range:{sheetId,startRowIndex:start,endRowIndex:start+1,startColumnIndex:0,endColumnIndex:15},cell:{userEnteredFormat:{backgroundColor:background,textFormat:{foregroundColor:{red:.165,green:.133,blue:.149},fontFamily:'Arial',fontSize:10},wrapStrategy:'WRAP',verticalAlignment:'TOP'}},fields:'userEnteredFormat'}},
    {repeatCell:{range:{sheetId,startRowIndex:start,endRowIndex:start+1,startColumnIndex:1,endColumnIndex:2},cell:{userEnteredFormat:{numberFormat:{type:'DATE_TIME',pattern:'mmm d, yyyy h:mm AM/PM'}}},fields:'userEnteredFormat.numberFormat'}},
    {repeatCell:{range:{sheetId,startRowIndex:start,endRowIndex:start+1,startColumnIndex:8,endColumnIndex:9},cell:{userEnteredFormat:{wrapStrategy:'WRAP'}},fields:'userEnteredFormat.wrapStrategy'}},
    {repeatCell:{range:{sheetId,startRowIndex:start,endRowIndex:start+1,startColumnIndex:10,endColumnIndex:11},cell:{userEnteredFormat:{numberFormat:{type:'CURRENCY',pattern:'$0.00'}}},fields:'userEnteredFormat.numberFormat'}},
    {repeatCell:{range:{sheetId,startRowIndex:start,endRowIndex:start+1,startColumnIndex:13,endColumnIndex:14},cell:{userEnteredFormat:{backgroundColor:{red:.89,green:.941,blue:.914},textFormat:{foregroundColor:{red:.157,green:.333,blue:.255},bold:true},horizontalAlignment:'CENTER'}},fields:'userEnteredFormat'}},
    {updateDimensionProperties:{range:{sheetId,dimension:'ROWS',startIndex:start,endIndex:start+1},properties:{pixelSize:72},fields:'pixelSize'}},
    {setBasicFilter:{filter:{range:{sheetId,startRowIndex:3,endRowIndex:start+1,startColumnIndex:0,endColumnIndex:15}}}}
  ];
  await googleFetch(config,':batchUpdate',{method:'POST',body:JSON.stringify({requests})});
}
