export interface DetectedIngredient {
  name: string;
  count: number;
  confidence?: number;
  estimatedValue?: number;
}

// Mobile: the app calls the hosted website, so the API needs an absolute URL.
const apiBaseUrl = process.env.EXPO_PUBLIC_API_URL ?? "https://scraps-one.vercel.app";

export async function fetchDetectedIngredients(
  imageBase64: string,
  // Mobile: no cookies, so the signed-in user's Supabase token goes in the header.
  accessToken: string
): Promise<DetectedIngredient[]> {
  const res = await fetch(`${apiBaseUrl}/api/ingredients/detect`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ imageBase64 }),
  });

  const data = (await res.json()) as {
    ingredients?: unknown;
    labels?: unknown;
    error?: unknown;
  };
  if (!res.ok) {
    const message =
      typeof data.error === "string" ? data.error : "Ingredient detection failed.";
    throw new Error(message);
  }

  if (!Array.isArray(data.ingredients)) {
    return [];
  }

  return data.ingredients
    .filter(
      (value): value is { name: string; count?: number; estimatedValue?: number } =>
        !!value &&
        typeof value === "object" &&
        typeof (value as { name?: unknown }).name === "string"
    )
    .map((value) => ({
      name: value.name,
      count:
        typeof value.count === "number" && Number.isFinite(value.count)
          ? Math.max(1, Math.floor(value.count))
          : 1,
          estimatedValue:
          typeof value.estimatedValue === "number" && Number.isFinite(value.estimatedValue)
            ? value.estimatedValue
            : 0,
    }));
}
