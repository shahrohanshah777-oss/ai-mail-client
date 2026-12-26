'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { Bot, Send, PanelRightClose, Sparkles, Loader2, RotateCcw, CheckCircle2, X, RefreshCw, Pencil } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useEmailStore } from '@/stores/emailStore';
import { sendEmailAction, trashEmailAction, untrashEmailAction, fetchEmailsAction, toggleStarEmailAction, archiveEmailAction, markEmailAsReadAction } from '@/app/actions/mail';
import type { ComposeData } from '@/components/mail/compose-modal';
import { formatDistanceToNow } from 'date-fns';

import { Sheet, SheetContent } from '@/components/ui/sheet';

interface ChatSidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  isMobile?: boolean;
}

export function ChatSidebar({ isOpen, onToggle, isMobile }: ChatSidebarProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const executedToolsRef = useRef<Set<string>>(new Set());
  const [inputValue, setInputValue] = useState('');
  const [chatSummary, setChatSummary] = useState<string>('');
  const [summarizedCount, setSummarizedCount] = useState(0);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const toolResultsCache = useRef<Record<string, any>>({});
  const [sendConfirmDraft, setSendConfirmDraft] = useState<(ComposeData & { to: string; subject: string; body: string }) | null>(null);
  const [isSendingDraft, setIsSendingDraft] = useState(false);

  const store = useEmailStore();

  // Keep a ref to the latest UI context so the transport function always reads fresh values
  const uiContextRef = useRef<any>({});
  const selectedEmail = store.emails.find(e => e.id === store.selectedEmailId);
  const visibleEmails = store.emails.slice(0, 5).map(e => ({
    id: e.id,
    from: e.from.name || e.from.email,
    subject: e.subject,
    snippet: e.snippet
  }));

  // Update the ref on every render so the function-based body always has fresh data
  // Strip HTML tags to get plain text for the AI context
  const htmlToText = (html: string): string => {
    const temp = document.createElement('div');
    temp.innerHTML = html;
    // Remove script and style tags entirely
    temp.querySelectorAll('script, style').forEach(el => el.remove());
    const text = temp.textContent || temp.innerText || '';
    // Collapse excessive whitespace
    return text.replace(/\s+/g, ' ').trim();
  };

  const emailBodyText = selectedEmail ? htmlToText(selectedEmail.body) : '';

  uiContextRef.current = {
    activeFolder: store.activeFolder,
    selectedEmailId: store.selectedEmailId,
    searchQuery: store.searchQuery,
    isComposeOpen: store.isComposeOpen,
    selectedEmail: selectedEmail ? {
      from: selectedEmail.from.name || selectedEmail.from.email,
      to: selectedEmail.to.map(t => t.name || t.email).join(', '),
      subject: selectedEmail.subject,
      date: selectedEmail.date,
      snippet: emailBodyText.substring(0, 500),
      body: emailBodyText.substring(0, 3000)
    } : null,
    visibleEmails: visibleEmails,
    chatSummary: chatSummary,
  };

  // Create transport only once; the body function reads from the ref on every request
  const transport = useMemo(() => new DefaultChatTransport({
    api: '/api/chat',
    body: () => ({
      uiContext: uiContextRef.current,
    }),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), []);

  const {
    messages,
    setMessages,
    sendMessage,
    status,
    error,
    regenerate,
    addToolResult,
  } = useChat({
    transport,
    maxSteps: 5,
    // @ts-expect-error - Vercel AI SDK typings say void, but it actually accepts a result string
    onToolCall: async ({ toolCall }) => {
      const { toolName } = toolCall;
      const toolCallId = (toolCall as any).toolCallId;
      const args = (toolCall as any).args || (toolCall as any).input || {};
      
      // Helper to cache and return tool result
      const cacheAndReturn = (result: string) => {
        if (toolCallId) {
          toolResultsCache.current[toolCallId] = result;
        }
        return result;
      };
      
      try {
        switch (toolName) {
          case 'searchEmails': {
            store.setSearchQuery(args.query);
            // Fetch the emails specifically for the chat UI to render, limiting to 3 for chat
            try {
              const res = await fetchEmailsAction('inbox', undefined, args.query);
              const topEmails = res.emails.slice(0, 3).map(e => ({
                id: e.id,
                from: e.from.name || e.from.email,
                subject: e.subject,
                snippet: e.snippet,
                date: e.date
              }));
              return cacheAndReturn(JSON.stringify({ message: `Found ${res.emails.length} emails. Showing top ${topEmails.length} in chat.`, results: topEmails }));
            } catch (err) {
              return cacheAndReturn('SUCCESS: Searched emails (UI updated, but chat preview failed to load).');
            }
          }
          case 'openEmail':
            store.setSelectedEmailId(args.emailId);
            return cacheAndReturn('SUCCESS: Opened email.');
          case 'composeEmail': {
            let toAddress = args.to;
            // Fallback: if 'to' is empty and an email is selected, assume we are replying to it
            if (!toAddress && store.selectedEmailId) {
              const target = store.emails.find(e => e.id === store.selectedEmailId);
              if (target) toAddress = target.from.email;
            }
            const payload = { to: toAddress, subject: args.subject, body: args.body };
            store.setComposeData(payload);
            return cacheAndReturn(JSON.stringify({ status: 'SUCCESS: Draft ready.', draft: payload }));
          }
          case 'sendDraft': {
            const draft = store.composeData;
            if (!draft || (!draft.to && !draft.subject && !draft.body)) {
              return cacheAndReturn('Error: No draft found. Please compose or draft an email first.');
            }
            setSendConfirmDraft({ ...draft, to: draft.to || '', subject: draft.subject || '', body: draft.body || '' });
            return cacheAndReturn('SUCCESS: Send confirmation popup opened.');
          }
          case 'replyToEmail': {
            const replyEmailId = args.emailId || store.selectedEmailId;
            const targetEmail = store.emails.find(e => e.id === replyEmailId);
            if (!targetEmail) return cacheAndReturn('Error: No email selected to reply to.');
            
            const replySubject = targetEmail.subject.startsWith('Re:') ? targetEmail.subject : `Re: ${targetEmail.subject}`;
            const payload = {
              to: targetEmail.from.email,
              subject: replySubject,
              body: args.body || '',
              // Keep the reply in the original Gmail thread
              inReplyTo: targetEmail.messageId,
              references: targetEmail.messageId,
              threadId: targetEmail.threadId,
            };
            store.setComposeData(payload);
            return cacheAndReturn(JSON.stringify({ status: 'SUCCESS: Reply draft ready.', draft: payload }));
          }
          case 'forwardEmail': {
            const forwardEmailId = args.emailId || store.selectedEmailId;
            const targetEmail = store.emails.find(e => e.id === forwardEmailId);
            if (!targetEmail) return cacheAndReturn('Error: No email selected to forward.');
            
            const forwardSubject = targetEmail.subject.startsWith('Fwd:') ? targetEmail.subject : `Fwd: ${targetEmail.subject}`;
            // Build forwarded body with original message content
            const originalBodyText = (() => {
              const temp = document.createElement('div');
              temp.innerHTML = targetEmail.body;
              temp.querySelectorAll('script, style').forEach(el => el.remove());
              return (temp.textContent || temp.innerText || '').replace(/\s+/g, ' ').trim();
            })();
            const forwardedContent = `${args.body || ''}\n\n---------- Forwarded message ----------\nFrom: ${targetEmail.from.name || targetEmail.from.email} <${targetEmail.from.email}>\nDate: ${new Date(targetEmail.date).toLocaleString()}\nSubject: ${targetEmail.subject}\n\n${originalBodyText}`;
            const payload = { to: args.to || '', subject: forwardSubject, body: forwardedContent };
            store.setComposeData(payload);
            return cacheAndReturn(JSON.stringify({ status: 'SUCCESS: Forward draft ready.', draft: payload }));
          }
          case 'filterByLabel':
            store.setActiveFolder(args.label);
            store.setSelectedEmailId(null);
            return cacheAndReturn('SUCCESS: Filtered inbox.');
          case 'filterByCategory':
            store.setActiveCategory(args.category);
            store.setActiveFolder('inbox');
            store.setSelectedEmailId(null);
            return cacheAndReturn('SUCCESS: Switched category view.');
          case 'archiveEmail':
            await archiveEmailAction(args.emailId);
            if (store.activeFolder === 'inbox') {
              store.setEmails(prev => prev.filter(e => e.id !== args.emailId));
              if (store.selectedEmailId === args.emailId) {
                store.setSelectedEmailId(null);
                store.setActiveThread(null);
              }
            } else {
              store.setEmails(prev => prev.map(e => e.id === args.emailId ? { ...e, labels: e.labels.filter(l => l !== 'INBOX') } : e));
            }
            return cacheAndReturn('SUCCESS: Archived email.');
          case 'deleteEmail':
            await trashEmailAction(args.emailId);
            if (store.selectedEmailId === args.emailId) {
              store.setSelectedEmailId(null);
            }
            store.setEmails(store.emails.filter(e => e.id !== args.emailId));
            return cacheAndReturn('SUCCESS: Moved email to bin.');
          case 'restoreEmail':
            await untrashEmailAction(args.emailId);
            if (store.selectedEmailId === args.emailId) {
              store.setSelectedEmailId(null);
            }
            store.setEmails(store.emails.filter(e => e.id !== args.emailId));
            return cacheAndReturn('SUCCESS: Restored email to inbox.');
          case 'markAsRead':
            await markEmailAsReadAction(args.emailId);
            store.setEmails(prev => prev.map(e => e.id === args.emailId ? { ...e, isRead: true, labels: e.labels.filter(l => l !== 'UNREAD') } : e));
            return cacheAndReturn('SUCCESS: Marked email as read.');
          case 'starEmail':
            await toggleStarEmailAction(args.emailId, true);
            store.setEmails(store.emails.map(e => e.id === args.emailId ? { ...e, isStarred: true } : e));
            return cacheAndReturn('SUCCESS: Starred email.');
          case 'unstarEmail':
            await toggleStarEmailAction(args.emailId, false);
            if (store.activeFolder === 'starred') {
              store.setEmails(store.emails.filter(e => e.id !== args.emailId));
              if (store.selectedEmailId === args.emailId) {
                store.setSelectedEmailId(null);
                store.setActiveThread(null);
              }
            } else {
              store.setEmails(store.emails.map(e => e.id === args.emailId ? { ...e, isStarred: false } : e));
            }
            return cacheAndReturn('SUCCESS: Unstarred email.');

          default:
            return cacheAndReturn('Tool executed');
        }
      } catch (error: any) {
        return cacheAndReturn('Error executing tool: ' + (error.message || 'Unknown error'));
      }
    },
    messages: [
      {
        id: 'welcome-1',
        role: 'assistant' as 'assistant' | 'user' | 'system',
        content:
          "👋 Hi! I'm your AI email assistant. I can help you search, compose, reply, and manage your emails using natural language. Try saying:\n\n• \"Show me emails from Sarah\"\n• \"Compose an email to David about the project update\"\n• \"Summarize this email\"\n• \"Reply saying I'll be there at 3pm\"",
        parts: [
          {
            type: 'text' as const,
            text: "👋 Hi! I'm your AI email assistant. I can help you search, compose, reply, and manage your emails using natural language. Try saying:\n\n• \"Show me emails from Sarah\"\n• \"Compose an email to David about the project update\"\n• \"Summarize this email\"\n• \"Reply saying I'll be there at 3pm\"",
          },
        ],
      },
    ],
  });

  // Background task to summarize chat when history gets too long
  useEffect(() => {
    // Only summarize if we have more than 10 un-summarized messages
    if (messages.length - summarizedCount > 10 && !isSummarizing && status !== 'submitted' && status !== 'streaming') {
      const newSummarizedCount = messages.length - 10;
      const messagesToSummarize = messages.slice(summarizedCount, newSummarizedCount);
      
      setIsSummarizing(true);
      
      fetch('/api/summarize-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: messagesToSummarize,
          currentSummary: chatSummary,
        }),
      })
      .then(res => res.json())
      .then(data => {
        if (data.summary) {
          setChatSummary(data.summary);
          setSummarizedCount(newSummarizedCount); // Advance the counter instead of deleting messages
        }
      })
      .catch(err => console.error('[Chat] Background summarization failed:', err))
      .finally(() => setIsSummarizing(false));
    }
  }, [messages, summarizedCount, isSummarizing, status, chatSummary]);

  // Auto-resize the text area
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [inputValue]);

  const isStreaming = status === 'streaming' || status === 'submitted';

  // Auto-scroll to the bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = () => {
    if (!inputValue.trim() || isStreaming) return;
    sendMessage({ role: 'user', content: inputValue.trim(), parts: [] } as any);
    setInputValue('');
  };

  /**
   * Extract plain text from a message's parts array.
   * Falls back to msg.content for the welcome message.
   */
  const getMessageText = (msg: (typeof messages)[number]) => {
    const textParts = msg.parts
      ?.filter((p): p is { type: 'text'; text: string } => p.type === 'text')
      .map((p) => p.text)
      .join('');
    return textParts || msg.content || '';
  };

  /**
   * Friendly labels for tool invocations shown in the chat.
   */
  const toolLabels: Record<string, string> = {
    searchEmails: '🔍 Searched emails',
    openEmail: '📧 Opened email',
    composeEmail: '✉️ Opened compose',
    replyToEmail: '↩️ Opened reply',
    forwardEmail: '↪️ Opened forward',
    filterByLabel: '📁 Switched folder',
    filterByCategory: '📑 Switched category',
    archiveEmail: '📦 Archived email',
    markAsRead: '✓ Marked as read',
    sendEmail: '📤 Sent email',
    sendDraft: '📤 Sending draft...',
    summarizeEmail: '✨ Summarized email',
  };

  const sidebarContent = (
    <div
      className={cn(
        'flex h-full flex-col bg-card transition-all duration-300',
        !isMobile && 'border-l border-border',
        !isMobile && (isOpen ? 'w-[380px]' : 'w-0 overflow-hidden border-l-0'),
      )}
    >
        {/* Header */}
        <div className="border-b border-border p-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            <div>
              <h2 className="font-semibold text-foreground">AI Assistant</h2>
            </div>
          </div>
          {/* Close button for both mobile and desktop inline views */}
          <button
            onClick={onToggle}
            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            title="Close assistant"
          >
            <PanelRightClose className="h-4 w-4" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          {messages.map((msg) => {
            let text = getMessageText(msg);
            
            // Strip out <mm:think> tags from the MiniMax model
            if (text.includes('<mm:think>')) {
              text = text.replace(/<mm:think>[\s\S]*?(<\/mm:think>|$)/g, '');
            }
            
            const toolParts = msg.parts?.filter((p: any) => p.type === 'tool-invocation' || (typeof p.type === 'string' && p.type.startsWith('tool-') && p.type !== 'tool-invocation')) || [];
            if (msg.role === 'assistant' && toolParts.length > 0) {
              console.log(`[DEBUG] msg.id=${msg.id}, msg.role=${msg.role}`);
              console.log(`[DEBUG] msg keys:`, Object.keys(msg));
              console.log(`[DEBUG] toolParts count: ${toolParts.length}`);
              toolParts.forEach((p: any, i: number) => {
                console.log(`[DEBUG] toolPart[${i}] ALL keys:`, Object.keys(p));
                console.log(`[DEBUG] toolPart[${i}] FULL:`, JSON.stringify(p, null, 2));
              });
              if ((msg as any).toolInvocations) {
                console.log(`[DEBUG] msg.toolInvocations:`, JSON.stringify((msg as any).toolInvocations, null, 2));
              } else {
                console.log(`[DEBUG] msg.toolInvocations is UNDEFINED`);
              }
            }
            const hasContent = text.trim().length > 0 || toolParts.length > 0;

            // Skip completely empty messages
            if (!hasContent) return null;

            return (
              <div
                key={msg.id}
                data-testid={`chat-message-${msg.role}`}
                className={cn('flex gap-2.5', msg.role === 'user' ? 'justify-end' : 'justify-start')}
              >
                <div className={cn("space-y-1.5", msg.role === 'assistant' ? "w-full pr-4" : "max-w-[85%]")}>
                  {/* Tool invocation indicators */}
                  {msg.role === 'assistant' && toolParts.map((part: any) => {
                    // Extract toolName: could be part.toolName or derived from part.type ('tool-summarizeEmail' → 'summarizeEmail')
                    const toolName = part.toolName || (part.type?.startsWith('tool-') ? part.type.slice(5) : part.type);
                    const toolKey = part.toolCallId || part.id || toolName;
                    
                    // The AI SDK doesn't populate output for client-handled tools, so read from our cache
                    let toolOutput = part.output ?? (part.toolCallId ? toolResultsCache.current[part.toolCallId] : undefined);
                    // Use 'input' instead of 'args' — that's how this SDK version names it
                    const toolArgs = part.args || part.input || {};
                    
                    // For summarizeEmail, render the full summary output inline
                    if (toolName === 'summarizeEmail' && toolOutput) {
                      return (
                        <div
                          key={toolKey}
                          className="space-y-1.5"
                        >
                          <div className="flex items-center gap-1.5 rounded-lg bg-primary/5 px-2.5 py-1.5 text-xs text-muted-foreground">
                            <CheckCircle2 className="h-3 w-3 text-green-500" />
                            {toolLabels[toolName] || '✨ Summarized email'}
                          </div>
                          <div className="rounded-2xl bg-muted px-3.5 py-2.5 text-sm leading-relaxed text-foreground">
                            <p className="whitespace-pre-wrap">{typeof toolOutput === 'string' ? toolOutput : JSON.stringify(toolOutput)}</p>
                          </div>
                        </div>
                      );
                    }
                    const isError = typeof toolOutput === 'string' && toolOutput.startsWith('Error');
                    
                    if ((toolName === 'composeEmail' || toolName === 'replyToEmail' || toolName === 'forwardEmail') && (toolArgs.to || toolArgs.subject || toolArgs.body)) {
                      let draftData: ComposeData & { to: string; subject: string; body: string } = { to: toolArgs.to, subject: toolArgs.subject, body: toolArgs.body };
                      try {
                        if (typeof toolOutput === 'string' && toolOutput.startsWith('{')) {
                          const parsed = JSON.parse(toolOutput);
                          if (parsed.draft) {
                            draftData = parsed.draft;
                          }
                        }
                      } catch (e) {
                        // fallback to args
                      }
                      
                      return (
                        <div key={toolKey} className="animate-in fade-in slide-in-from-bottom-2 duration-300 rounded-xl overflow-hidden border border-primary/15 shadow-sm">
                          {/* Header */}
                          <div className={cn(
                            "flex items-center justify-between px-3 py-2 text-xs font-semibold",
                            isError ? "bg-red-500/10 text-red-600" : "bg-primary/10 text-primary"
                          )}>
                            <div className="flex items-center gap-1.5">
                              {toolLabels[toolName] || '✨ Draft Preview'}
                            </div>
                            <button
                              onClick={() => {
                                const lastUserMsg = messages.filter(m => m.role === 'user').pop();
                                if (lastUserMsg) {
                                  sendMessage({ role: 'user', content: lastUserMsg.content as string, parts: [] } as any);
                                }
                              }}
                              title="Regenerate draft"
                              className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-primary/15 hover:text-primary"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          {/* Body */}
                          <div className={cn(
                            "border-t px-3.5 py-3 text-xs space-y-2 bg-background",
                            isError ? "border-red-500/20" : "border-primary/10"
                          )}>
                            <div className="flex gap-2 items-baseline">
                              <span className="text-muted-foreground font-medium w-14 shrink-0">To:</span>
                              <span className="font-semibold text-foreground truncate">{draftData.to || '(Original Sender)'}</span>
                            </div>
                            <div className="flex gap-2 items-baseline border-b border-border/60 pb-2">
                              <span className="text-muted-foreground font-medium w-14 shrink-0">Subject:</span>
                              <span className="font-semibold text-foreground truncate">{draftData.subject || '(No Subject)'}</span>
                            </div>
                            <p className="whitespace-pre-wrap text-foreground/80 pt-0.5 leading-relaxed">{draftData.body}</p>
                          </div>
                          {isError && (
                            <div className="text-xs font-medium text-red-500 px-3.5 py-2 bg-red-500/5 border-t border-red-500/10">{toolOutput}</div>
                          )}
                          {/* Actions */}
                          {!isError && (
                            <div className="flex items-center gap-2 border-t border-primary/10 bg-muted/30 px-3 py-2">
                              <button
                                onClick={() => setSendConfirmDraft(draftData)}
                                className="flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-1.5 text-[11px] font-semibold text-primary-foreground transition-all hover:bg-primary/90 active:scale-[0.97]"
                              >
                                <Send className="h-3 w-3" />
                                Send
                              </button>
                              <button
                                onClick={() => {
                                  store.setComposeData(draftData);
                                  store.setComposeOpen(true);
                                }}
                                className="flex items-center gap-1.5 rounded-lg bg-background px-3.5 py-1.5 text-[11px] font-medium text-foreground transition-all hover:bg-muted border border-border/60 active:scale-[0.97]"
                              >
                                <Pencil className="h-3 w-3" />
                                Edit
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    }
                    if (toolName === 'searchEmails' && toolOutput) {
                      let parsedResult = null;
                      try {
                        if (typeof toolOutput === 'string' && toolOutput.startsWith('{')) {
                          parsedResult = JSON.parse(toolOutput);
                        } else if (typeof toolOutput === 'object' && toolOutput.results) {
                          parsedResult = toolOutput;
                        }
                      } catch (e) {}

                      if (parsedResult?.results && parsedResult.results.length > 0) {
                        return (
                          <div key={toolKey} className="space-y-2 animate-in fade-in slide-in-from-bottom-2 duration-300">
                            <div className="flex items-center gap-1.5 rounded-lg bg-primary/10 px-2.5 py-1.5 text-xs text-primary font-medium">
                              <Sparkles className="h-3.5 w-3.5" />
                              Found {parsedResult.results.length} emails for &quot;{toolArgs?.query}&quot;
                            </div>
                            <div className="space-y-2 max-h-64 overflow-y-auto pr-1 custom-scrollbar">
                              {parsedResult.results.map((email: any) => (
                                <div 
                                  key={email.id} 
                                  onClick={() => store.setSelectedEmailId(email.id)}
                                  className="rounded-xl border border-border bg-background p-3 text-left transition-all hover:border-primary/50 hover:shadow-md cursor-pointer space-y-1.5 group"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold text-sm text-foreground truncate group-hover:text-primary transition-colors">{email.from}</span>
                                    <span className="text-[10px] text-muted-foreground shrink-0">
                                      {formatDistanceToNow(new Date(email.date), { addSuffix: true })}
                                    </span>
                                  </div>
                                  <div className="font-medium text-xs text-foreground truncate">{email.subject}</div>
                                  <div className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">{email.snippet}</div>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      }
                    }

                    return (
                    <div
                      key={toolKey}
                      className={cn(
                        "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs",
                        isError ? "bg-red-500/10 text-red-500" : "bg-primary/5 text-muted-foreground"
                      )}
                    >
                      {isError ? (
                        <X className="h-3 w-3 text-red-500" />
                      ) : (
                        <CheckCircle2 className="h-3 w-3 text-green-500" />
                      )}
                      {isError ? toolOutput : toolLabels[toolName] || `Executed ${toolName}`}
                    </div>
                    );
                  })}
                  {/* Text content */}
                  {text.trim().length > 0 && (
                    <div
                      className={cn(
                        'rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed',
                        msg.role === 'user'
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted text-foreground',
                      )}
                    >
                      <p className="whitespace-pre-wrap">{text}</p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* Streaming indicator — show only when waiting for first token */}
          {status === 'submitted' && (
            <div className="flex gap-2.5">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary/20 to-primary/10">
                <Bot className="h-3.5 w-3.5 text-primary" />
              </div>
              <div className="flex items-center gap-1.5 rounded-2xl bg-muted px-3.5 py-2.5 text-sm text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Thinking...
              </div>
            </div>
          )}

          {/* Error state */}
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              <span className="flex-1">Something went wrong. Please try again.</span>
              <button
                onClick={() => regenerate()}
                className="shrink-0 rounded p-1 transition-colors hover:bg-destructive/20"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="border-t border-border p-4">
          <div className="flex items-end gap-2">
            <textarea
              ref={textareaRef}
              data-testid="chat-input"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Ask me anything about your emails..."
              rows={1}
              style={{ maxHeight: '50vh' }}
              className="min-h-[40px] flex-1 resize-none rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/30"
            />
            <button
              onClick={handleSend}
              data-testid="chat-send"
              disabled={!inputValue.trim() || isStreaming}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground transition-all hover:bg-primary/90 active:scale-95 disabled:opacity-40 disabled:hover:bg-primary"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
    </div>
  );

  return (
    <>
      {/* Toggle button when closed */}
      {!isOpen && !isMobile && (
        <button
          onClick={onToggle}
          data-testid="chat-toggle"
          className="fixed bottom-6 right-6 z-40 flex items-center gap-2 rounded-full border border-border bg-card px-4 py-3 text-sm font-medium text-foreground shadow-lg transition-all hover:bg-muted hover:shadow-xl hover:scale-105 active:scale-95"
        >
          <Sparkles className="h-5 w-5 text-primary" />
          Ask AI
        </button>
      )}
      
      {/* Mobile Toggle Button (Floating FAB) */}
      {!isOpen && isMobile && (
        <button
          onClick={onToggle}
          data-testid="chat-toggle"
          className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105 hover:shadow-xl"
        >
          <Sparkles className="h-6 w-6" />
        </button>
      )}

      {isMobile ? (
        <Sheet open={isOpen} onOpenChange={(open) => !open && onToggle()}>
          <SheetContent side="right" className="w-[85vw] p-0 sm:w-96 border-l-0">
            {sidebarContent}
          </SheetContent>
        </Sheet>
      ) : (
        sidebarContent
      )}

      {/* Send Confirmation Dialog */}
      {sendConfirmDraft && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-[340px] rounded-2xl border border-border bg-background shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center gap-2 border-b border-border px-5 py-4">
              <Send className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold text-foreground">Send Email</h3>
            </div>
            <div className="space-y-3 px-5 py-4">
              <p className="text-xs text-muted-foreground">Are you sure you want to send this email?</p>
              <div className="rounded-lg border border-border bg-muted/50 p-3 text-xs space-y-1.5">
                <div className="flex gap-2">
                  <span className="text-muted-foreground font-medium w-12 shrink-0">To:</span>
                  <span className="font-semibold text-foreground truncate">{sendConfirmDraft.to}</span>
                </div>
                <div className="flex gap-2">
                  <span className="text-muted-foreground font-medium w-12 shrink-0">Subject:</span>
                  <span className="font-semibold text-foreground truncate">{sendConfirmDraft.subject}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-3">
              <button
                onClick={() => setSendConfirmDraft(null)}
                disabled={isSendingDraft}
                className="rounded-lg border border-border bg-muted px-4 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted/80 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  setIsSendingDraft(true);
                  try {
                    const formattedBody = sendConfirmDraft.body.replace(/\n/g, '<br/>');
                    await sendEmailAction(sendConfirmDraft.to, sendConfirmDraft.subject, formattedBody, {
                      inReplyTo: sendConfirmDraft.inReplyTo,
                      references: sendConfirmDraft.references,
                      threadId: sendConfirmDraft.threadId,
                    });
                    setSendConfirmDraft(null);
                    // Add a system-like toast
                    const successDiv = document.createElement('div');
                    successDiv.className = 'fixed top-4 right-4 z-[200] bg-green-500 text-white px-4 py-2 rounded-lg text-sm font-medium shadow-lg animate-in slide-in-from-top-2 duration-300';
                    successDiv.textContent = '✓ Email sent successfully!';
                    document.body.appendChild(successDiv);
                    setTimeout(() => successDiv.remove(), 3000);
                  } catch (err: any) {
                    const errorDiv = document.createElement('div');
                    errorDiv.className = 'fixed top-4 right-4 z-[200] bg-red-500 text-white px-4 py-2 rounded-lg text-sm font-medium shadow-lg';
                    errorDiv.textContent = `✗ Failed to send: ${err.message}`;
                    document.body.appendChild(errorDiv);
                    setTimeout(() => errorDiv.remove(), 4000);
                  } finally {
                    setIsSendingDraft(false);
                  }
                }}
                disabled={isSendingDraft}
                className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
              >
                {isSendingDraft ? (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Send className="h-3 w-3" />
                    Confirm Send
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
