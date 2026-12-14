import {NextResponse} from 'next/server';
import {getSession} from '@/lib/auth';
import {verifyMailConnection,mailDiagnosticInfo,sendTestMail} from '@/lib/mailer';
import {resetBase,mailErrorMessage} from '@/lib/mailConfig';
export const runtime='nodejs';
export const maxDuration=60;
export const dynamic='force-dynamic';
async function diagnose(send){
 if((await getSession())?.role!=='admin')return NextResponse.json({error:'Unauthorized'},{status:403});
 let config;
 try{
  config=mailDiagnosticInfo();
  await verifyMailConnection();
  let url=null,urlError=null;try{url=resetBase();}catch(e){urlError=mailErrorMessage(e);}
  const recipient=send?await sendTestMail():null;
  return NextResponse.json({success:!urlError,config,resetUrl:url,resetUrlError:urlError,message:(send?`Test email accepted by SMTP for ${recipient}. Check your inbox and spam.`:'SMTP authentication successful.')+(urlError?' Reset URL problem: '+urlError:' Reset URL: '+url)});
 }catch(e){console.error('SMTP diagnostic:',e.code||'UNKNOWN',e.responseCode||'',mailErrorMessage(e));return NextResponse.json({error:mailErrorMessage(e),config,code:e.code||'UNKNOWN'},{status:503});}
}
export async function GET(){return diagnose(false);}
export async function POST(){return diagnose(true);}
