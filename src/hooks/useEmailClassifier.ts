'use client';

import { useEffect, useRef } from 'react';
import { useEmailStore } from '@/stores/emailStore';
import { classifyEmailsAction, EmailClassification } from '@/app/actions/ai';
import { useSession } from 'next-auth/react';

export function useEmailClassifier() {
  const { status } = useSession();
  const { emails, setEmails, activeFolder } = useEmailStore();
  const classifyingRef = useRef<Set<string>>(new Set());

  // Apply cached categories immediately on mount or when emails change
  useEffect(() => {
    if (emails.length === 0) return;
    
    let hasUpdates = false;
    const cachedCategoriesRaw = localStorage.getItem('ai_email_categories');
    const cachedCategories = cachedCategoriesRaw ? JSON.parse(cachedCategoriesRaw) : {};

    const updatedEmails = emails.map(email => {
      if (!email.aiCategory && cachedCategories[email.id]) {
        hasUpdates = true;
        return { ...email, aiCategory: cachedCategories[email.id] };
      }
      return email;
    });

    if (hasUpdates) {
      setEmails(updatedEmails);
    }
  }, [emails.length, setEmails]);

  useEffect(() => {
    if (status !== 'authenticated' || activeFolder !== 'inbox') return;

    // Wait a tick for the cache-apply effect above to run first
    const timeoutId = setTimeout(() => {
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
            // Update localStorage cache
            const cachedCategoriesRaw = localStorage.getItem('ai_email_categories');
            const cachedCategories = cachedCategoriesRaw ? JSON.parse(cachedCategoriesRaw) : {};
            classifications.forEach(c => {
              cachedCategories[c.id] = c.category;
            });
            localStorage.setItem('ai_email_categories', JSON.stringify(cachedCategories));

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
          // Remove from the classifying ref
          unclassifiedEmails.forEach((e) => classifyingRef.current.delete(e.id));
        });
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [emails, status, activeFolder, setEmails]);
}
