import { NextResponse } from 'next/server';
import { adminAuth, adminDb } from '@/lib/firebase/server';

export async function POST(req) {
  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized: Missing token' }, { status: 401 });
    }

    const token = authHeader.split('Bearer ')[1];
    
    if (!adminAuth || !adminDb) {
      return NextResponse.json({ error: 'Firebase Admin not initialized properly' }, { status: 500 });
    }

    // Verify token
    const decodedToken = await adminAuth.verifyIdToken(token);
    const uid = decodedToken.uid;

    // Verify admin role in Firestore
    const userSnap = await adminDb.collection('users').doc(uid).get();
    if (!userSnap.exists || userSnap.data().role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden: Admin role required' }, { status: 403 });
    }

    // Perform bulk delete of issues
    const issuesRef = adminDb.collection('issues');
    const issuesSnapshot = await issuesRef.get();
    const batch = adminDb.batch();
    
    issuesSnapshot.docs.forEach((doc) => {
      batch.delete(doc.ref);
    });

    // Perform bulk delete of notifications
    const notificationsRef = adminDb.collection('notifications');
    const notificationsSnapshot = await notificationsRef.get();
    
    notificationsSnapshot.docs.forEach((doc) => {
      batch.delete(doc.ref);
    });

    await batch.commit();

    return NextResponse.json({ 
      success: true, 
      message: `Cleared ${issuesSnapshot.size} issues and ${notificationsSnapshot.size} notifications successfully.`
    });

  } catch (error) {
    console.error("Flush database route error:", error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}
