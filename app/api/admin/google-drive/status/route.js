import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import { driveConfigured, getDriveIntegration, checkDriveConnection } from '@/lib/googleDrive';

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== 'admin') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  await connectDB();
  const integration = await getDriveIntegration();
  let health='disconnected', message='';
  if(integration){try{await checkDriveConnection();health='healthy';}catch(e){health='error';message=e.message;}}
  return NextResponse.json({
    health,message,
    configured: driveConfigured(),
    connected: health==='healthy', savedConnection: !!integration,
    accountEmail: integration?.accountEmail || '',
    rootFolderUrl: integration?.rootFolderUrl || '',
    connectedAt: integration?.connectedAt || null,
  });
}
