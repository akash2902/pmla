import { create } from 'zustand';
import { db } from '@/lib/firebase/client';
import { pushNotification } from './useNotificationStore';
import { useAuthStore } from './useAuthStore';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  doc, 
  arrayUnion, 
  arrayRemove,
  increment,
  getDoc,
  deleteDoc
} from 'firebase/firestore';

// Client session tracking helper for unique upvoting
export function getClientSessionId() {
  if (typeof window === 'undefined') return 'server-side';
  let sid = localStorage.getItem('jan_sampark_session_id');
  if (!sid) {
    sid = 'sid_' + Math.random().toString(36).substring(2, 15) + '_' + Date.now();
    localStorage.setItem('jan_sampark_session_id', sid);
  }
  return sid;
}

// Anonymous rate limiter (max 10 votes per hour per device)
function checkVoteRateLimit() {
  if (typeof window === 'undefined') return true;
  const now = Date.now();
  const raw = localStorage.getItem('jan_sampark_vote_timestamps');
  let timestamps = raw ? JSON.parse(raw) : [];
  
  // Keep only timestamps in the last 1 hour
  timestamps = timestamps.filter(t => now - t < 3600000);
  
  if (timestamps.length >= 10) {
    return false;
  }
  
  timestamps.push(now);
  localStorage.setItem('jan_sampark_vote_timestamps', JSON.stringify(timestamps));
  return true;
}

export const PALAM_WARDS = [
  "Ward 135 - Palam Village",
  "Ward 136 - Raj Nagar",
  "Ward 137 - Sadh Nagar",
  "Ward 138 - Manglapuri",
  "Ward 139 - Nasirpur",
  "Ward 140 - Mahavir Enclave"
];

export const useIssueStore = create((set, get) => ({
  issues: [],
  activeCategory: 'All',
  reputationScore: 85,
  reputationLevel: "Active Citizen",
  selectedIssueId: null,
  isReportModalOpen: false,
  isDiscussionOpen: false,
  isPendingOpen: false,
  unsubscribeIssues: null,
  undoAction: null,

  setActiveCategory: (category) => set({ activeCategory: category }),
  
  setSelectedIssueId: (id) => set({ 
    selectedIssueId: id,
    isDiscussionOpen: id !== null 
  }),

  setReportModalOpen: (isOpen) => set({ isReportModalOpen: isOpen }),
  setDiscussionOpen: (isOpen) => set({ isDiscussionOpen: isOpen, selectedIssueId: isOpen ? get().selectedIssueId : null }),
  setPendingOpen: (isOpen) => set({ isPendingOpen: isOpen }),
  
  setUndoAction: (action) => set({ undoAction: action }),
  
  triggerUndo: async () => {
    const action = get().undoAction;
    if (!action) return;
    
    if (action.timerId) {
      clearTimeout(action.timerId);
    }
    
    try {
      const docRef = doc(db, 'issues', action.issueId);
      await deleteDoc(docRef);
      
      set((state) => ({
        undoAction: null,
        notifications: [
          { id: Date.now(), text: `Issue "${action.title}" submission was successfully undone.`, type: "alert", time: "Just now", read: false },
          ...state.notifications
        ]
      }));
    } catch (e) {
      console.error("Failed to delete issue during undo:", e);
    }
  },

  // Subscribe to real-time updates from Firestore for issues in active constituency
  subscribeIssues: (constituencyId) => {
    // Unsubscribe previous listener if active
    const currentUnsub = get().unsubscribeIssues;
    if (currentUnsub) {
      currentUnsub();
    }

    if (!constituencyId) {
      set({ issues: [], unsubscribeIssues: null });
      return;
    }

    const q = constituencyId === 'GLOBAL'
      ? query(collection(db, 'issues'))
      : query(
          collection(db, 'issues'),
          where('constituency_id', '==', constituencyId)
        );

    const unsub = onSnapshot(q, (snapshot) => {
      const list = [];
      const sessionId = getClientSessionId();
      snapshot.forEach((doc) => {
        const data = doc.data();
        list.push({ 
          id: doc.id, 
          ...data,
          hasUpvoted: data.voters ? data.voters.includes(sessionId) : false
        });
      });
      // Sort: high upvotes and recency first
      list.sort((a, b) => b.upvotes - a.upvotes || new Date(b.created_at) - new Date(a.created_at));
      set({ issues: list });
    }, (error) => {
      console.error("Firestore issue subscription failed:", error);
    });

    set({ unsubscribeIssues: unsub });
  },

  // Save new issue to Firestore
  addIssue: async (issueData) => {
    // Category mapping keywords
    let category = "Safety";
    const text = (issueData.title + " " + issueData.description).toLowerCase();
    if (text.includes("light") || text.includes("wire") || text.includes("transformer") || text.includes("power") || text.includes("bijli")) category = "Electricity";
    else if (text.includes("water") || text.includes("pipe") || text.includes("leak") || text.includes("jal") || text.includes("pani")) category = "Water";
    else if (text.includes("road") || text.includes("pothole") || text.includes("path") || text.includes("sadak")) category = "Roads";
    else if (text.includes("drain") || text.includes("sewer") || text.includes("overflow") || text.includes("gutter")) category = "Drainage";
    else if (text.includes("garbage") || text.includes("waste") || text.includes("trash") || text.includes("dump") || text.includes("kachra")) category = "Garbage";

    const sessionId = getClientSessionId();
    const newIssue = {
      constituency_id: issueData.constituency_id || "DL-VS-37",
      title: issueData.title,
      category,
      description: issueData.description,
      status: "Open",
      lat: issueData.lat + (Math.random() - 0.5) * 0.0006,
      lng: issueData.lng + (Math.random() - 0.5) * 0.0006,
      ward: issueData.ward || "Ward 135 - Palam Village",
      upvotes: 1,
      voters: [sessionId],
      image: issueData.image || "https://images.unsplash.com/photo-1584824486509-112e4181ff6b?auto=format&fit=crop&w=600&q=80",
      eta: "Under Review by Ward Office",
      verificationVotes: { yes: 0, no: 0, voters: [] },
      timeline: [
        { status: "Open", note: "Submitted by Citizen", time: new Date().toISOString() },
        { status: "Open", note: `Auto-Category: ${category}`, time: new Date().toISOString() }
      ],
      discussion: [],
      created_at: new Date().toISOString()
    };

    try {
      const docRef = await addDoc(collection(db, 'issues'), newIssue);
      
      // Push real-time Firestore notification
      await pushNotification(
        newIssue.constituency_id, 
        `New issue reported: "${newIssue.title}" in ${newIssue.ward}`, 
        'alert'
      );

      return { id: docRef.id, ...newIssue };
    } catch (e) {
      console.error("Error creating issue in Firestore:", e);
      return null;
    }
  },

  // Upvote/retract issue in Firestore using session ID tracking and rate limiting
  upvoteIssue: async (issueId) => {
    const issue = get().issues.find(i => i.id === issueId);
    if (!issue) return;

    const sessionId = getClientSessionId();
    const voters = issue.voters || [];
    const hasUpvoted = voters.includes(sessionId);

    // If voting (not retracting), check rate limiter
    if (!hasUpvoted && !checkVoteRateLimit()) {
      alert("Rate limit exceeded: You can cast up to 10 votes per hour to prevent spam.");
      return;
    }

    try {
      const docRef = doc(db, 'issues', issueId);
      await updateDoc(docRef, {
        upvotes: increment(hasUpvoted ? -1 : 1),
        voters: hasUpvoted ? arrayRemove(sessionId) : arrayUnion(sessionId)
      });

      // Push real-time Firestore notification
      if (!hasUpvoted) {
        await pushNotification(
          issue.constituency_id,
          `Community upvoted: "${issue.title}" has now gained ${voters.length + 1} upvotes.`,
          'upvote'
        );
      }

      // Reputation reward (+2 for upvoting, -2 for retracting)
      const scoreBonus = hasUpvoted ? -2 : 2;
      set((state) => {
        const newScore = state.reputationScore + scoreBonus;
        const newLevel = newScore > 150 ? "Civic Guardian" : newScore > 100 ? "Community Builder" : "Active Citizen";
        return { reputationScore: newScore, reputationLevel: newLevel };
      });
    } catch (e) {
      console.error("Error updating upvote state in Firestore:", e);
    }
  },

  // Add comment to Firestore issue
  addComment: async (issueId, text, proofImage = null) => {
    const issue = get().issues.find(i => i.id === issueId);
    if (!issue) return;

    const { userProfile } = useAuthStore.getState();
    const displayName = userProfile ? userProfile.displayName : "Guest Citizen";
    const rawRole = userProfile ? userProfile.role : "citizen";
    const roleName = rawRole === 'yuvanaeta' ? 'Yuva Neta' : rawRole === 'mla' ? 'MLA' : rawRole === 'admin' ? 'Admin' : 'Citizen';
    const avatar = userProfile?.avatar || '';

    const newComment = {
      id: Date.now(),
      author: displayName,
      avatar: avatar,
      role: roleName,
      text,
      time: new Date().toISOString(),
      proof: proofImage,
      replies: []
    };

    try {
      const docRef = doc(db, 'issues', issueId);
      await updateDoc(docRef, {
        discussion: arrayUnion(newComment)
      });

      // Push real-time Firestore notification
      await pushNotification(
        issue.constituency_id,
        `New public update posted on "${issue.title}": "${text.substring(0, 30)}..."`,
        'alert'
      );

      // Discussion reputation reward
      set((state) => {
        const newScore = state.reputationScore + 3;
        const newLevel = newScore > 150 ? "Civic Guardian" : newScore > 100 ? "Community Builder" : "Active Citizen";
        return { reputationScore: newScore, reputationLevel: newLevel };
      });
    } catch (e) {
      console.error("Error adding comment to Firestore:", e);
    }
  },

  // Add reply to comment in Firestore
  addReply: async (issueId, commentId, text) => {
    const issue = get().issues.find(i => i.id === issueId);
    if (!issue) return;

    const updatedDiscussion = issue.discussion.map((comment) => {
      if (comment.id === commentId) {
        const newReply = {
          id: Date.now(),
          author: "You (Citizen)",
          role: "Citizen",
          text,
          time: "Just now"
        };
        return {
          ...comment,
          replies: [...comment.replies, newReply]
        };
      }
      return comment;
    });

    try {
      const docRef = doc(db, 'issues', issueId);
      await updateDoc(docRef, {
        discussion: updatedDiscussion
      });
    } catch (e) {
      console.error("Error adding reply in Firestore:", e);
    }
  },

  // Update issue status (Admin action or MLA Action)
  updateIssueStatus: async (issueId, status, timelineNote) => {
    const issue = get().issues.find(i => i.id === issueId);
    if (!issue) return;

    const updatedTimeline = [
      ...issue.timeline,
      { status, note: timelineNote, time: new Date().toISOString() }
    ];
    const eta = status === "Solved" ? "Resolved" : status === "pending_verification" ? "Awaiting Yuva-Neta Consensus" : issue.eta;

    const updates = {
      status,
      timeline: updatedTimeline,
      eta
    };

    if (status === 'pending_verification') {
      updates.voteType = 'mla_close';
      updates.verification_votes = [];
    }

    try {
      const docRef = doc(db, 'issues', issueId);
      await updateDoc(docRef, updates);
    } catch (e) {
      console.error("Error updating issue status:", e);
    }
  },

  // Yuva-Neta Close Request
  requestCloseIssue: async (issueId) => {
    const issue = get().issues.find(i => i.id === issueId);
    if (!issue) return;

    const { currentUser } = useAuthStore.getState();
    if (!currentUser) return;
    const uid = currentUser.uid;

    const currentCloseVotes = issue.close_request_votes || [];
    if (currentCloseVotes.includes(uid)) return; // already voted

    const updatedCloseVotes = [...currentCloseVotes, uid];
    const updates = {
      close_request_votes: updatedCloseVotes
    };

    let updatedTimeline = [...issue.timeline];
    if (updatedCloseVotes.length >= 1) {
      updates.status = 'pending_verification';
      updates.voteType = 'yuva_close';
      updates.verification_votes = [];
      updates.eta = "Awaiting Final Consensus";
      updatedTimeline.push({
        status: 'pending_verification',
        note: `Closed by Yuva-Neta. Awaiting final citizen consensus.`,
        time: new Date().toISOString()
      });
      updates.timeline = updatedTimeline;
    } else {
      updatedTimeline.push({
        status: issue.status,
        note: `Yuva-Neta requested close (${updatedCloseVotes.length}/1 votes received).`,
        time: new Date().toISOString()
      });
      updates.timeline = updatedTimeline;
    }

    try {
      const docRef = doc(db, 'issues', issueId);
      await updateDoc(docRef, updates);
    } catch (e) {
      console.error("Error requesting issue close:", e);
    }
  },

  // Yuva-Neta verify resolved vote
  votePendingIssue: async (issueId) => {
    const issue = get().issues.find(i => i.id === issueId);
    if (!issue) return;

    const { currentUser } = useAuthStore.getState();
    if (!currentUser) return;
    const uid = currentUser.uid;

    const currentVerifyVotes = issue.verification_votes || [];
    if (currentVerifyVotes.includes(uid)) return; // already voted

    const updatedVerifyVotes = [...currentVerifyVotes, uid];
    const updates = {
      verification_votes: updatedVerifyVotes
    };

    let updatedTimeline = [...issue.timeline];
    if (updatedVerifyVotes.length >= 3) {
      updates.status = 'Solved';
      updates.eta = 'Resolved';
      updatedTimeline.push({
        status: 'Solved',
        note: `Resolved by Yuva-Neta community consensus (${updatedVerifyVotes.length} approvals).`,
        time: new Date().toISOString()
      });
      updates.timeline = updatedTimeline;
    } else {
      updatedTimeline.push({
        status: issue.status,
        note: `Yuva-Neta approved resolution (${updatedVerifyVotes.length}/3 votes received).`,
        time: new Date().toISOString()
      });
      updates.timeline = updatedTimeline;
    }

    try {
      const docRef = doc(db, 'issues', issueId);
      await updateDoc(docRef, updates);
    } catch (e) {
      console.error("Error voting on pending issue:", e);
    }
  },


  mockRealTimeUpdate: async () => {
    const list = get().issues;
    const openIssues = list.filter(i => i.status !== "Solved");
    if (openIssues.length === 0) return;

    const randomIssue = openIssues[Math.floor(Math.random() * openIssues.length)];
    const eventType = Math.random() > 0.5 ? 'COMMENT' : 'UPVOTE';

    if (eventType === 'COMMENT') {
      const commentsPool = [
        "A PWD crew just arrived with gravel!",
        "This water has entered my basement, please resolve urgently.",
        "Verified, the power is still flickering in Sector 3.",
        "Spoke to the ward counselor, they said the cleaning crew will arrive by noon.",
        "Excellent response time on this. Thank you!",
        "Still not solved completely, but there is some progress."
      ];
      const authors = ["Ramesh Chawla", "Preeti Verma", "Capt. Ajay", "Neetu Singh", "Rajiv Tyagi"];
      const author = authors[Math.floor(Math.random() * authors.length)];
      const text = commentsPool[Math.floor(Math.random() * commentsPool.length)];

      const newComment = {
        id: Date.now(),
        author,
        avatar: `https://images.unsplash.com/photo-${1500000000000 + Math.floor(Math.random() * 900000)}?auto=format&fit=crop&w=100&q=80`,
        role: "Citizen",
        text,
        time: "Just now",
        replies: []
      };

      try {
        const docRef = doc(db, 'issues', randomIssue.id);
        await updateDoc(docRef, {
          discussion: arrayUnion(newComment)
        });
        
        // Push local alert notification
        set((state) => ({
          notifications: [
            { id: Date.now(), text: `[Live update] ${author} commented on "${randomIssue.title}": "${text.substring(0, 30)}..."`, type: "alert", time: "Just now", read: false },
            ...state.notifications
          ]
        }));
      } catch (e) {
        console.error("Mock comment push failed:", e);
      }
    } else {
      try {
        const docRef = doc(db, 'issues', randomIssue.id);
        await updateDoc(docRef, {
          upvotes: randomIssue.upvotes + Math.floor(Math.random() * 3) + 1
        });

        set((state) => ({
          notifications: [
            { id: Date.now(), text: `[Live update] community upvoted "${randomIssue.title}"`, type: "upvote", time: "Just now", read: false },
            ...state.notifications
          ]
        }));
      } catch (e) {
        console.error("Mock upvote push failed:", e);
      }
    }
  }
}));
