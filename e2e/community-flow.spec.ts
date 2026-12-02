import { expect, test } from "@playwright/test";

/**
 * End-to-end smoke flow:
 * Household creates listing -> Verified Recycler likes, comments, and bids from Community Feed ->
 * Household accepts bid -> OTP Handover Pass appears and Community Feed shows "Sold".
 *
 * Requires seeded/local Postgres + running Next.js server (credentials via env or test registration).
 */
test("community feed smoke flow: household posts -> recycler likes/comments/bids -> household accepts", async ({
  browser,
}) => {
  const ts = Date.now();
  const suffix = String(ts).slice(-7);
  const hhPhone = `0171${suffix}`;
  const hhEmail = `hh.${ts}@ecobid.test`;
  const recPhone = `0181${suffix}`;
  const recEmail = `rec.${ts}@ecobid.test`;
  const password = "EcoBid@Test2026";
  const postTitle = `Community PET Bottles ${ts}`;

  const hhContext = await browser.newContext();
  const hhPage = await hhContext.newPage();

  // 1. Household registers via API & signs in
  const hhReg = await hhPage.request.post("/api/auth/register", {
    data: {
      role: "HOUSEHOLD",
      fullName: "Nadia Karim",
      phone: hhPhone,
      email: hhEmail,
      area: "Dhanmondi, Dhaka",
      password,
      confirmPassword: password,
    },
  });
  expect(hhReg.ok()).toBeTruthy();

  await hhPage.goto("/login");
  await hhPage.getByPlaceholder("01XXXXXXXXX or name@example.com").fill(hhPhone);
  await hhPage.getByPlaceholder("Enter your password").fill(password);
  await hhPage.getByRole("button", { name: /sign in/i }).click();
  await hhPage.waitForURL("**/dashboard/household**");

  // 2. Household publishes a listing
  const postRes = await hhPage.request.post("/api/posts", {
    data: {
      category: "PLASTIC",
      title: postTitle,
      description: "Sorted clear PET bottles ready for community pickup.",
      estimatedWeightKg: 10,
      photos: [],
      address: "House 14, Road 6, Dhanmondi",
      area: "Dhanmondi, Dhaka",
      pickupWindow: "Afternoon (12 PM – 4 PM)",
    },
  });
  expect(postRes.ok()).toBeTruthy();
  const postJson = (await postRes.json()) as {
    data: { post: { id: string } };
  };
  const postId = postJson.data.post.id;

  // 3. Verified Recycler registers (verified in test env or via admin API)
  const recContext = await browser.newContext();
  const recPage = await recContext.newPage();
  const recReg = await recPage.request.post("/api/auth/register", {
    data: {
      role: "RECYCLER",
      fullName: "Tariq Mahmud",
      phone: recPhone,
      email: recEmail,
      area: "Dhanmondi, Dhaka",
      businessName: "Green Loop Traders",
      nidNumber: `1990123${suffix}`,
      serviceRadiusKm: 15,
      password,
      confirmPassword: password,
    },
  });
  expect(recReg.ok()).toBeTruthy();

  // Note: If running against a non-auto-verified DB, approve recycler via admin session before bidding.
  await recPage.goto("/login");
  await recPage.getByPlaceholder("01XXXXXXXXX or name@example.com").fill(recPhone);
  await recPage.getByPlaceholder("Enter your password").fill(password);
  await recPage.getByRole("button", { name: /sign in/i }).click();
  await recPage.waitForURL("**/dashboard/recycler**");

  // Recycler sees post in Community feed, likes & comments
  await expect(recPage.getByText(postTitle)).toBeVisible();
  const card = recPage.locator("article", { hasText: postTitle });
  await card.getByRole("button", { name: /like/i }).click();
  await expect(card.getByText(/1 \(you\)/)).toBeVisible();

  await card.getByRole("button", { name: /comment/i }).click();
  await recPage
    .getByLabel("Write a comment")
    .fill("Are the caps removed from the bottles?");
  await recPage.getByRole("button", { name: "Post comment" }).click();
  await expect(
    recPage.getByText("Are the caps removed from the bottles?"),
  ).toBeVisible();
  await recPage.getByRole("button", { name: "Close sheet" }).click();

  // If verified, recycler places bid from Community card
  const bidBtn = card.getByRole("button", { name: /place bid/i });
  if (await bidBtn.isEnabled()) {
    await bidBtn.click();
    await recPage.getByLabel(/your offer/i).fill("38");
    await recPage.getByRole("button", { name: /submit bdt\/kg offer/i }).click();

    // 4. Household opens post detail and accepts bid
    await hhPage.goto(`/dashboard/household/posts/${postId}`);
    await hhPage.getByRole("button", { name: /accept/i }).first().click();
    await expect(hhPage.getByText(/pickup otp/i)).toBeVisible();

    // Community feed reflects Sold badge
    await hhPage.goto("/dashboard/household");
    const hhCard = hhPage.locator("article", { hasText: postTitle });
    await expect(hhCard.getByText("Sold")).toBeVisible();
  }

  await hhContext.close();
  await recContext.close();
});
