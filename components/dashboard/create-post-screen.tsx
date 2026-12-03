"use client";

import { Package, PlusCircle, User as UserIcon, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";
import { CreateWastePostForm } from "@/components/dashboard/create-waste-post-form";
import { useLanguage } from "@/components/i18n/language-provider";
import { MobileAppShell } from "@/components/mobile/app-shell";

type HouseholdNavTab = "community" | "post" | "orders" | "profile";

export function CreatePostScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const { t } = useLanguage();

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
      title={t.household.createPostTitle}
      subtitle={user?.area}
      activeTab="post"
      onTabChange={handleTabChange}
      tabs={[
        { id: "community", label: t.nav.community, icon: Users },
        { id: "post", label: t.nav.post, icon: PlusCircle },
        { id: "orders", label: t.nav.pickups, icon: Package },
        { id: "profile", label: t.nav.profile, icon: UserIcon },
      ]}
    >
      <CreateWastePostForm />
    </MobileAppShell>
  );
}
