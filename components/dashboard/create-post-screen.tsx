"use client";

import { Package, PlusCircle, User as UserIcon, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { CreateWastePostForm } from "@/components/dashboard/create-waste-post-form";
import { MobileAppShell } from "@/components/mobile/app-shell";

type HouseholdNavTab = "community" | "post" | "orders" | "profile";

export function CreatePostScreen() {
  const router = useRouter();

  const handleTabChange = (tab: HouseholdNavTab) => {
    if (tab === "post") return;
    if (tab === "community") {
      router.push("/dashboard/household");
      return;
    }
    router.push(`/dashboard/household?tab=${tab}`);
  };

  return (
    <MobileAppShell<HouseholdNavTab>
      title="New post"
      subtitle="New listing"
      activeTab="post"
      onTabChange={handleTabChange}
      tabs={[
        { id: "community", label: "Community", icon: Users },
        { id: "post", label: "Post", icon: PlusCircle },
        { id: "orders", label: "Orders", icon: Package },
        { id: "profile", label: "Profile", icon: UserIcon },
      ]}
    >
      <CreateWastePostForm />
    </MobileAppShell>
  );
}
