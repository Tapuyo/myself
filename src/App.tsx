import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AssistantLayout } from "./components/assistant/ui";
import { Footer } from "./components/Footer";
import { AssistantBar } from "./components/AssistantBar";
import { Nav } from "./components/Nav";
import AccountPage from "./pages/assistant/AccountPage";
import AdminPage from "./pages/assistant/AdminPage";
import AdminProjectPage from "./pages/assistant/AdminProjectPage";
import DashboardPage from "./pages/assistant/DashboardPage";
import LandingPage from "./pages/assistant/LandingPage";
import LoginPage from "./pages/assistant/LoginPage";
import ProjectPage from "./pages/assistant/ProjectPage";
import ResetPasswordPage from "./pages/assistant/ResetPasswordPage";
import SignupPage from "./pages/assistant/SignupPage";
import CallPage from "./pages/CallPage";
import ContactPage from "./pages/ContactPage";
import Home from "./pages/Home";
import WorkflowsPage from "./pages/WorkflowsPage";

export default function App() {
  return (
    <BrowserRouter>
      <div className="flex min-h-screen flex-col bg-white">
        <AssistantBar />
        <Nav />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/call" element={<CallPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/workflows" element={<WorkflowsPage />} />
            <Route path="/assistant" element={<AssistantLayout />}>
              <Route index element={<LandingPage />} />
              <Route path="signup" element={<SignupPage />} />
              <Route path="login" element={<LoginPage />} />
              <Route path="reset-password" element={<ResetPasswordPage />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="account" element={<AccountPage />} />
              <Route path="projects/:id" element={<ProjectPage />} />
              <Route path="admin" element={<AdminPage />} />
              <Route path="admin/:id" element={<AdminProjectPage />} />
            </Route>
          </Routes>
        </main>
        <Footer />
      </div>
    </BrowserRouter>
  );
}
