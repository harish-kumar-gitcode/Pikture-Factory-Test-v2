import crypto from 'crypto';
import DriveIntegration from '@/models/DriveIntegration';

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive';
const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const USERINFO_URL = 'https://www.googleapis.com/oauth2/v3/userinfo';
const FOLDER_MIME = 'application/vnd.google-apps.folder';

function clientId() {
  return process.env.GOOGLE_DRIVE_CLIENT_ID || '';
}
function clientSecret() {
  return process.env.GOOGLE_DRIVE_CLIENT_SECRET || '';
}
export function driveRedirectUri() {
  return process.env.GOOGLE_DRIVE_REDIRECT_URI || `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/admin/google-drive/callback`;
}
export function driveConfigured() {
  return Boolean(clientId() && clientSecret());
}

export function createDriveOAuthState() {
  return crypto.randomBytes(24).toString('hex');
}

export function getDriveAuthorizationUrl(state) {
  const params = new URLSearchParams({
    client_id: clientId(),
    redirect_uri: driveRedirectUri(),
    response_type: 'code',
    access_type: 'offline',
    prompt: 'consent',
    scope: `${DRIVE_SCOPE} openid email`,
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeCode(code) {
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId(),
      client_secret: clientSecret(),
      redirect_uri: driveRedirectUri(),
      grant_type: 'authorization_code',
    }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error_description || data.error || 'Google authorization failed.');
  return data;
}

let cachedToken;
export class DriveError extends Error {
  constructor(message, code, status=503) { super(message); this.code=code; this.status=status; }
}
async function getAccessToken(integration) {
  if (!driveConfigured()) throw new DriveError('Google Drive OAuth credentials are missing. Check Admin Settings.', 'DRIVE_CONFIG');
  if (!integration?.refreshToken) throw new DriveError('Connect Google Drive in Admin Settings.', 'DRIVE_RECONNECT', 409);
  const key=crypto.createHash('sha256').update(integration.refreshToken+clientId()+clientSecret()).digest('hex');
  if(cachedToken?.key===key && cachedToken.expires>Date.now()) return cachedToken.token;
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId(),
      client_secret: clientSecret(),
      refresh_token: integration.refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  const data = await response.json();
  if (!response.ok) {
    if(data.error==='invalid_grant') throw new DriveError('Google authorization expired or was revoked. Reconnect the same account in Admin Settings.', 'DRIVE_RECONNECT',409);
    if(data.error==='invalid_client') throw new DriveError('Google OAuth client credentials are invalid. Check the server configuration.', 'DRIVE_CONFIG');
    throw new DriveError('Google could not refresh access. Try again or check Google Cloud configuration.', 'DRIVE_TOKEN');
  }
  if(!data.access_token) throw new DriveError('Google did not provide an access token.', 'DRIVE_TOKEN');
  cachedToken={key,token:data.access_token,expires:Date.now()+Math.max(0,Number(data.expires_in||3600)-90)*1000};
  return data.access_token;
}

export async function getDriveIntegration() {
  return DriveIntegration.findOne({ provider: 'google_drive' });
}

export async function revokeDriveConnection(refreshToken) {
  if (!refreshToken) return;
  try {
    await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(refreshToken)}`, { method: 'POST' });
  } catch (error) {
    console.warn('Google Drive token revoke warning:', error.message);
  }
}

async function driveFetch(path, options = {}) {
  const integration = await getDriveIntegration();
  if (!integration) throw new DriveError('Google Drive is not connected. Open Admin Settings to connect.', 'DRIVE_RECONNECT',409);
  const accessToken = await getAccessToken(integration);
  const response = await fetch(`${DRIVE_API}${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${accessToken}`, ...(options.headers || {}) },
  });
  if (!response.ok) {
    let message = `Google Drive request failed (${response.status}).`;
    try {
      const body = await response.json();
      message = body?.error?.message || message;
    } catch {}
    if(response.status===401){cachedToken=null;throw new DriveError('Google rejected access. Retry, then reconnect the storage account if needed.', 'DRIVE_RECONNECT',409);}
    if(response.status===404)throw new DriveError('The Drive folder is missing or inaccessible. Restore it or reconnect the original storage account.', 'DRIVE_FOLDER_MISSING',404);
    if(response.status===403)throw new DriveError('Google denied this operation: '+message, 'DRIVE_PERMISSION',403);
    throw new DriveError(message,'DRIVE_API',response.status===429?429:503);
  }
  return response;
}

async function driveJson(path, options = {}) {
  const response = await driveFetch(path, options);
  return response.json();
}

export async function checkDriveConnection(){
  cachedToken=null;
  const data=await driveJson('/about?fields=user(emailAddress,displayName)');
  return data.user;
}
export async function getDriveUserInfo(accessToken) {
  const response = await fetch(USERINFO_URL, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!response.ok) return {};
  return response.json();
}

export async function saveDriveConnection({ refreshToken, accessToken, adminId }) {
  let accountEmail = '';
  if (accessToken) accountEmail = (await getDriveUserInfo(accessToken)).email || '';
  const expectedEmail = (process.env.GOOGLE_DRIVE_ACCOUNT_EMAIL || '').trim().toLowerCase();
  if (expectedEmail && accountEmail.toLowerCase() !== expectedEmail) {
    throw new Error(`Please connect the ${expectedEmail} Google account. You connected ${accountEmail}.`);
  }
  const previous=await getDriveIntegration();
  cachedToken=null;
  const update = {
    ...(previous && previous.accountEmail!==accountEmail?{rootFolderId:'',rootFolderUrl:''}:{}),
    refreshToken,
    accountEmail,
    connectedBy: adminId || null,
    connectedAt: new Date(),
  };
  return DriveIntegration.findOneAndUpdate({ provider: 'google_drive' }, update, { upsert: true, new: true, setDefaultsOnInsert: true });
}

async function findFolderByName(name, parentId = '') {
  const escaped = name.replace(/'/g, "\\'");
  let q = `name = '${escaped}' and mimeType = '${FOLDER_MIME}' and trashed = false`;
  if (parentId) q += ` and '${parentId}' in parents`;
  else q += ` and 'root' in parents`;
  const data = await driveJson(`/files?q=${encodeURIComponent(q)}&pageSize=10&fields=files(id,name,webViewLink)`);
  return data.files?.[0] || null;
}

async function createFolder(name, parentId = '') {
  const body = { name, mimeType: FOLDER_MIME };
  if (parentId) body.parents = [parentId];
  return driveJson('/files?fields=id,name,webViewLink&supportsAllDrives=true', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function ensureFolder(name, parentId = '') {
  return (await findFolderByName(name, parentId)) || createFolder(name, parentId);
}

export async function ensurePiktureFactoryRoot() {
  const integration = await getDriveIntegration();
  if (!integration) throw new DriveError('Google Drive is not connected. Open Admin Settings to connect.', 'DRIVE_RECONNECT',409);
  if (integration.rootFolderId) return integration;
  const root = await ensureFolder('Pikture Factory');
  integration.rootFolderId = root.id;
  integration.rootFolderUrl = `https://drive.google.com/drive/folders/${root.id}`;
  await integration.save();
  return integration;
}

function safeName(value) {
  return String(value || 'Project').replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120);
}

export async function ensureProjectDriveFolders(project, vendorEmail = '') {
  const integration = await ensurePiktureFactoryRoot();
  const clientName = project.client?.name || 'Client';
  const date = project.eventDate ? new Date(project.eventDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Date TBD';
  const projectFolderName = safeName(`${project.projectCode || project._id}_${date}_${project.vendor?.vendorCode || project.vendorCode || 'VENDOR'}_${clientName}`);
  const projectFolder = project.drive?.projectFolderId ? await getDriveFile(project.drive.projectFolderId) : await ensureFolder(projectFolderName, integration.rootFolderId);
  if(projectFolder.trashed)throw new DriveError('Project folder is in the trash. Restore it in Google Drive.', 'DRIVE_FOLDER_MISSING',404);
  const raw = await ensureFolder('RAW', projectFolder.id);
  const edited = await ensureFolder('EDITED', projectFolder.id);

  if (vendorEmail) {
    // Share the project root with the assigned vendor. Access inherited by RAW,
    // EDITED and every future subfolder means the vendor can work normally in Drive.
    await shareDriveFolderWithUser(projectFolder.id, vendorEmail, 'writer');
  }

  return {
    projectFolderId: projectFolder.id,
    projectFolderUrl: `https://drive.google.com/drive/folders/${projectFolder.id}`,
    rawFolderId: raw.id,
    rawFolderUrl: `https://drive.google.com/drive/folders/${raw.id}`,
    editedFolderId: edited.id,
    editedFolderUrl: `https://drive.google.com/drive/folders/${edited.id}`,
    folderName: projectFolderName,
  };
}

export async function listFolderChildren(folderId) {
  const q = `'${folderId}' in parents and trashed = false`;
  let pageToken = '';
  const files = [];
  do {
    const params = new URLSearchParams({
      q,
      pageSize: '100',
      supportsAllDrives:'true', includeItemsFromAllDrives:'true',
      orderBy: 'folder,name',
      fields: 'nextPageToken,files(id,name,mimeType,size,modifiedTime,webViewLink,thumbnailLink,parents)',
    });
    if (pageToken) params.set('pageToken', pageToken);
    const data = await driveJson(`/files?${params.toString()}`);
    files.push(...(data.files || []));
    pageToken = data.nextPageToken || '';
  } while (pageToken);
  return files;
}

export async function listDriveTree(rootFolderId) {
  const output = [];
  async function walk(folderId, path = '') {
    const children = await listFolderChildren(folderId);
    for (const file of children) {
      const nextPath = path ? `${path}/${file.name}` : file.name;
      if (file.mimeType === FOLDER_MIME) {
        await walk(file.id, nextPath);
      } else {
        output.push({ ...file, folderPath: path });
      }
    }
  }
  await walk(rootFolderId);
  return output;
}

export async function listDriveFolders(rootFolderId) {
  const output = [];
  async function walk(folderId, path = '', parentId = '') {
    const children = await listFolderChildren(folderId);
    for (const file of children) {
      if (file.mimeType !== FOLDER_MIME) continue;
      const nextPath = path ? `${path}/${file.name}` : file.name;
      output.push({
        id: file.id,
        name: file.name,
        parentId: folderId,
        path: nextPath,
        webViewLink: file.webViewLink || `https://drive.google.com/drive/folders/${file.id}`,
      });
      await walk(file.id, nextPath, file.id);
    }
  }
  await walk(rootFolderId, '', rootFolderId);
  return output;
}

export async function createDriveFolder(name, parentId) {
  const cleanName = safeName(name);
  if (!cleanName) throw new Error('Folder name is required.');
  if (!parentId) throw new Error('A parent folder is required.');
  return createFolder(cleanName, parentId);
}


export async function copyDriveFile(fileId, name, parentId) {
  if (!fileId || !parentId) throw new Error('A source file and destination folder are required.');
  return driveJson(`/files/${encodeURIComponent(fileId)}/copy?fields=id,name,mimeType,size,modifiedTime,webViewLink,thumbnailLink,parents`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: safeName(name), parents: [parentId] }),
  });
}

export async function getFolderPermissionForEmail(folderId, email) {
  if (!folderId || !email) return null;
  const params = new URLSearchParams({ fields: 'permissions(id,type,emailAddress,role)', pageSize: '100', supportsAllDrives:'true' });
  const data = await driveJson(`/files/${encodeURIComponent(folderId)}/permissions?${params.toString()}`);
  return (data.permissions || []).find((p) =>
    p.type === 'user' && String(p.emailAddress || '').toLowerCase() === String(email).trim().toLowerCase()
  ) || null;
}

export async function shareDriveFolderWithUser(folderId, email, role = 'reader') {
  if (!folderId || !email) return null;
  const existing = await getFolderPermissionForEmail(folderId, email);
  if (existing) {
    if (['owner','organizer','fileOrganizer'].includes(existing.role) || existing.role === role || (role === 'reader' && ['writer', 'owner'].includes(existing.role))) return existing;
    try {
      return await driveFetch(`/files/${encodeURIComponent(folderId)}/permissions/${encodeURIComponent(existing.id)}?supportsAllDrives=true`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      }).then((response) => response.json());
    } catch (error) {
      console.warn(`Drive permission update warning for ${email}:`, error.message);
      throw error;
    }
  }
  try {
    return await driveFetch(`/files/${encodeURIComponent(folderId)}/permissions?sendNotificationEmail=true&supportsAllDrives=true`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'user',
        role,
        emailAddress: String(email).trim(),
        
      }),
    }).then((response) => response.json());
  } catch (error) {
    console.warn(`Drive sharing warning for ${email}:`, error.message);
    throw error;
  }
}

export async function removeDriveFolderAccess(folderId, email) {
  if (!folderId || !email) return false;
  const permission = await getFolderPermissionForEmail(folderId, email);
  if (!permission) return false;
  await driveFetch(`/files/${encodeURIComponent(folderId)}/permissions/${encodeURIComponent(permission.id)}`, { method: 'DELETE' });
  return true;
}

export async function downloadDriveFile(fileId) {
  return driveFetch(`/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`);
}

export async function getDriveFile(fileId) {
  return driveJson(`/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType,size,modifiedTime,webViewLink,thumbnailLink,parents,trashed&supportsAllDrives=true`);
}

export { FOLDER_MIME };
