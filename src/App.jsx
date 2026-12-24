import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Dashboard from "./pages/Dashboard";
import Tournaments from "./pages/Tournaments";
import AdminDashboard from "./pages/AdminDashboard";
import Profile from "./pages/Profile";
import Teams from "./pages/Teams";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import Announcements from "./pages/Announcements";
import Schedule from "./pages/Schedule";
import Leaderboard from "./pages/Leaderboard";
import Players from "./pages/Players";
import LiveScoring from "./pages/LiveScoring";
import LiveMatch from "./pages/LiveMatch";
import BallTracker from "./pages/BallTracker";

function App() {
  return (
    <Router>
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/teams" element={<Teams />} />
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
        <Route path="/tournaments" element={<ProtectedRoute><Tournaments /></ProtectedRoute>} />
        <Route path="/admin" element={<ProtectedRoute adminOnly={true}><AdminDashboard /></ProtectedRoute>} />
        <Route path="/announcements" element={<Announcements />} />
        <Route path="/schedule" element={<Schedule />} />
        <Route path="/leaderboard" element={<Leaderboard />} />
        <Route path="/players" element={<Players />} />
        <Route path="/score" element={<ProtectedRoute scorerOnly={true}><LiveScoring /></ProtectedRoute>} />
        <Route path="/live" element={<LiveMatch />} />
        <Route path="/ball-tracker" element={<BallTracker />} />
      </Routes>
    </Router>
  );
}

export default App;