import { create } from 'zustand';
import type { ActiveExamSession } from '../types/database';

type ExamStore = {
  session: ActiveExamSession | null;
  setSession: (session: ActiveExamSession | null) => void;
};

export const useExamStore = create<ExamStore>((set) => ({
  session: null,
  setSession: (session) => set({ session }),
}));
