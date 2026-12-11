import { Outlet } from "react-router-dom";
import Footer from "../components/layout/Footer";
import Navbar from "../components/layout/Navbar";
import AIAssistantWidget from "../components/ui/AIAssistantWidget";
import CompareFloatingBar from "../components/ui/CompareFloatingBar";
import ToastContainer from "../components/ui/ToastContainer";

export default function MainLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-navy-950 dark:text-slate-100">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <CompareFloatingBar />
      <AIAssistantWidget />
      <ToastContainer />
    </div>
  );
}
