import crypto from 'crypto';
import {validResetPassword} from '@/lib/passwordPolicy';
import bcrypt from 'bcryptjs';
import Admin from '@/models/Admin';
import Client from '@/models/Client';
import Vendor from '@/models/Vendor';
import Reset from '@/models/PasswordReset';
import {sendResetLink} from '@/lib/mailer';
import {resetBase,mailErrorMessage} from '@/lib/mailConfig';
const models={admin:Admin,client:Client,vendor:Vendor};
const hash=t=>crypto.createHash('sha256').update(t).digest('hex');
const accountFilter=(role,email)=>({email:{ $regex:'^'+email.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$', $options:'i' },...(role==='vendor'?{status:'approved'}:{})});
export async function requestReset(role,inputEmail,accountId){
 const Model=models[role];if(!Model)return 'not-found';
 const email=String(inputEmail||'').trim().toLowerCase();
 const account=await Model.findOne({...accountFilter(role,email),...(accountId?{_id:accountId}:{})}).select('_id email');
 if(!account)return 'not-found';
 const link=new URL('/reset-password',resetBase());
 const token=crypto.randomBytes(32).toString('hex');const digest=hash(token);const now=new Date();
 // A unique role/email index makes concurrent requests respect the cooldown.
 try{await Reset.findOneAndUpdate({role,email,$or:[{updatedAt:{$lt:new Date(now.getTime()-60000)}},{expiresAt:{$lt:now}}]},{$set:{accountId:account._id,hash:digest,expiresAt:new Date(now.getTime()+30*60000)}},{upsert:true,new:true,setDefaultsOnInsert:true});}
 catch(e){if(e.code===11000)return 'cooldown';throw e;}
 link.searchParams.set('role',role);link.searchParams.set('token',token);
 try{await sendResetLink({to:account.email,link:link.toString()});return 'sent';}
 catch(e){await Reset.deleteOne({role,email,hash:digest});console.error('Password reset delivery failed:',e.code||'UNKNOWN',e.responseCode||'',mailErrorMessage(e));throw e;}
}
export async function completeReset(role,token,password){
 if(!models[role]||typeof token!=='string'||! /^[a-f0-9]{64}$/.test(token)||!validResetPassword(role,password))return false;
 const nextPassword=await bcrypt.hash(password,12);
 const record=await Reset.findOneAndDelete({role,hash:hash(token),expiresAt:{$gt:new Date()}});
 if(!record)return false;
 try{const result=await models[role].updateOne({...accountFilter(role,record.email),...(record.accountId?{_id:record.accountId}:{})},{$set:{password:nextPassword}});return !!result.matchedCount;}catch(e){try{await Reset.updateOne({role,email:record.email},{$setOnInsert:{role,email:record.email,accountId:record.accountId,hash:record.hash,expiresAt:record.expiresAt}},{upsert:true});}catch{}throw e;}
}
