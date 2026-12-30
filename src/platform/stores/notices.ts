import { create } from 'zustand';

export interface Notice {
  id: string;
  message: string;
}

interface NoticeState {
  notices: Notice[];
  push: (message: string) => void;
  dismiss: (id: string) => void;
}

/** Non-blocking app notices (storage trouble etc.). Not persisted. */
export const useNoticeStore = create<NoticeState>((set) => ({
  notices: [],
  push: (message) =>
    set((s) =>
      s.notices.some((n) => n.message === message)
        ? s
        : { notices: [...s.notices, { id: `${Date.now()}-${s.notices.length}`, message }] },
    ),
  dismiss: (id) => set((s) => ({ notices: s.notices.filter((n) => n.id !== id) })),
}));
