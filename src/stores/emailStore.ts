import { create } from 'zustand';
import { Email } from '@/types/email';
import { ComposeData } from '@/components/mail/compose-modal';

interface EmailState {
  activeFolder: string;
  activeCategory: string;
  selectedEmailId: string | null;
  activeThread: Email[] | null;
  isChatOpen: boolean;
  isComposeOpen: boolean;
  
  emails: Email[];
  isLoading: boolean;
  
  nextPageToken: string | undefined;
  isFetchingMore: boolean;
  
  searchQuery: string;
  composeData: ComposeData | undefined;

  // Actions
  setActiveFolder: (folder: string) => void;
  setActiveCategory: (category: string) => void;
  setSelectedEmailId: (id: string | null) => void;
  setActiveThread: (thread: Email[] | null) => void;
  setChatOpen: (isOpen: boolean) => void;
  setComposeOpen: (isOpen: boolean) => void;
  
  setEmails: (emails: Email[] | ((prev: Email[]) => Email[])) => void;
  setIsLoading: (isLoading: boolean) => void;
  
  setNextPageToken: (token: string | undefined) => void;
  setIsFetchingMore: (isFetching: boolean) => void;
  
  setSearchQuery: (query: string) => void;
  setComposeData: (data: ComposeData | undefined) => void;
}

export const useEmailStore = create<EmailState>((set) => ({
  activeFolder: 'inbox',
  activeCategory: 'All',
  selectedEmailId: null,
  activeThread: null,
  isChatOpen: true,
  isComposeOpen: false,
  
  emails: [],
  isLoading: true,
  
  nextPageToken: undefined,
  isFetchingMore: false,
  
  searchQuery: '',
  composeData: undefined,

  setActiveFolder: (folder) => set({ activeFolder: folder }),
  setActiveCategory: (category) => set({ activeCategory: category }),
  setSelectedEmailId: (id) => set({ selectedEmailId: id }),
  setActiveThread: (thread) => set({ activeThread: thread }),
  setChatOpen: (isOpen) => set({ isChatOpen: isOpen }),
  setComposeOpen: (isOpen) => set({ isComposeOpen: isOpen }),
  
  setEmails: (emailsOrUpdater) => set((state) => ({
    emails: typeof emailsOrUpdater === 'function' ? emailsOrUpdater(state.emails) : emailsOrUpdater
  })),
  setIsLoading: (isLoading) => set({ isLoading }),
  
  setNextPageToken: (token) => set({ nextPageToken: token }),
  setIsFetchingMore: (isFetching) => set({ isFetchingMore: isFetching }),
  
  setSearchQuery: (query) => set({ searchQuery: query }),
  setComposeData: (data) => set({ composeData: data }),
}));
