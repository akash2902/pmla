'use client';

import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, MessageSquare, ThumbsUp, Send, CheckCircle2, AlertOctagon, User, ShieldAlert, Award, FileUp, Sparkles, X, Clock, HelpCircle, Paperclip, MapPin } from 'lucide-react';
import { useIssueStore } from '@/store/useIssueStore';
import { useAuthStore } from '@/store/useAuthStore';
import { CATEGORY_COLORS } from '@/lib/constants/categories';

export default function DiscussionSheet() {
  const { 
    isDiscussionOpen, 
    setDiscussionOpen, 
    selectedIssueId, 
    issues, 
    upvoteIssue, 
    addComment, 
    addReply, 
    voteOnVerification, 
    reputationScore, 
    reputationLevel,
    requestCloseIssue
  } = useIssueStore();

  const { currentUser, userProfile } = useAuthStore();

  const [commentText, setCommentText] = useState('');
  const [proofImage, setProofImage] = useState(null);
  const [activeTab, setActiveTab] = useState('discussion'); // discussion | timeline
  const [replyTarget, setReplyTarget] = useState(null); // { commentId, author }
  const [replyText, setReplyText] = useState('');
  const [zoomedImage, setZoomedImage] = useState(null);
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const proofInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  const handleProofUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      setProofImage(event.target.result);
    };
  };

  // Find currently open issue details
  const issue = issues.find(i => i.id === selectedIssueId);

  if (!issue) return null;

  const isYuvaNetaForThisConstituency = userProfile?.role === 'yuvanaeta' && userProfile?.constituency_id === issue.constituency_id;
  const isIssueActive = issue.status !== 'Solved';
  const hasRequestedClose = issue.close_request_votes?.includes(currentUser?.uid) || false;

  const handlePostComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim() || isSubmittingComment) return;

    setIsSubmittingComment(true);
    try {
      const res = await fetch('/api/moderate-comment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: commentText, issueTitle: issue.title })
      });
      const data = await res.json();
      
      if (data.clean === false) {
        alert(`⚠️ Comment Flagged & Blocked:\n${data.reason}`);
        setIsSubmittingComment(false);
        return;
      }
      
      await addComment(issue.id, commentText, proofImage);
      setCommentText('');
      setProofImage(null);
    } catch (err) {
      console.error("Moderation API check error, falling back to posting:", err);
      await addComment(issue.id, commentText, proofImage);
      setCommentText('');
      setProofImage(null);
    }
    setIsSubmittingComment(false);
  };

  const handlePostReply = (e, commentId) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    addReply(issue.id, commentId, replyText);
  };

  const style = CATEGORY_COLORS[issue.category] || CATEGORY_COLORS.Safety;
  
  // Consensus calculations
  const approvalsCount = issue.verificationVotes?.yes || 0;
  const approvalsNeeded = Math.max(0, 3 - approvalsCount);

  return (
    <AnimatePresence>
      {isDiscussionOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center pointer-events-none select-none">
          
          {/* Backdrop Blur */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDiscussionOpen(false)}
            className="absolute inset-0 bg-slate-950/30 backdrop-blur-md pointer-events-auto cursor-pointer"
          />

          {/* Discussion Sheet Card */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 26, stiffness: 210 }}
            className="relative w-full max-w-[480px] rounded-t-[2.5rem] glass-panel border-t border-white/60 p-6 flex flex-col gap-4 shadow-2xl pointer-events-auto z-10 h-[85vh]"
          >
            
            {/* Top Handle bar */}
            <div className="w-12 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto -mt-2 mb-2 shrink-0" />

            {/* CORE CONTENT (SCROLLABLE) */}
            <div 
              className="flex-1 overflow-y-auto no-scrollbar pr-1 flex flex-col gap-4"
            >
              {/* Header section with issue info */}
              <div className="flex justify-between items-start gap-2 shrink-0">
                <div className="flex flex-col gap-1 max-w-[85%]">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`text-[9.5px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full text-white bg-opacity-95 ${style.bg}`}>
                      {issue.category}
                    </span>
                    <span className={`text-[9.5px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                      issue.status === 'Solved' ? 'bg-emerald-500/20 text-emerald-600' :
                      issue.status === 'pending_verification' ? 'bg-orange-500/20 text-orange-600 animate-pulse' :
                      issue.status === 'In Progress' ? 'bg-blue-500/20 text-blue-600' :
                      'bg-slate-500/20 text-slate-600'
                    }`}>
                      {issue.status === 'pending_verification' ? (issue.voteType === 'yuva_close' ? 'Yuva Closed' : 'Pending Verification') : issue.status}
                    </span>
                    {isYuvaNetaForThisConstituency && isIssueActive && (
                      <button 
                        onClick={() => requestCloseIssue(issue.id)}
                        disabled={hasRequestedClose}
                        className="text-[9.5px] font-extrabold px-2.5 py-0.5 rounded-full bg-teal-500/20 hover:bg-teal-500/30 text-teal-400 border border-teal-500/30 transition-colors disabled:opacity-55"
                      >
                        {hasRequestedClose 
                          ? `Requested (${issue.close_request_votes?.length || 0}/3)`
                          : `Request Close (${issue.close_request_votes?.length || 0}/3)`}
                      </button>
                    )}
                    <button 
                      onClick={() => upvoteIssue(issue.id)}
                      className="text-[9.5px] font-extrabold px-2 py-0.5 rounded-full bg-slate-850 hover:bg-slate-800 text-slate-300 flex items-center gap-1 border border-white/5 transition-colors"
                    >
                      <ThumbsUp size={10} className="text-amber-500 shrink-0" />
                      <span>{issue.upvotes} Upvotes</span>
                    </button>
                  </div>
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 mt-1 leading-snug line-clamp-2">
                    {issue.title}
                  </h3>
                  <div className="flex flex-col gap-1 mt-1 text-[10px] font-semibold text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <Clock size={11.5} />
                      Est. Resolution: <strong className="text-slate-650 dark:text-slate-300">{issue.eta}</strong>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <MapPin size={11.5} className="text-slate-500" />
                      Posted from: <strong className="text-slate-650 dark:text-slate-300">{issue.ward || 'General Area'}</strong>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Clock size={11.5} className="opacity-0" /> {/* Spacer */}
                      Posted Date: <strong className="text-slate-655 dark:text-slate-350">{issue.created_at ? new Date(issue.created_at).toLocaleString('en-US', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Recently'}</strong>
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => setDiscussionOpen(false)}
                  className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Original Complaint Details */}
              <div className="bg-slate-800/20 border border-white/5 p-3 rounded-2xl flex flex-col gap-2 shrink-0 select-none overflow-hidden">
              <p className="text-[10.5px] text-slate-300 leading-relaxed font-semibold">
                {issue.description}
              </p>
              {issue.image && (
                <div 
                  onClick={() => setZoomedImage(issue.image)}
                  className="w-full h-24 rounded-xl overflow-hidden bg-slate-950/40 relative border border-white/5 cursor-zoom-in hover:opacity-90 transition-opacity"
                >
                  <img 
                    src={issue.image} 
                    alt="Issue proof" 
                    className="w-full h-full object-cover" 
                  />
                  <div className="absolute bottom-2 left-2 bg-slate-950/80 text-white text-[8px] font-black uppercase tracking-wider px-2 py-0.5 rounded backdrop-blur">
                    Original Photo Proof (Click to zoom)
                  </div>
                </div>
              )}
              </div>

            {/* CITIZEN PUBLIC VERIFICATION WIDGET (Renders only in Public Verification Stage) */}
            {issue.status === 'Public Verification' && (
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="bg-amber-500/10 border border-amber-400/50 p-4 rounded-3xl flex flex-col gap-3 shrink-0 shadow-lg shadow-amber-500/5"
              >
                <div className="flex items-start gap-2.5">
                  <HelpCircle className="text-amber-500 shrink-0 mt-0.5" size={18} />
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs font-black text-slate-800 dark:text-slate-200">
                      Citizen Verification Required
                    </span>
                    <p className="text-[10.5px] leading-relaxed text-slate-600 dark:text-slate-300">
                      The authority reports this issue resolved. Please cast your verification vote to confirm:
                    </p>
                  </div>
                </div>

                {/* Consensus Progress Bar */}
                <div className="flex flex-col gap-1 mt-1">
                  <div className="flex justify-between items-center text-[9px] font-bold text-slate-500">
                    <span>Community Consensus Progress</span>
                    <span className="text-amber-600">{approvalsCount}/3 Sign-offs</span>
                  </div>
                  <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${(approvalsCount / 3) * 100}%` }}
                      className="h-full bg-gradient-to-r from-amber-500 to-yellow-400"
                    />
                  </div>
                  {approvalsNeeded > 0 ? (
                    <span className="text-[9px] text-slate-400 font-semibold italic mt-0.5">
                      Need {approvalsNeeded} more consensus approval{approvalsNeeded > 1 ? 's' : ''} to close this ticket permanently.
                    </span>
                  ) : (
                    <span className="text-[9px] text-emerald-500 font-extrabold mt-0.5 flex items-center gap-1 animate-pulse">
                      Consensus reached! Closes shortly.
                    </span>
                  )}
                </div>

                {/* Verification Actions */}
                <div className="grid grid-cols-2 gap-2 mt-1">
                  <button
                    onClick={() => voteOnVerification(issue.id, true)}
                    className="h-9 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-1 shadow-md shadow-emerald-500/10 hover:scale-[1.01] transition-all"
                  >
                    <CheckCircle2 size={13} />
                    <span>Problem Solved</span>
                  </button>
                  <button
                    onClick={() => voteOnVerification(issue.id, false)}
                    className="h-9 rounded-xl bg-red-500 hover:bg-red-600 text-white text-xs font-bold flex items-center justify-center gap-1 shadow-md shadow-red-500/10 hover:scale-[1.01] transition-all"
                  >
                    <AlertOctagon size={13} />
                    <span>Still Not Solved</span>
                  </button>
                </div>
              </motion.div>
            )}

            {/* TAB SELECTOR (Discussion Forum vs Resolution Timeline) */}
            <div className="flex bg-slate-100 dark:bg-slate-900/60 p-1 rounded-2xl shrink-0">
              <button
                onClick={() => setActiveTab('discussion')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  activeTab === 'discussion'
                    ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-sm'
                    : 'text-slate-400 dark:text-slate-500 hover:text-slate-700'
                }`}
              >
                <MessageSquare size={13.5} />
                <span>Discussion Forum ({issue.discussion.length})</span>
              </button>
              <button
                onClick={() => setActiveTab('timeline')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  activeTab === 'timeline'
                    ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-sm'
                    : 'text-slate-400 dark:text-slate-500 hover:text-slate-700'
                }`}
              >
                <Clock size={13.5} />
                <span>Timeline Logs ({issue.timeline.length})</span>
              </button>
            </div>

              {/* TAB A: Discussion thread list */}
              {activeTab === 'discussion' && (
                <div className="flex flex-col gap-4 pb-32">
                  {issue.discussion.length === 0 ? (
                    <div className="text-center py-10 flex flex-col items-center justify-center gap-2">
                      <MessageSquare className="text-slate-300" size={32} />
                      <span className="text-xs font-bold text-slate-500">No public comments yet</span>
                      <span className="text-[10px] text-slate-400 max-w-[200px]">
                        Be the first to post comments, progress proofs, or ask questions!
                      </span>
                    </div>
                  ) : (
                    issue.discussion.map((comment) => (
                      <div key={comment.id} className="flex flex-col gap-2">
                        {/* Parent Comment with role borders */}
                        <div className={`flex items-start gap-2.5 p-3 rounded-2xl glass-panel border ${
                          comment.role === 'MLA' 
                            ? 'border-amber-500/40 border-l-4 border-l-amber-500 bg-amber-500/5' 
                            : comment.role === 'Yuva Neta' || comment.role === 'Moderator' 
                            ? 'border-teal-500/40 border-l-4 border-l-teal-500 bg-teal-500/5' 
                            : 'border-slate-100/50'
                        }`}>
                          
                          {/* Profile Avatar (Real photos for Yuva Neta / MLA, letter badges for citizens) */}
                          {comment.avatar && (comment.avatar.startsWith('http') || comment.avatar.startsWith('data:')) ? (
                            <img src={comment.avatar} alt={comment.author} className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0" />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/20 flex items-center justify-center text-[10.5px] font-black shrink-0">
                              {comment.author ? comment.author.charAt(0).toUpperCase() : 'C'}
                            </div>
                          )}
                          
                          {/* Comment Content */}
                          <div className="flex-1 flex flex-col gap-0.5">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                                  {comment.author}
                                </span>
                                {(comment.role === 'Yuva Neta' || comment.role === 'Moderator') && (
                                  <span className="text-[7.5px] font-black uppercase bg-teal-500/20 text-teal-400 border border-teal-500/30 px-1.5 py-0.25 rounded">
                                    Yuva-Neta
                                  </span>
                                )}
                                {comment.role === 'MLA' && (
                                  <span className="text-[7.5px] font-black uppercase bg-amber-500/20 text-amber-500 border border-amber-500/30 px-1.5 py-0.25 rounded">
                                    MLA
                                  </span>
                                )}
                              </div>
                              <span className="text-[9px] text-slate-400 font-semibold">
                                {comment.time && comment.time.includes('T') ? new Date(comment.time).toLocaleString('en-US', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : comment.time}
                              </span>
                            </div>
                            
                            <p className="text-xs text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                              {comment.text}
                            </p>
 
                            {/* Attached proof of progress photo */}
                            {comment.proof && (
                              <div 
                                onClick={() => setZoomedImage(comment.proof)}
                                className="mt-2 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-850 max-h-36 cursor-zoom-in hover:opacity-90 transition-opacity"
                              >
                                <img src={comment.proof} alt="Proof" className="w-full h-full object-cover" />
                              </div>
                            )}
 
                            {/* Reply & Interaction Action bar (Gated by currentUser) */}
                            {currentUser && (
                              <div className="flex items-center gap-4 mt-2">
                                <button
                                  onClick={() => setReplyTarget({ commentId: comment.id, author: comment.author })}
                                  className="text-[10.5px] font-extrabold text-amber-600 hover:text-amber-700"
                                >
                                  Reply
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Nested Replies Stream */}
                        {comment.replies && comment.replies.map((reply) => (
                          <div key={reply.id} className="ml-8 flex items-start gap-2.5 p-2.5 rounded-2xl bg-slate-50/50 dark:bg-slate-900/30 border border-slate-200/20">
                            <div className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 border border-slate-200 shrink-0">
                              <User size={12} />
                            </div>
                            <div className="flex-1 flex flex-col gap-0.5">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-1">
                                  <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200">
                                    {reply.author}
                                  </span>
                                  {reply.role === 'Authority' && (
                                    <span className="text-[7.5px] font-black uppercase bg-blue-500 text-white px-1.5 py-0.5 rounded-full">
                                      Verified
                                    </span>
                                  )}
                                </div>
                                <span className="text-[8.5px] text-slate-400 font-semibold">{reply.time}</span>
                              </div>
                              <p className="text-[11.5px] text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                                {reply.text}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* TAB B: Chronological timeline list */}
              {activeTab === 'timeline' && (
                <div className="flex flex-col gap-4 pb-32 pl-4 relative mt-2">
                  {/* Left continuous timeline stroke bar */}
                  <div className="absolute top-0 bottom-16 left-[7px] w-0.5 bg-slate-200 dark:bg-slate-800" />
                  
                  {issue.timeline.map((step, idx) => (
                    <div key={idx} className="flex gap-4 relative select-none">
                      {/* Active status bubble dot */}
                      <span className={`w-3.5 h-3.5 rounded-full border-2 border-white dark:border-slate-900 z-10 shrink-0 -translate-x-[2.5px] mt-1 ${
                        step.status === 'Solved' ? 'bg-emerald-500 shadow-md shadow-emerald-500/20' :
                        step.status === 'Public Verification' ? 'bg-orange-500 animate-pulse' :
                        step.status === 'In Progress' ? 'bg-blue-500' :
                        'bg-slate-400'
                      }`} />
                      
                      <div className="flex flex-col gap-0.5 flex-1 pb-4">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                            {step.status}
                          </span>
                          <span className="text-[9.5px] text-slate-400 font-semibold">
                            {new Date(step.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500 leading-relaxed font-semibold">
                          {step.note}
                        </span>
                        
                        {/* Timeline Attachment Preview */}
                        {step.proof && (
                          <div className="mt-2 rounded-xl overflow-hidden border border-slate-200 max-h-36">
                            <img src={step.proof} alt="Proof" className="w-full h-full object-cover" />
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

            </div>

            {/* REPLY TEXT BOX POPUP (Renders above standard input when targeting nested replies) */}
            {replyTarget && (
              <div className="absolute bottom-20 left-4 right-4 bg-slate-900 text-white rounded-2xl p-3 flex flex-col gap-2 shadow-2xl z-40 border border-slate-800 select-none pointer-events-auto">
                <div className="flex justify-between items-center text-[10px] font-bold text-slate-400">
                  <span>Replying to {replyTarget.author}</span>
                  <button onClick={() => setReplyTarget(null)} className="text-slate-400 hover:text-white">
                    ✕
                  </button>
                </div>
                <form onSubmit={(e) => handlePostReply(e, replyTarget.commentId)} className="flex gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Write reply..."
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    className="flex-1 h-9 px-3 rounded-xl bg-slate-800 border border-slate-700 text-xs focus:outline-none text-white font-semibold"
                  />
                  <button type="submit" className="w-9 h-9 rounded-xl bg-amber-500 flex items-center justify-center hover:bg-amber-600 shrink-0">
                    <Send size={13} />
                  </button>
                </form>
              </div>
            )}

            {/* BASE COMMENT TEXT INPUT BAR (Fixed bottom of the sheet) */}
            <div className="absolute bottom-0 left-0 right-0 p-4 rounded-t-[2rem] glass-panel border-t border-slate-200/50 shrink-0 pointer-events-auto z-30">
              <form onSubmit={handlePostComment} className="flex gap-2 items-center">
                
                {/* Real-time Camera capture */}
                <button
                  type="button"
                  disabled={!currentUser}
                  onClick={() => cameraInputRef.current?.click()}
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition-all ${
                    proofImage 
                      ? 'bg-emerald-500/10 border-emerald-500 text-emerald-500' 
                      : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-400 border-transparent'
                  } disabled:opacity-30`}
                  title="Take Photo (Camera)"
                >
                  <Camera size={15} />
                </button>
                <input 
                  type="file" 
                  accept="image/*" 
                  capture="environment"
                  ref={cameraInputRef} 
                  onChange={handleProofUpload} 
                  className="hidden" 
                />

                {/* File gallery uploader */}
                <button
                  type="button"
                  disabled={!currentUser}
                  onClick={() => proofInputRef.current?.click()}
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition-all ${
                    proofImage 
                      ? 'bg-emerald-500/10 border-emerald-500 text-emerald-500' 
                      : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-400 border-transparent'
                  } disabled:opacity-30`}
                  title="Attach Photo (Gallery)"
                >
                  <Paperclip size={15} />
                </button>
                <input 
                  type="file" 
                  accept="image/*" 
                  ref={proofInputRef} 
                  onChange={handleProofUpload} 
                  className="hidden" 
                />

                {/* Comment Text Box */}
                <input
                  type="text"
                  required
                  disabled={!currentUser || isSubmittingComment}
                  placeholder={!currentUser ? "Please Sign In to participate..." : isSubmittingComment ? "Checking safety guidelines..." : "Post public progress update or comment..."}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  className="flex-1 h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60 text-xs font-semibold focus:outline-none focus:border-amber-400 dark:focus:border-amber-500 text-slate-800 dark:text-slate-100 disabled:opacity-40"
                />

                {/* Submit Send Button */}
                <button
                  type="submit"
                  disabled={!currentUser || isSubmittingComment || !commentText.trim()}
                  className="w-10 h-10 bg-gradient-to-tr from-amber-600 to-yellow-500 text-white rounded-xl flex items-center justify-center shadow-lg shadow-amber-500/10 hover:scale-[1.02] shrink-0 disabled:opacity-45"
                >
                  <Send size={14} className={isSubmittingComment ? "animate-spin" : ""} />
                </button>

              </form>

              {/* Uploading proof feedback indicator */}
              {proofImage && (
                <div className="text-[9px] text-emerald-500 font-extrabold mt-1.5 flex items-center gap-1 select-none pl-12 animate-pulse">
                  <span>✔ Progress Proof Attached (Ready to post)</span>
                  <button type="button" onClick={() => setProofImage(null)} className="text-red-500 hover:text-red-700 ml-1">
                    Delete
                  </button>
                </div>
              )}
            </div>

          </motion.div>
        </div>
      )}

      {/* Lightbox Zoom Modal */}
      <AnimatePresence>
        {zoomedImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setZoomedImage(null)}
            className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-md flex items-center justify-center p-4 cursor-zoom-out select-none"
          >
            <motion.img
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              src={zoomedImage}
              alt="Magnified Proof"
              className="max-w-full max-h-[90vh] rounded-2xl object-contain border border-white/10 shadow-2xl"
            />
            <div className="absolute top-6 right-6 text-white/60 text-xs font-bold uppercase tracking-widest bg-white/5 px-3 py-1.5 rounded-full border border-white/10">
              Click anywhere to close
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </AnimatePresence>
  );
}
