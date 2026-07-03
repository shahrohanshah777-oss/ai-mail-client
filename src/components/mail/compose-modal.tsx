'use client';

import { useState, useEffect } from 'react';
import { X, Loader2, Send } from 'lucide-react';
import { toast } from 'sonner';
import { sendEmailAction, saveDraftAction } from '@/app/actions/mail';

export interface ComposeData {
  to?: string;
  subject?: string;
  body?: string;
  /** For threading replies into the same Gmail thread */
  inReplyTo?: string;
  references?: string;
  threadId?: string;
}

interface ComposeModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: ComposeData;
}

export function ComposeModal({ isOpen, onClose, initialData }: ComposeModalProps) {
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [isSending, setIsSending] = useState(false);

  // Pre-fill fields when initialData changes (reply/forward)
  useEffect(() => {
    if (initialData) {
      setTo(initialData.to ?? '');
      setSubject(initialData.subject ?? '');
      setBody(initialData.body ?? '');
    } else {
      setTo('');
      setSubject('');
      setBody('');
    }
  }, [initialData]);

  if (!isOpen) return null;

  const isReply = !!initialData?.inReplyTo;
  const isForward = !isReply && !!initialData?.subject?.startsWith('Fwd:');

  const handleSend = async () => {
    if (!to.trim()) {
      toast.error('Please specify a recipient');
      return;
    }
    
    setIsSending(true);
    try {
      // Basic HTML formatting to preserve line breaks
      const formattedBody = body.replace(/\n/g, '<br/>');
      
      await sendEmailAction(to, subject, formattedBody, {
        inReplyTo: initialData?.inReplyTo,
        references: initialData?.references,
        threadId: initialData?.threadId,
      });
      toast.success(
        isReply ? 'Reply sent successfully!' : isForward ? 'Email forwarded successfully!' : 'Email sent successfully!'
      );
      
      // Reset and close
      setTo('');
      setSubject('');
      setBody('');
      onClose();
    } catch (error) {
      toast.error('Failed to send email. Please try again.');
    } finally {
      setIsSending(false);
    }
  };

  const handleClose = async () => {
    // If there is any content, save as draft before closing
    if (to.trim() || subject.trim() || body.trim()) {
      try {
        const formattedBody = body.replace(/\n/g, '<br/>');
        // Fire and forget, don't block closing
        saveDraftAction(to, subject, formattedBody, {
          inReplyTo: initialData?.inReplyTo,
          references: initialData?.references,
          threadId: initialData?.threadId,
        }).then(() => {
          toast.success('Saved to Drafts');
        }).catch(err => console.error('Draft save failed:', err));
      } catch (error) {
        console.error('Failed to save draft:', error);
      }
    }
    
    setTo('');
    setSubject('');
    setBody('');
    onClose();
  };

  const handleDiscard = () => {
    setTo('');
    setSubject('');
    setBody('');
    onClose();
  };

  const title = initialData?.inReplyTo
    ? 'Reply'
    : initialData?.subject?.startsWith('Fwd:')
      ? 'Forward'
      : 'New Message';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="flex h-[32rem] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-border bg-background shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border bg-muted/50 px-4 py-3">
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          <button
            onClick={handleClose}
            className="rounded-lg p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form fields */}
        <div className="flex flex-col px-6 py-4">
          <div className="flex items-center border-b border-border py-2">
            <span className="w-16 text-sm text-muted-foreground">To</span>
            <input
              type="text"
              data-testid="compose-to"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              placeholder="recipient@example.com"
            />
          </div>
          <div className="flex items-center border-b border-border py-2">
            <span className="w-16 text-sm text-muted-foreground">Subject</span>
            <input
              type="text"
              data-testid="compose-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              placeholder="Subject"
            />
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 px-6 pb-4">
          <textarea
            data-testid="compose-body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="h-full w-full resize-none bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
            placeholder="Write your message here..."
          />
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-border bg-muted/30 px-6 py-4">
          <button
            onClick={handleDiscard}
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Discard
          </button>
          <button
            onClick={handleSend}
            data-testid="compose-send"
            disabled={isSending}
            className="flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground shadow transition-all hover:bg-primary/90 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none"
          >
            {isSending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Sending...
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                {isReply ? 'Send Reply' : isForward ? 'Forward' : 'Send'}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
