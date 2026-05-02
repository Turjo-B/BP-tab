import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Home from './pages/Home';
import NewTournament from './pages/NewTournament';
import Dashboard from './pages/Dashboard';
import Institutions from './pages/Institutions';
import Teams from './pages/Teams';
import Speakers from './pages/Speakers';
import Adjudicators from './pages/Adjudicators';
import Venues from './pages/Venues';
import Rounds from './pages/Rounds';
import Draw from './pages/Draw';
import AdjudicatorAllocation from './pages/AdjudicatorAllocation';
import BallotEntry from './pages/BallotEntry';
import Standings from './pages/Standings';
import Breaks from './pages/Breaks';
import Checkins from './pages/Checkins';
import Feedback from './pages/Feedback';
import PublicResults from './pages/PublicResults';

function TournamentLayout({ children }) {
  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <main className="flex-1 overflow-y-auto p-6">
        {children}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/tournaments/new" element={<NewTournament />} />
      <Route path="/public/:tid" element={<PublicResults />} />
      <Route path="/tournaments/:tid" element={<TournamentLayout><Dashboard /></TournamentLayout>} />
      <Route path="/tournaments/:tid/institutions" element={<TournamentLayout><Institutions /></TournamentLayout>} />
      <Route path="/tournaments/:tid/teams" element={<TournamentLayout><Teams /></TournamentLayout>} />
      <Route path="/tournaments/:tid/speakers" element={<TournamentLayout><Speakers /></TournamentLayout>} />
      <Route path="/tournaments/:tid/adjudicators" element={<TournamentLayout><Adjudicators /></TournamentLayout>} />
      <Route path="/tournaments/:tid/venues" element={<TournamentLayout><Venues /></TournamentLayout>} />
      <Route path="/tournaments/:tid/rounds" element={<TournamentLayout><Rounds /></TournamentLayout>} />
      <Route path="/tournaments/:tid/rounds/:rid/draw" element={<TournamentLayout><Draw /></TournamentLayout>} />
      <Route path="/tournaments/:tid/rounds/:rid/allocation" element={<TournamentLayout><AdjudicatorAllocation /></TournamentLayout>} />
      <Route path="/tournaments/:tid/rounds/:rid/ballots" element={<TournamentLayout><BallotEntry /></TournamentLayout>} />
      <Route path="/tournaments/:tid/standings" element={<TournamentLayout><Standings /></TournamentLayout>} />
      <Route path="/tournaments/:tid/breaks" element={<TournamentLayout><Breaks /></TournamentLayout>} />
      <Route path="/tournaments/:tid/checkins" element={<TournamentLayout><Checkins /></TournamentLayout>} />
      <Route path="/tournaments/:tid/feedback" element={<TournamentLayout><Feedback /></TournamentLayout>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
