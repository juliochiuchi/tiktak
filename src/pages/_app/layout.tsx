import { Outlet, createFileRoute, useRouterState } from "@tanstack/react-router"
import { ArrowUpRight } from "lucide-react"

import { ToastProvider } from "@/components/app/toast"
import { TopNav } from "@/components/app/top-nav"

export const Route = createFileRoute('/_app')({
  component: AppLayout,
})

function AppLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  return (
    <ToastProvider>
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <TopNav />
        <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-6 sm:px-7 sm:py-10 lg:px-6">
          <div
            key={pathname}
            className="animate-in fade-in slide-in-from-bottom-1 duration-300 ease-out"
          >
            <Outlet />
          </div>
        </main>
        <footer className="mx-auto w-full max-w-6xl px-5 pb-8 sm:px-7 lg:px-6">
          <p className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 border-t border-border/60 pt-6 text-xs text-muted-foreground">
            <span>Desenvolvido por</span>
            <a
              href="https://msjc.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 transition-colors hover:text-primary hover:underline"
            >
              Julio Chiuchi
              <ArrowUpRight className="size-3.5" />
            </a>
          </p>
        </footer>
      </div>
    </ToastProvider>
  )
}
