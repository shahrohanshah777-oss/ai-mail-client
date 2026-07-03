'use client';

import { useEffect, useRef } from 'react';
import { getProfileHistoryIdAction, syncEmailsAction, startWatchAction } from '@/app/actions/mail';
import { useEmailStore } from '@/stores/emailStore';
import { toast } from 'sonner';
import { useSession } from 'next-auth/react';

export function useEmailSync(pollingIntervalMs = 30000) {
  const { status } = useSession();
  const setEmails = useEmailStore(state => state.setEmails);
  const historyIdRef = useRef<string | null>(null);

  useEffect(() => {
    // Only start sync if the user is authenticated
    if (status !== 'authenticated') return;

    let eventSource: EventSource | null = null;

    const initializeHistoryId = async () => {
      try {
        const id = await getProfileHistoryIdAction();
        historyIdRef.current = id;
        
        // Start watching via Pub/Sub
        await startWatchAction();
      } catch (error) {
        console.error('Failed to initialize history ID for sync:', error);
      }
    };

    const pollForChanges = async () => {
      if (!historyIdRef.current) return;

      try {
        const result = await syncEmailsAction(historyIdRef.current);
        
        if (result) {
          // Update the history ID to the new one
          historyIdRef.current = result.historyId;

          if (result.newEmails && result.newEmails.length > 0) {
            // Prepend new emails
            setEmails((prev) => {
              // Avoid duplicates if the email is somehow already in the list
              const existingIds = new Set(prev.map(e => e.id));
              const trulyNewEmails = result.newEmails.filter(e => !existingIds.has(e.id));
              return [...trulyNewEmails, ...prev];
            });

            // Show a toast notification
            const count = result.newEmails.length;
            toast.success(`You have ${count} new email${count > 1 ? 's' : ''}!`);
          }
        }
      } catch (error) {
        console.error('Error during email polling:', error);
      }
    };

    // 1. Initialize historyId
    initializeHistoryId().then(() => {
      // 2. Start SSE connection
      eventSource = new EventSource('/api/events');

      eventSource.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.type === 'refresh') {
          console.log('Received push notification, syncing emails...');
          pollForChanges();
        }
      };

      eventSource.onerror = (err) => {
        console.error('SSE Error:', err);
      };
    });

    // 3. Fallback: Add robust polling (every 5 seconds) to simulate instantaneous 
    // updates in local development where Pub/Sub webhooks cannot reach localhost.
    const intervalId = setInterval(() => {
      pollForChanges();
    }, 5000); // 5 seconds for near-instant updates

    return () => {
      if (eventSource) {
        eventSource.close();
      }
      clearInterval(intervalId);
    };
  }, [status, setEmails]);

  return null;
}
