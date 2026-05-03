import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Register from './pages/Register';
import AcceptInvite from './pages/AcceptInvite';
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
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <Navbar onMenuToggle={() => setSidebarOpen(o => !o)} />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}

function Protected({ children }) {
  return <ProtectedRoute>{children}</ProtectedRoute>;
}

export default function App() {
  return (
    <Routes>
      {/* Public auth routes */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/invite/:token" element={<AcceptInvite />} />

      {/* Public results page (no auth required) */}
      <Route path="/public/:tid" element={<PublicResults />} />

      {/* Protected app routes */}
      <Route path="/" element={<Protected><Home /></Protected>} />
      <Route path="/tournaments/new" element={<Protected><NewTournament /></Protected>} />
      <Route path="/tournaments/:tid" element={<Protected><TournamentLayout><Dashboard /></TournamentLayout></Protected>} />
      <Route path="/tournaments/:tid/institutions" element={<Protected><TournamentLayout><Institutions /></TournamentLayout></Protected>} />
      <Route path="/tournaments/:tid/teams" element={<Protected><TournamentLayout><Teams /></TournamentLayout></Protected>} />
      <Route path="/tournaments/:tid/speakers" element={<Protected><TournamentLayout><Speakers /></TournamentLayout></Protected>} />
      <Route path="/tournaments/:tid/adjudicators" element={<Protected><TournamentLayout><Adjudicators /></TournamentLayout></Protected>} />
      <Route path="/tournaments/:tid/venues" element={<Protected><TournamentLayout><Venues /></TournamentLayout></Protected>} />
      <Route path="/tournaments/:tid/rounds" element={<Protected><TournamentLayout><Rounds /></TournamentLayout></Protected>} />
      <Route path="/tournaments/:tid/rounds/:rid/draw" element={<Protected><TournamentLayout><Draw /></TournamentLayout></Protected>} />
      <Route path="/tournaments/:tid/rounds/:rid/allocation" element={<Protected><TournamentLayout><AdjudicatorAllocation /></TournamentLayout></Protected>} />
      <Route path="/tournaments/:tid/rounds/:rid/ballots" element={<Protected><TournamentLayout><BallotEntry /></TournamentLayout></Protected>} />
      <Route path="/tournaments/:tid/standings" element={<Protected><TournamentLayout><Standings /></TournamentLayout></Protected>} />
      <Route path="/tournaments/:tid/breaks" element={<Protected><TournamentLayout><Breaks /></TournamentLayout></Protected>} />
      <Route path="/tournaments/:tid/checkins" element={<Protected><TournamentLayout><Checkins /></TournamentLayout></Protected>} />
      <Route path="/tournaments/:tid/feedback" element={<Protected><TournamentLayout><Feedback /></TournamentLayout></Protected>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
