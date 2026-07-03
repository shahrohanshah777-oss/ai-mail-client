'use client';

import { signIn } from 'next-auth/react';
import { Bot, Mail, Sparkles, Shield } from 'lucide-react';

export default function SignInPage() {
  return (
    <div className="flex min-h-full">
      {/* Left panel — Branding */}
      <div className="hidden flex-1 flex-col justify-between bg-gradient-to-br from-primary via-primary/90 to-primary/70 p-12 lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm">
            <Bot className="h-5 w-5 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">
            M<span className="text-white/80">A<span style={{ fontFamily: '"MS UI Gothic", sans-serif' }}>I</span></span>L
          </h1>
        </div>

        <div className="space-y-6">
          <h2 className="text-4xl font-bold leading-tight text-white">
            Your email,
            <br />
            supercharged with AI.
          </h2>
          <p className="max-w-md text-lg text-white/80">
            Search, compose, reply, and manage your inbox using natural language. Let AI handle the
            heavy lifting while you focus on what matters.
          </p>

          <div className="space-y-4 pt-4">
            {[
              {
                icon: Mail,
                title: 'Smart Email Management',
                desc: 'Search and filter with natural language commands',
              },
              {
                icon: Sparkles,
                title: 'AI-Powered Compose',
                desc: 'Draft emails with AI assistance in seconds',
              },
              {
                icon: Shield,
                title: 'Secure & Private',
                desc: 'Your data stays between you and Google',
              },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15 backdrop-blur-sm">
                  <Icon className="h-4 w-4 text-white" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">{title}</p>
                  <p className="text-sm text-white/70">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="text-sm text-white/50">© 2025 MAIL. Built with Next.js & AI.</p>
      </div>

      {/* Right panel — Sign in form */}
      <div className="flex flex-1 flex-col items-center justify-center bg-background px-8">
        <div className="w-full max-w-sm space-y-8">
          {/* Mobile logo */}
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
              <Bot className="h-4.5 w-4.5 text-primary-foreground" />
            </div>
            <h1 className="text-lg font-semibold tracking-tight text-foreground">
              M<span className="text-primary">A<span style={{ fontFamily: '"MS UI Gothic", sans-serif' }}>I</span></span>L
            </h1>
          </div>

          <div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground">Welcome back</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Sign in with your Google account to access your emails and start using AI-powered
              email management.
            </p>
          </div>

          <button
            onClick={() => signIn('google', { callbackUrl: '/' })}
            className="flex w-full items-center justify-center gap-3 rounded-xl border border-border bg-card px-6 py-3.5 text-sm font-medium text-foreground shadow-sm transition-all hover:bg-muted hover:shadow-md active:scale-[0.98]"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24">
              <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
                fill="#4285F4"
              />
              <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                fill="#34A853"
              />
              <path
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                fill="#FBBC05"
              />
              <path
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                fill="#EA4335"
              />
            </svg>
            Sign in with Google
          </button>

          <p className="text-center text-xs text-muted-foreground">
            By signing in, you grant InboxAI read and send access to your Gmail.
            <br />
            We never store your emails on our servers.
          </p>
        </div>
      </div>
    </div>
  );
}
