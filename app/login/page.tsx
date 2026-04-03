
"use client";

import { signIn } from "next-auth/react";
import { ArrowRight } from "lucide-react";

export default function LoginPage() {
    return (
        <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
            <div className="max-w-md w-full text-center space-y-8">
                <div className="space-y-2">
                    <h1 className="text-4xl font-bold bg-gradient-to-br from-foreground to-muted-foreground bg-clip-text text-transparent">
                        Welcome Back
                    </h1>
                    <p className="text-muted-foreground">Sign in to access your secure research workspace.</p>
                </div>

                <button
                    onClick={() => signIn("google", { callbackUrl: "/room/demo" })}
                    className="w-full flex items-center justify-center gap-3 px-8 py-4 bg-card border border-border rounded-xl text-lg font-medium shadow-sm hover:border-primary/50 hover:shadow-lg transition-all group"
                >
                    <img src="https://authjs.dev/img/providers/google.svg" alt="Google" className="w-6 h-6" />
                    <span>Continue with Google</span>
                    <ArrowRight className="w-5 h-5 ml-auto text-muted-foreground group-hover:text-primary transition-colors" />
                </button>

                <p className="text-xs text-muted-foreground mt-8">
                    By clicking continue, you agree to our Terms of Service and Privacy Policy.
                </p>
            </div>
        </div>
    );
}
