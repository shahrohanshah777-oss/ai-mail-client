'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { Bot, Send, PanelRightClose, Sparkles, Loader2, RotateCcw, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useEmailStore } from '@/stores/emailStore';
import { sendEmailAction, trashEmailAction, untrashEmailAction } from '@/app/actions/mail';

interface ChatSidebarProps {
  isOpen: boolean;
  onToggle: () => void;
}

export function ChatSidebar({ isOpen, onToggle }: ChatSidebarProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const executedToolsRef = useRef<Set<string>>(new Set());
  const [inputValue, setInputValue] = useState('');
  const [chatSummary, setChatSummary] = useState<string>('');
  const [summarizedCount, setSummarizedCount] = useState(0);
  const [isSummarizing, setIsSummarizing] = useState(false);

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
      const args = (toolCall as any).args || (toolCall as any).input || {};
      
      try {
        switch (toolName) {
          case 'searchEmails':
            store.setSearchQuery(args.query);
            return 'SUCCESS: Searched emails.';
          case 'openEmail':
            store.setSelectedEmailId(args.emailId);
            return 'SUCCESS: Opened email.';
          case 'composeEmail': {
            let toAddress = args.to;
            // Fallback: if 'to' is empty and an email is selected, assume we are replying to it
            if (!toAddress && store.selectedEmailId) {
              const target = store.emails.find(e => e.id === store.selectedEmailId);
              if (target) toAddress = target.from.email;
            }
            store.setComposeData({ to: toAddress, subject: args.subject, body: args.body });
            store.setComposeOpen(true);
            return 'SUCCESS: Compose modal opened with the provided details.';
          }
          case 'replyToEmail': {
            const replyEmailId = args.emailId || store.selectedEmailId;
            const targetEmail = store.emails.find(e => e.id === replyEmailId);
            if (!targetEmail) return 'Error: No email selected to reply to.';
            
            const replySubject = targetEmail.subject.startsWith('Re:') ? targetEmail.subject : `Re: ${targetEmail.subject}`;
            store.setComposeData({ to: targetEmail.from.email, subject: replySubject, body: args.body || '' });
            store.setComposeOpen(true);
            return 'SUCCESS: Reply modal opened.';
          }
          case 'forwardEmail': {
            const forwardEmailId = args.emailId || store.selectedEmailId;
            const targetEmail = store.emails.find(e => e.id === forwardEmailId);
            if (!targetEmail) return 'Error: No email selected to forward.';
            
            const forwardSubject = targetEmail.subject.startsWith('Fwd:') ? targetEmail.subject : `Fwd: ${targetEmail.subject}`;
            store.setComposeData({ to: args.to || '', subject: forwardSubject, body: args.body || '' });
            store.setComposeOpen(true);
            return 'SUCCESS: Forward modal opened.';
          }
          case 'filterByLabel':
            store.setActiveFolder(args.label);
            store.setSelectedEmailId(null);
            return 'SUCCESS: Filtered inbox.';
          case 'filterByCategory':
            store.setActiveCategory(args.category);
            store.setActiveFolder('inbox'); // Always switch to inbox when filtering by category
            store.setSelectedEmailId(null);
            return 'SUCCESS: Switched category view.';
          case 'archiveEmail':
            if (store.selectedEmailId === args.emailId) {
              store.setSelectedEmailId(null);
            }
            return 'SUCCESS: Archived email.';
          case 'deleteEmail':
            await trashEmailAction(args.emailId);
            if (store.selectedEmailId === args.emailId) {
              store.setSelectedEmailId(null);
            }
            // Filter out the deleted email from the local store immediately for snappier UI
            store.setEmails(store.emails.filter(e => e.id !== args.emailId));
            return 'SUCCESS: Moved email to bin.';
          case 'restoreEmail':
            await untrashEmailAction(args.emailId);
            if (store.selectedEmailId === args.emailId) {
              store.setSelectedEmailId(null);
            }
            // Filter out the restored email from the bin view immediately
            store.setEmails(store.emails.filter(e => e.id !== args.emailId));
            return 'SUCCESS: Restored email to inbox.';
          case 'markAsRead':
            return 'SUCCESS: Marked email as read.';

          default:
            return 'Tool executed';
        }
      } catch (error: any) {
        return 'Error executing tool: ' + (error.message || 'Unknown error');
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
      .catch(err => console.error('Failed to summarize chat:', err))
      .finally(() => setIsSummarizing(false));
    }
  }, [messages, chatSummary, isSummarizing, status, summarizedCount]);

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
    sendEmail: '🚀 Sent email',
    summarizeEmail: '✨ Summarized email',
  };

  return (
    <>
      {/* Toggle button when closed */}
      {!isOpen && (
        <button
          onClick={onToggle}
          className="absolute right-4 top-4 z-10 flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground shadow-lg transition-all hover:bg-muted hover:shadow-xl"
        >
          <Sparkles className="h-4 w-4 text-primary" />
          AI Assistant
        </button>
      )}

      {/* Sidebar panel */}
      <div
        className={cn(
          'flex h-full flex-col border-l border-border bg-card transition-all duration-300',
          isOpen ? 'w-80' : 'w-0 overflow-hidden border-l-0',
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-primary/70">
              <Bot className="h-4 w-4 text-primary-foreground" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">AI Assistant</h3>
              <p className="text-[11px] text-muted-foreground">Powered by Gemini</p>
            </div>
          </div>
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
            if (msg.role === 'assistant' && msg.parts?.length) {
              console.log('[Chat UI] Message parts types:', msg.parts.map((p: any) => ({ type: p.type, toolName: p.toolName, state: p.state, hasResult: !!p.result, hasOutput: !!p.output })));
            }
            const hasContent = text.trim().length > 0 || toolParts.length > 0;

            // Skip completely empty messages
            if (!hasContent) return null;

            return (
              <div
                key={msg.id}
                className={cn('flex gap-2.5', msg.role === 'user' ? 'justify-end' : 'justify-start')}
              >
                {msg.role === 'assistant' && (
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary/20 to-primary/10">
                    <Bot className="h-3.5 w-3.5 text-primary" />
                  </div>
                )}
                <div className="max-w-[85%] space-y-1.5">
                  {/* Tool invocation indicators */}
                  {msg.role === 'assistant' && toolParts.map((part: any) => {
                    // Extract toolName: could be part.toolName or derived from part.type ('tool-summarizeEmail' → 'summarizeEmail')
                    const toolName = part.toolName || (part.type?.startsWith('tool-') ? part.type.slice(5) : part.type);
                    const toolOutput = part.result ?? part.output;
                    const toolKey = part.toolCallId || part.id || toolName;
                    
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
                      {toolLabels[toolName] || `Executed ${toolName}`}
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
              className="max-h-24 min-h-[40px] flex-1 resize-none rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/30"
            />
            <button
              onClick={handleSend}
              disabled={!inputValue.trim() || isStreaming}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground transition-all hover:bg-primary/90 active:scale-95 disabled:opacity-40 disabled:hover:bg-primary"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
