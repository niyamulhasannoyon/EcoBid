"use client";

import { Home, Package, PlusCircle, User as UserIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { CreateWastePostForm } from "@/components/dashboard/create-waste-post-form";
import { MobileAppShell } from "@/components/mobile/app-shell";

type HouseholdNavTab = "home" | "post" | "orders" | "profile";

export function CreatePostScreen() {
  const router = useRouter();

  const handleTabChange = (tab: HouseholdNavTab) => {
    if (tab === "post") return;
    if (tab === "home") {
      router.push("/dashboard/household");
      return;
    }
    router.push(`/dashboard/household?tab=${tab}`);
  };

  return (
    <MobileAppShell<HouseholdNavTab>
      title="New Waste Post"
      subtitle="List recyclables for local ৳/kg bids"
      roleBadge="Seller"
      activeTab="post"
      onTabChange={handleTabChange}
      tabs={[
        { id: "home", label: "Home", icon: Home },
        { id: "post", label: "Post", icon: PlusCircle },
        { id: "orders", label: "Orders", icon: Package },
        { id: "profile", label: "Profile", icon: UserIcon },
      ]}
    >
      <CreateWastePostForm />
    </MobileAppShell>
  );
}
