import mongoose from 'mongoose';
const schema=new mongoose.Schema({role:String,email:String,accountId:{type:mongoose.Schema.Types.ObjectId,default:null},hash:String,expiresAt:Date},{timestamps:true});schema.index({role:1,email:1},{unique:true});schema.index({expiresAt:1},{expireAfterSeconds:0});export default mongoose.models.PasswordReset||mongoose.model('PasswordReset',schema);
