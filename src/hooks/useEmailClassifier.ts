'use client';

import { useEffect, useRef } from 'react';
import { useEmailStore } from '@/stores/emailStore';
import { classifyEmailsAction, EmailClassification } from '@/app/actions/ai';
import { useSession } from 'next-auth/react';

export function useEmailClassifier() {
  const { status } = useSession();
  const { emails, setEmails } = useEmailStore();
  const classifyingRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (status !== 'authenticated') return;

    // Find emails that don't have an aiCategory and aren't currently being classified
    const unclassifiedEmails = emails.filter(
      (e) => !e.aiCategory && !classifyingRef.current.has(e.id)
    );

    console.log('[Classifier] Total emails:', emails.length, 'Unclassified:', unclassifiedEmails.length);

    if (unclassifiedEmails.length === 0) return;

    // Mark them as being classified to avoid duplicate API calls
    unclassifiedEmails.forEach((e) => classifyingRef.current.add(e.id));

    // Prepare payload for AI (only need minimal text)
    const payload = unclassifiedEmails.map((e) => ({
      id: e.id,
      subject: e.subject,
      snippet: e.snippet,
      sender: e.from.name || e.from.email,
    }));

    console.log('[Classifier] Triggering classification for:', payload.map(p => p.subject));

    // Call the server action
    classifyEmailsAction(payload)
      .then((classifications: EmailClassification[]) => {
        console.log('[Classifier] Received classifications:', classifications);
        if (classifications.length > 0) {
          // Update the store with the new categories
          setEmails((prev) =>
            prev.map((email) => {
              const classification = classifications.find((c) => c.id === email.id);
              if (classification) {
                return { ...email, aiCategory: classification.category };
              }
              return email;
            })
          );
        }
      })
      .catch((error) => {
        console.error('Error classifying emails:', error);
      })
      .finally(() => {
        // Remove from the classifying ref so they could be retried if it failed,
        // but typically they'd get re-evaluated on next render if still missing category.
        // Actually, if it fails, maybe we don't want to infinite loop. Let's keep them in the ref
        // or just rely on the component unmounting to clear the ref.
      });
  }, [emails, status, setEmails]);
}
