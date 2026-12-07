import { NextResponse, type NextRequest } from "next/server";
import {
  createProduct,
  deleteProduct,
  getAdminDashboard,
  setOrderStatus,
  updateProduct,
} from "@/lib/sqlite/database";
import { isAdminSessionValid } from "@/lib/sqlite/admin-auth";

export const runtime = "nodejs";

const orderStatuses = [
  "new",
  "accepted",
  "ready_for_pickup",
  "picked_up",
  "cancelled",
] as const;

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

async function requestBody(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    return body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export function GET(request: NextRequest) {
  if (!isAdminSessionValid(request)) return jsonError("Admin sign-in required.", 401);
  try {
    return NextResponse.json(getAdminDashboard());
  } catch (error) {
    console.error("Could not load the admin dashboard.", error);
    return jsonError("Could not load the admin dashboard.", 500);
  }
}

export async function POST(request: NextRequest) {
  if (!isAdminSessionValid(request)) return jsonError("Admin sign-in required.", 401);
  const body = await requestBody(request);
  if (!body) return jsonError("Send valid product details.", 400);
  if (
    typeof body.name !== "string" ||
    !body.name.trim() ||
    body.name.trim().length > 120 ||
    typeof body.category_id !== "string" ||
    !body.category_id ||
    (body.price !== null &&
      body.price !== undefined &&
      (typeof body.price !== "number" || !Number.isFinite(body.price) || body.price < 0)) ||
    typeof body.size_variant !== "string" ||
    body.size_variant.length > 80 ||
    typeof body.unit !== "string" ||
    body.unit.length > 40 ||
    (body.description !== null &&
      body.description !== undefined &&
      (typeof body.description !== "string" || body.description.length > 500))
  ) {
    return jsonError("Enter valid product details.", 400);
  }
  try {
    const id = createProduct({
      name: body.name.trim(),
      category_id: body.category_id,
      price: typeof body.price === "number" ? body.price : null,
      size_variant: body.size_variant.trim(),
      unit: body.unit.trim() || "piece",
      description:
        typeof body.description === "string" && body.description.trim()
          ? body.description.trim()
          : null,
    });
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    console.error("Could not add the product.", error);
    return jsonError("Could not add the product. Check that the selected category exists.", 400);
  }
}

export async function PATCH(request: NextRequest) {
  if (!isAdminSessionValid(request)) return jsonError("Admin sign-in required.", 401);
  const body = await requestBody(request);
  if (!body) return jsonError("Send valid update details.", 400);
  try {
    const status =
      typeof body.status === "string"
        ? orderStatuses.find((candidate) => candidate === body.status)
        : undefined;
    if (
      body.action === "status" &&
      typeof body.orderId === "string" &&
      status
    ) {
      setOrderStatus(body.orderId, status);
      return NextResponse.json({ updated: true });
    }
    if (
      body.action === "product" &&
      typeof body.productId === "string" &&
      typeof body.name === "string" &&
      body.name.trim().length > 0 &&
      body.name.trim().length <= 120 &&
      (body.price === null ||
        (typeof body.price === "number" && Number.isFinite(body.price) && body.price >= 0)) &&
      typeof body.size_variant === "string" &&
      body.size_variant.length <= 80 &&
      typeof body.in_stock === "boolean"
    ) {
      if (body.in_stock && body.price === null) {
        return jsonError("Set a price before marking a product in stock.", 400);
      }
      updateProduct(body.productId, {
        name: body.name.trim(),
        price: body.price,
        size_variant: body.size_variant.trim(),
        in_stock: body.in_stock,
      });
      return NextResponse.json({ updated: true });
    }
    return jsonError("Enter valid update details.", 400);
  } catch (error) {
    console.error("Could not update the requested record.", error);
    return jsonError(error instanceof Error ? error.message : "Could not save the update.", 400);
  }
}

export async function DELETE(request: NextRequest) {
  if (!isAdminSessionValid(request)) return jsonError("Admin sign-in required.", 401);
  const body = await requestBody(request);
  if (!body || typeof body.productId !== "string") {
    return jsonError("Select a product to delete.", 400);
  }
  try {
    deleteProduct(body.productId);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Could not delete the product.", error);
    return jsonError(error instanceof Error ? error.message : "Could not delete the product.", 400);
  }
}
