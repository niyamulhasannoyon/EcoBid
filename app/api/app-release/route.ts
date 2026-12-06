import { NextResponse } from "next/server";
import { getLatestAppRelease } from "@/lib/app-release";
import { toApkReleaseSummary } from "@/lib/app-release-shared";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const release = await getLatestAppRelease();
    return NextResponse.json(
      {
        success: true,
        data: {
          release: toApkReleaseSummary(release),
        },
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, max-age=60, s-maxage=60, stale-while-revalidate=300",
        },
      },
    );
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "RELEASE_FETCH_FAILED",
          message: "Unable to check the latest Android APK release.",
        },
      },
      { status: 500 },
    );
  }
}
