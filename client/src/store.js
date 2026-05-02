import { create } from 'zustand';

const useStore = create((set) => ({
  activeTournament: null,
  setActiveTournament: (t) => set({ activeTournament: t }),
}));

export default useStore;
