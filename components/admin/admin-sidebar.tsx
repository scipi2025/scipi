"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  FolderKanban,
  Calendar,
  BookOpen,
  Mail,
  LogOut,
  KeyRound,
  Home,
  UserPlus,
  UserCheck,
  MonitorPlay,
  Image as ImageIcon,
  Newspaper,
  Send,
  Activity,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarRail,
} from "@/components/ui/sidebar";
import { ChangePasswordDialog } from "@/components/admin/change-password-dialog";

interface AdminSidebarProps {
  admin: {
    id: string;
    email: string;
    name: string;
  };
}

const navigationItems = [
  {
    title: "Dashboard",
    href: "/admin",
    icon: LayoutDashboard,
  },
  {
    title: "Noutăți",
    href: "/admin/news",
    icon: Newspaper,
  },
  {
    title: "Utilizatori Platformă",
    href: "/admin/users",
    icon: UserCheck,
  },
  {
    title: "Platformă e-learning",
    href: "/admin/platform",
    icon: MonitorPlay,
  },
  {
    title: "Cereri Membri",
    href: "/admin/membership",
    icon: UserPlus,
  },
  {
    title: "Parteneri",
    href: "/admin/partners",
    icon: Users,
  },
  {
    title: "Proiecte",
    href: "/admin/projects",
    icon: FolderKanban,
  },
  {
    title: "Evenimente",
    href: "/admin/events",
    icon: Calendar,
  },
  {
    title: "Resurse",
    href: "/admin/resources",
    icon: BookOpen,
  },
  {
    title: "Mesaje Contact",
    href: "/admin/contact-submissions",
    icon: Mail,
  },
  {
    title: "Abonați Newsletter",
    href: "/admin/newsletter",
    icon: Send,
  },
  {
    title: "Carousel Imagini",
    href: "/admin/carousel",
    icon: ImageIcon,
  },
  {
    title: "Trafic Website",
    href: "/admin/traffic",
    icon: Activity,
  },
];

export function AdminSidebar({ admin }: AdminSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
      });
      router.push("/");
      router.refresh();
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  return (
    <Sidebar collapsible="icon" className="bg-sidebar">
      <SidebarHeader className="bg-sidebar">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground">
              <Link href="/admin">
                <div className="flex aspect-square size-10 items-center justify-center rounded-lg overflow-hidden bg-white p-1">
                  <Image
                    src="/logo_no_bg.png"
                    alt="SCIPI Logo"
                    width={48}
                    height={48}
                    className="object-contain scale-125"
                  />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden">
                  <Image
                    src="/logo_no_bg.png"
                    alt="SCIPI Logo"
                    width={140}
                    height={50}
                    className="h-10 w-auto object-contain"
                  />
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className="bg-sidebar">
        <SidebarGroup>
          <SidebarGroupLabel className="bg-sidebar">Navigare</SidebarGroupLabel>
          <SidebarMenu>
            {navigationItems.map((item) => {
              const isActive = pathname === item.href;
              return (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive}
                    tooltip={item.title}
                    className="text-base h-10"
                  >
                    <Link href={item.href}>
                      <item.icon className="size-5" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="bg-sidebar">
        <div className="px-2 pb-2 text-xs text-sidebar-foreground/70 group-data-[collapsible=icon]:hidden">
          <p className="truncate font-medium">{admin.name}</p>
          <p className="truncate">{admin.email}</p>
        </div>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              className="h-10 text-base bg-blue-500 hover:bg-blue-600 text-white"
            >
              <Link href="/">
                <Home className="size-5" />
                <span>Pagina Publică</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={() => setPasswordDialogOpen(true)}
              tooltip="Schimbă parola"
              className="h-10 text-base text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <KeyRound className="size-5" />
              <span>Schimbă parola</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={handleLogout}
              className="h-10 text-base text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <LogOut className="size-5" />
              <span>Logout</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <ChangePasswordDialog
          email={admin.email}
          open={passwordDialogOpen}
          onOpenChange={setPasswordDialogOpen}
        />
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}

