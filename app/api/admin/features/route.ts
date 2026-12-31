import { NextRequest, NextResponse } from "next/server";
import {
  getFeatureFlagsWithStatus,
  updateFeatureFlag,
  updateMultipleFeatureFlags,
  resetFeatureFlagsToDefaults,
  FeatureFlags,
} from "@/lib/feature-flags";
import { isAdminAuthorized } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const { features, storage } = await getFeatureFlagsWithStatus({
      forceRefresh: true,
    });
    return NextResponse.json(
      {
        success: true,
        features,
        storage,
      },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch features";
    console.error("Admin feature fetch error:", error);
    return NextResponse.json(
      {
        success: false,
        error: message,
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = await req.json();

    // Check if reset action requested
    if (body.action === "reset") {
      const resetFeatures = await resetFeatureFlagsToDefaults();
      return NextResponse.json(
        {
          success: true,
          persisted: true,
          features: resetFeatures,
          message: "Feature flags successfully reset to system defaults",
        },
        { headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    // Single key update: { key: "enablePassThePhone", enabled: false }
    if (body.key && typeof body.enabled === "boolean") {
      const updated = await updateFeatureFlag(
        body.key as keyof FeatureFlags,
        body.enabled
      );
      return NextResponse.json(
        {
          success: true,
          persisted: true,
          features: updated,
          updatedKey: body.key,
          enabled: body.enabled,
        },
        { headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    // Bulk update: { features: { enablePassThePhone: false, ... } }
    if (body.features && typeof body.features === "object") {
      const updated = await updateMultipleFeatureFlags(body.features);
      return NextResponse.json(
        {
          success: true,
          persisted: true,
          features: updated,
        },
        { headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: "Invalid request payload. Expected 'key' and 'enabled' or 'features' object.",
      },
      { status: 400 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to update feature flags";
    console.error("Admin feature update error:", error);
    return NextResponse.json(
      {
        success: false,
        persisted: false,
        error: message,
      },
      { status: 500 }
    );
  }
}
