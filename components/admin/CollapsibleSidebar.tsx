"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useDialogAccessibility } from "@/components/ui/useDialogAccessibility"
import {
  BarChart3,
  Users,
  Settings,
  FileText,
  LayoutDashboard,
  ChevronRight,
  ArrowLeft,
  ChevronLeft,
  ChevronRight as ChevronRightIcon,
  Menu,
  X,
  Target,
  Lock,
  Image as ImageIcon,
  MessageSquare,
  CreditCard,
  Megaphone,
  Cpu,
  Activity,
  GraduationCap
} from "lucide-react"

interface CollapsibleSidebarProps {
  userName?: string
  userRole?: string
  userInitial?: string
}

export default function CollapsibleSidebar({ 
  userName = "Admin",
  userRole = "ADMIN",
  userInitial = "A"
}: CollapsibleSidebarProps) {
  // Initialize state to false (same on server and client to avoid hydration mismatch)
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [isMobileOpen, setIsMobileOpen] = useState(false)
  const mobileSidebarRef = useDialogAccessibility<HTMLElement>(isMobileOpen, () => setIsMobileOpen(false))

  // Load state from localStorage after hydration (client-side only)
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedState = localStorage.getItem("admin-sidebar-collapsed")
      if (savedState !== null) {
        setIsCollapsed(savedState === "true")
      }
    }
  }, [])

  // Save state to localStorage
  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("admin-sidebar-collapsed", isCollapsed.toString())
    }
  }, [isCollapsed])

  const toggleSidebar = () => {
    const newState = !isCollapsed
    setIsCollapsed(newState)
    
    // Dispatch custom event for other components to listen to
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("sidebar-toggle", {
          detail: { isCollapsed: newState }
        })
      )
    }
  }

  const toggleMobileSidebar = () => {
    setIsMobileOpen(!isMobileOpen)
  }

  const menuItems = [
    { label: "Dashboard", href: "/admin", icon: LayoutDashboard, adminOnly: true },
    { label: "Content CMS", href: "/admin/cms", icon: FileText },
    { label: "AI Control Center", href: "/admin/ai", icon: Cpu, adminOnly: true },
    { label: "System Health", href: "/admin/system-health", icon: Activity, adminOnly: true },
    { label: "Inquiries & Contact", href: "/admin/messages", icon: MessageSquare, adminOnly: true },
    { label: "Media Library", href: "/admin/media", icon: ImageIcon },
    { label: "Study Material", href: "/admin/study", icon: GraduationCap },
    { label: "Product Content", href: "/admin/product-content", icon: Megaphone },
    { label: "Predictions", href: "/admin/predictions", icon: Target },
    { label: "User Management", href: "/admin/users", icon: Users, adminOnly: true },
    { label: "UPI Payments", href: "/admin/payments", icon: CreditCard, adminOnly: true },
    { label: "Analytics", href: "/admin/analytics", icon: BarChart3, adminOnly: true },
    { label: "Settings", href: "/admin/settings", icon: Settings, adminOnly: true },
  ]

  // Sidebar width classes
  const sidebarWidth = isCollapsed ? "w-16" : "w-64"
  

  return (
    <>
      {/* Mobile Toggle Button (only visible on small screens) */}
      <button
        onClick={toggleMobileSidebar}
        className="lg:hidden fixed top-20 left-4 z-50 p-2 rounded-lg bg-surface border border-border text-content-primary"
        aria-label={isMobileOpen ? "Close sidebar" : "Open sidebar"}
        aria-expanded={isMobileOpen}
        aria-controls="admin-mobile-sidebar"
      >
        {isMobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
      </button>

      {/* Desktop Sidebar */}
      <aside 
        className={`
          fixed top-16 bottom-0 left-0 
          ${sidebarWidth}
          bg-surface border-r border-border-subtle z-40
          hidden lg:flex lg:flex-col
          transition-all duration-300 ease-in-out
          ${isCollapsed ? 'sidebar-collapsed' : 'sidebar-expanded'}
        `}
      >
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {/* Header with Toggle Button */}
          <div className={`shrink-0 flex items-center justify-between ${isCollapsed ? "px-3 py-5" : "px-5 py-5"}`}>
            <div className={`overflow-hidden transition-all duration-300 ${isCollapsed ? 'w-0 opacity-0' : 'w-auto opacity-100'}`}>
              <h2 className="text-[10px] font-bold uppercase tracking-[0.2em] text-brand mb-1 whitespace-nowrap">
                Admin Portal
              </h2>
              <div className="h-px w-8 bg-primary opacity-30"></div>
            </div>
            
            {/* Toggle Button */}
            <button
              onClick={toggleSidebar}
              className="p-1.5 rounded-lg hover:bg-accent transition-colors"
              aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {isCollapsed ? (
                <ChevronRightIcon className="w-4 h-4 text-content-muted" />
              ) : (
                <ChevronLeft className="w-4 h-4 text-content-muted" />
              )}
            </button>
          </div>

          {/* Navigation */}
          <nav className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain touch-pan-y ui-scroll-region px-2 pb-3 space-y-1 [scrollbar-width:thin]" aria-label="Admin sections" tabIndex={0} data-lenis-prevent>
            {menuItems.map((item) => {
              const isLocked = item.adminOnly && userRole !== "ADMIN"
              
              if (isLocked) {
                return (
                  <div 
                    key={item.href}
                    className={`
                      flex items-center gap-3 px-3 py-2.5 rounded-lg 
                      transition-all relative overflow-hidden group
                      cursor-not-allowed bg-transparent
                      ${isCollapsed ? 'justify-center !px-1 gap-0' : ''}
                    `}
                    title={isCollapsed ? `${item.label} (Locked)` : "LOCKED"}
                  >
                    <div className="absolute inset-y-2 left-0 w-1 bg-slate-600 rounded-full scale-y-0 transition-transform duration-200"></div>
                    <item.icon className="w-5 h-5 flex-shrink-0 text-content-muted" />
                    
                    <span className={`
                      text-sm font-medium transition-all duration-300 text-content-muted
                      ${isCollapsed ? 'w-0 opacity-0 overflow-hidden' : 'w-auto opacity-100'}
                    `}>
                      {item.label}
                    </span>
                    
                    {!isCollapsed && (
                      <Lock className="ml-auto w-4 h-4 text-content-muted flex-shrink-0" />
                    )}
                  </div>
                )
              }

              return (
              <Link 
                key={item.href}
                href={item.href} 
                className={`
                  flex items-center gap-3 px-3 py-2.5 rounded-lg 
                  hover:bg-accent transition-all
                  text-content-muted hover:text-content-primary
                  group relative overflow-hidden
                  ${isCollapsed ? 'justify-center !px-1 gap-0' : ''}
                `}
                title={isCollapsed ? item.label : undefined}
              >
                <div className="absolute inset-y-2 left-0 w-1 bg-primary rounded-full scale-y-0 group-hover:scale-y-100 transition-transform duration-200"></div>
                <item.icon className="w-5 h-5 flex-shrink-0" />
                
                {/* Label - hidden when collapsed */}
                <span className={`
                  text-sm font-medium transition-all duration-300
                  ${isCollapsed ? 'w-0 opacity-0 overflow-hidden' : 'w-auto opacity-100'}
                `}>
                  {item.label}
                </span>
                
                {/* Chevron - hidden when collapsed */}
                <ChevronRight className={`
                  ml-auto w-4 h-4 opacity-20 group-hover:opacity-60 transition-opacity flex-shrink-0
                  ${isCollapsed ? 'hidden' : ''}
                `} />
              </Link>
            )})}
          </nav>

          {/* User Profile / Exit Control */}
          <div className="shrink-0 p-2 border-t border-border-subtle bg-surface">
            <div className={`
              flex items-center gap-3 px-2 py-3 mb-2 
              bg-surface-muted rounded-2xl border border-border-subtle
              ${isCollapsed ? 'justify-center !px-1 gap-0' : ''}
            `}>
              <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-xs font-bold text-primary-foreground shadow-lg flex-shrink-0">
                {userInitial}
              </div>
              
              {/* User Info - hidden when collapsed */}
              <div className={`
                overflow-hidden transition-all duration-300
                ${isCollapsed ? 'w-0 opacity-0' : 'w-auto opacity-100'}
              `}>
                <p className="text-sm font-semibold text-content-primary truncate">{userName}</p>
                <p className="text-[10px] text-content-muted truncate uppercase tracking-tight">{userRole}</p>
              </div>
            </div>
            
            <Link 
              href="/"
              className={`
                flex items-center gap-3 px-3 py-2.5 rounded-lg 
                hover:bg-red-500/10 text-content-muted hover:text-error
                transition-all font-medium text-sm group
                ${isCollapsed ? 'justify-center !px-1 gap-0' : ''}
              `}
              title={isCollapsed ? "Back to Site" : undefined}
            >
              <ArrowLeft className={`
                w-4 h-4 group-hover:-translate-x-1 transition-transform flex-shrink-0
                ${isCollapsed ? 'm-0' : ''}
              `} />
              
              {/* Label - hidden when collapsed */}
              <span className={`
                transition-all duration-300
                ${isCollapsed ? 'w-0 opacity-0 overflow-hidden' : 'w-auto opacity-100'}
              `}>
                Back to Site
              </span>
            </Link>
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {isMobileOpen && (
        <button
          type="button"
          className="lg:hidden fixed inset-0 bg-black/50 z-30 cursor-default"
          onClick={() => setIsMobileOpen(false)}
          aria-label="Close admin navigation"
          tabIndex={-1}
        />
      )}

      {/* Mobile Sidebar */}
      <aside
        ref={mobileSidebarRef}
        id="admin-mobile-sidebar"
        className={`
          lg:hidden fixed top-16 bottom-0 left-0 w-64 max-w-[85vw]
          bg-surface border-r border-border-subtle z-40
          transform transition-transform duration-300 ease-in-out
          ${isMobileOpen ? 'translate-x-0' : '-translate-x-full'}
          flex flex-col
        `}
        role="dialog"
        aria-modal="true"
        aria-label="Admin navigation"
        aria-hidden={!isMobileOpen}
        inert={!isMobileOpen}
        tabIndex={-1}
      >
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {/* Mobile Header */}
          <div className="shrink-0 flex items-center justify-between px-5 py-5">
            <div>
              <h2 className="text-[10px] font-bold uppercase tracking-[0.2em] text-brand mb-1">
                Admin Portal
              </h2>
              <div className="h-px w-8 bg-primary opacity-30"></div>
            </div>
            <button
              type="button"
              onClick={() => setIsMobileOpen(false)}
              className="p-2 rounded-lg text-content-muted hover:text-content-primary hover:bg-accent transition-colors"
              aria-label="Close admin navigation"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Mobile Navigation */}
          <nav className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain touch-pan-y ui-scroll-region px-2 pb-3 space-y-1 [scrollbar-width:thin]" aria-label="Admin sections" tabIndex={0} data-lenis-prevent>
            {menuItems.filter((item) => !item.adminOnly || userRole === "ADMIN").map((item) => (
              <Link 
                key={item.href}
                href={item.href} 
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-accent transition-all text-content-muted hover:text-content-primary group relative overflow-hidden"
                onClick={toggleMobileSidebar}
              >
                <div className="absolute inset-y-2 left-0 w-1 bg-primary rounded-full scale-y-0 group-hover:scale-y-100 transition-transform duration-200"></div>
                <item.icon className="w-5 h-5 shrink-0" />
                <span className="text-sm font-medium">{item.label}</span>
                <ChevronRight className="ml-auto w-4 h-4 opacity-20 group-hover:opacity-60 transition-opacity" />
              </Link>
            ))}
          </nav>

          {/* Mobile User Profile */}
          <div className="shrink-0 p-2 border-t border-border-subtle bg-surface">
            <div className="flex items-center gap-3 px-2 py-3 mb-2 bg-surface-muted rounded-2xl border border-border-subtle">
              <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-xs font-bold text-primary-foreground shadow-lg">
                {userInitial}
              </div>
              <div className="overflow-hidden">
                <p className="text-sm font-semibold text-content-primary truncate">{userName}</p>
                <p className="text-[10px] text-content-muted truncate uppercase tracking-tight">{userRole}</p>
              </div>
            </div>
            
            <Link 
              href="/"
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-red-500/10 text-content-muted hover:text-error transition-all font-medium text-sm group"
              onClick={toggleMobileSidebar}
            >
              <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
              <span>Back to Site</span>
            </Link>
          </div>
        </div>
      </aside>

      {/* Content margin class for global use */}
      <style jsx global>{`
        .sidebar-expanded {
          width: 16rem; /* 256px */
        }
        .sidebar-collapsed {
          width: 4rem; /* 64px */
        }
        .content-margin-expanded {
          margin-left: 16rem;
        }
        .content-margin-collapsed {
          margin-left: 4rem;
        }
      `}</style>
    </>
  )
}