"use client";

import Link from "next/link";
import { signIn } from "next-auth/react";
import { useSession } from "next-auth/react";
import { ArrowRight, PenTool, Users, Zap } from "lucide-react";

export default function Home() {
  const { data: session, status } = useSession();

  return (
    <main className="min-h-screen bg-background text-foreground flex flex-col justify-center items-center px-4 py-8 relative overflow-clip">

      {/* Background Decor */}
      <div className="absolute top-0 left-0 w-96 h-96 bg-primary/10 rounded-full blur-3xl -translate-y-1/2 -translate-x-1/2 pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-accent/5 rounded-full blur-3xl translate-y-1/2 translate-x-1/2 pointer-events-none" />

      <div className="max-w-4xl w-full space-y-8 md:space-y-12 text-center z-10">
        <div className="space-y-4 md:space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-muted border border-border text-xs md:text-sm font-medium text-muted-foreground animate-fade-in">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
            </span>
            Live Collaboration Ready
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-7xl font-bold tracking-tight bg-gradient-to-br from-foreground to-muted-foreground bg-clip-text text-transparent pb-2">
            Synapse Note
          </h1>
          <p className="text-base sm:text-xl md:text-2xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            The unified workspace for Researchers, Teachers, and Students.
            <br className="hidden md:block" />
            Draw, write, and sync ideas in real-time.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          {status === "authenticated" ? (
            <Link
              href="/room/demo"
              className="group flex items-center justify-center gap-3 px-6 py-3.5 md:px-8 md:py-4 bg-primary text-primary-foreground rounded-xl text-base md:text-lg font-semibold shadow-lg hover:shadow-primary/25 hover:-translate-y-0.5 active:scale-95 transition-all w-full sm:w-auto touch-manipulation"
            >
              Continue to Workspace
              <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
            </Link>
          ) : (
            <button
              onClick={() => signIn("google", { callbackUrl: '/room/demo' }).catch(() => {})}
              className="group flex items-center justify-center gap-3 px-6 py-3.5 md:px-8 md:py-4 bg-primary text-primary-foreground rounded-xl text-base md:text-lg font-semibold shadow-lg hover:shadow-primary/25 hover:-translate-y-0.5 active:scale-95 transition-all w-full sm:w-auto touch-manipulation"
            >
              Start New Session
              <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6 pt-6 md:pt-12 text-left">
          <div className="p-4 md:p-6 rounded-2xl bg-card border border-border shadow-sm hover:border-primary/50 active:border-primary/50 transition-colors">
            <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-3 md:mb-4">
              <PenTool size={20} />
            </div>
            <h3 className="text-base md:text-lg font-semibold mb-1 md:mb-2">Infinite Canvas</h3>
            <p className="text-sm text-muted-foreground">Draw freehand diagrams, mind maps, and sketches without boundaries.</p>
          </div>
          <div className="p-4 md:p-6 rounded-2xl bg-card border border-border shadow-sm hover:border-purple-500/50 active:border-purple-500/50 transition-colors">
            <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 flex items-center justify-center mb-3 md:mb-4">
              <Zap size={20} />
            </div>
            <h3 className="text-base md:text-lg font-semibold mb-1 md:mb-2">Hybrid Notebook</h3>
            <p className="text-sm text-muted-foreground">Combine structured text notes with visual drawings in one seamless view.</p>
          </div>
          <div className="p-4 md:p-6 rounded-2xl bg-card border border-border shadow-sm hover:border-green-500/50 active:border-green-500/50 transition-colors">
            <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 flex items-center justify-center mb-3 md:mb-4">
              <Users size={20} />
            </div>
            <h3 className="text-base md:text-lg font-semibold mb-1 md:mb-2">Real-time Sync</h3>
            <p className="text-sm text-muted-foreground">Collaborate instantly across devices. Teacher, Student, and Researcher modes.</p>
          </div>
        </div>
      </div>
    </main>
  );
}
