import { useState, useEffect, useRef } from 'react';
import { generateQuickRepliesAction } from '@/app/actions/ai';

export function useQuickReplies(email: any) {
  const [replies, setReplies] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const cacheRef = useRef<Record<string, string[]>>({});

  useEffect(() => {
    let mounted = true;

    if (!email) {
      setReplies([]);
      return;
    }

    if (cacheRef.current[email.id]) {
      setReplies(cacheRef.current[email.id]);
      return;
    }

    const fetchReplies = async () => {
      setIsGenerating(true);
      setReplies([]);
      try {
        const generated = await generateQuickRepliesAction({
          subject: email.subject || '',
          sender: email.from?.name || email.from?.email || '',
          body: email.body || '',
        });
        
        if (mounted && generated && generated.length > 0) {
          cacheRef.current[email.id] = generated;
          setReplies(generated);
        }
      } catch (error) {
        console.error('Failed to generate quick replies:', error);
      } finally {
        if (mounted) {
          setIsGenerating(false);
        }
      }
    };

    fetchReplies();

    return () => {
      mounted = false;
    };
  }, [email]);

  return { replies, isGenerating };
}
