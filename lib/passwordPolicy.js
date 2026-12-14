// Recovery uses the same policy on the reset page and the server.
export const minimumResetLength = role => role === 'admin' ? 10 : 8;
export function validResetPassword(role,password){
 return typeof password==='string' && password.length>=minimumResetLength(role) && new TextEncoder().encode(password).length<=72;
}
