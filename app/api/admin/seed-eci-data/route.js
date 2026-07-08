import { NextResponse } from 'next/server';
import { adminAuth, adminDb } from '@/lib/firebase/server';
import { promises as fs } from 'fs';
import path from 'path';

export async function POST(req) {
  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized: Missing token' }, { status: 401 });
    }

    const token = authHeader.split('Bearer ')[1];
    
    if (!adminAuth || !adminDb) {
      return NextResponse.json({ error: 'Firebase Admin not initialized' }, { status: 500 });
    }

    // Verify token
    const decodedToken = await adminAuth.verifyIdToken(token);
    const uid = decodedToken.uid;

    // Verify admin
    const userSnap = await adminDb.collection('users').doc(uid).get();
    if (!userSnap.exists || userSnap.data().role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden: Admin role required' }, { status: 403 });
    }

    // Parse seeding constraints from body
    const body = await req.json().catch(() => ({}));
    const state = body.state || 'Delhi';
    const limit = body.limit || '5';

    // Resolve eci_mirror.json path and load constituencies dynamically
    const mirrorPath = path.join(process.cwd(), 'data', 'eci_mirror.json');
    const mirrorData = await fs.readFile(mirrorPath, 'utf8');
    const allConstituencies = JSON.parse(mirrorData);

    // Filter by target state
    let filteredConstituencies = allConstituencies.filter(
      (c) => c.state.toLowerCase() === state.toLowerCase()
    );

    // Restrict output length based on limit parameter
    if (limit !== 'all') {
      const parsedLimit = parseInt(limit, 10);
      if (!isNaN(parsedLimit)) {
        filteredConstituencies = filteredConstituencies.slice(0, parsedLimit);
      }
    }

    if (filteredConstituencies.length === 0) {
      return NextResponse.json({
        success: false,
        error: `No constituencies found matching target state: ${state}`
      }, { status: 400 });
    }

    // Bulk-write using Firestore Batch
    const batch = adminDb.batch();
    filteredConstituencies.forEach((c) => {
      const docRef = adminDb.collection('constituencies').doc(c.eci_code);
      batch.set(docRef, {
        ...c,
        mla_ruling_period: c.mla_ruling_period || '2025 - 2030',
        active: true,
        created_at: new Date().toISOString()
      });
    });

    await batch.commit();

    return NextResponse.json({ 
      success: true, 
      message: `ECI database successfully seeded with ${filteredConstituencies.length} ${state} constituencies.`
    });

  } catch (error) {
    console.error("Seed ECI database route error:", error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}
