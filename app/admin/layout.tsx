import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth-server";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";

// Force dynamic rendering for admin routes (uses cookies)
export const dynamic = 'force-dynamic';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Check if user is authenticated
  const session = await getServerSession();

  // proxy.ts only checks the cookie's signature: a session ended elsewhere (logout, "Schimbă parola",
  // password reset) still has a valid cookie, so send the browser to the login page, and back to the page it
  // opened (proxy.ts passes its path) after logging in
  if (!session) {
    const path = (await headers()).get("x-admin-path");
    redirect(`/login?next=${encodeURIComponent(path?.startsWith("/admin") ? path : "/admin")}`);
  }

  return (
    <SidebarProvider defaultOpen={true}>
      <AdminSidebar admin={session.admin} />
      <SidebarInset className="flex flex-col h-screen overflow-hidden">
        <div className="flex flex-1 flex-col overflow-hidden">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}

