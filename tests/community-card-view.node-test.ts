import assert from "node:assert/strict";
import test from "node:test";
import {
  buildCommunityCardView,
  formatCompactRelativeTime,
} from "../lib/community-card-view";

const FIXED_NOW = Date.parse("2026-12-07T12:00:00.000Z");

test("normal post with distinct description and 2 photos", () => {
  const vm = buildCommunityCardView({
    title: "Clean PET Bottles",
    description: "Sorted clear bottles ready for morning pickup",
    categoryLabel: "Plastic",
    estimatedWeightKg: 5,
    photos: ["https://cdn.example.com/1.jpg", "https://cdn.example.com/2.jpg"],
    area: "Dhanmondi",
    createdAt: "2026-12-07T10:00:00.000Z",
    ratingAvg: 4.84,
    ratingCount: 12,
    locale: "en",
    nowMs: FIXED_NOW,
  });

  assert.equal(vm.title, "Clean PET Bottles");
  assert.equal(vm.showDescription, true);
  assert.equal(
    vm.description,
    "Sorted clear bottles ready for morning pickup",
  );
  assert.equal(vm.metaLabel, "Plastic · 5 kg");
  assert.equal(vm.areaTimeLabel, "Dhanmondi · 2h");
  assert.equal(vm.ratingLabel, "4.8");
  assert.equal(vm.hasPhoto, true);
  assert.equal(vm.primaryPhoto, "https://cdn.example.com/1.jpg");
  assert.equal(vm.extraPhotoCount, 1);
  assert.equal(vm.extraPhotoBadge, "+1");
});

test("duplicate title and description suppresses description line", () => {
  const vm = buildCommunityCardView({
    title: "Calendar",
    description: "  calendar  ",
    categoryLabel: "E-Waste",
    estimatedWeightKg: 2,
    photos: ["img1.jpg", "img2.jpg"],
    area: "Badda",
    createdAt: "2026-12-07T11:55:00.000Z",
    ratingAvg: 0,
    ratingCount: 0,
    locale: "en",
    nowMs: FIXED_NOW,
  });

  assert.equal(vm.title, "Calendar");
  assert.equal(vm.showDescription, false);
  assert.equal(vm.description, null);
  assert.equal(vm.metaLabel, "E-Waste · 2 kg");
  assert.equal(vm.areaTimeLabel, "Badda · 5m");
  assert.equal(vm.ratingLabel, "New");
  assert.equal(vm.extraPhotoBadge, "+1");
});

test("zero photos returns hasPhoto false and null badge", () => {
  const vm = buildCommunityCardView({
    title: "Clean PET Bottles",
    description: "Sorted clear bottles ready for morning pickup",
    categoryLabel: "Plastic",
    estimatedWeightKg: 5,
    photos: [],
    area: "Mirpur",
    createdAt: "2026-12-06T12:00:00.000Z",
    ratingAvg: 4.5,
    ratingCount: 3,
    locale: "en",
    nowMs: FIXED_NOW,
  });

  assert.equal(vm.hasPhoto, false);
  assert.equal(vm.primaryPhoto, null);
  assert.equal(vm.extraPhotoCount, 0);
  assert.equal(vm.extraPhotoBadge, null);
  assert.equal(vm.areaTimeLabel, "Mirpur · 1d");
});

test("long Bengali strings and Bengali numerals format cleanly", () => {
  const longBnTitle =
    "পুরাতন পরিষ্কার প্লাস্টিকের বোতল ও গৃহস্থালির অপ্রয়োজনীয় সামগ্রী একসাথে বিক্রির জন্য প্রস্তুত";
  const longBnDesc =
    "সকাল আটটা থেকে বারোটার মধ্যে সংগ্রহের জন্য সম্পূর্ণ আলাদা করে রাখা হয়েছে এবং ওজন প্রায় পঁচিশ কেজি";
  const longBnArea = "উত্তর বাড্ডা, স্বাধীনতা সরণি রোড, ঢাকা-১২১২";

  const vm = buildCommunityCardView({
    title: longBnTitle,
    description: longBnDesc,
    categoryLabel: "প্লাস্টিক",
    estimatedWeightKg: 25,
    photos: ["a.jpg", "b.jpg", "c.jpg", "d.jpg"],
    area: longBnArea,
    createdAt: "2026-12-07T11:45:00.000Z",
    ratingAvg: 4.9,
    ratingCount: 18,
    locale: "bn",
    nowMs: FIXED_NOW,
  });

  assert.equal(vm.title, longBnTitle);
  assert.equal(vm.showDescription, true);
  assert.equal(vm.description, longBnDesc);
  assert.equal(vm.metaLabel, "প্লাস্টিক · ২৫ কেজি");
  assert.equal(vm.areaTimeLabel, `${longBnArea} · ১৫মি`);
  assert.equal(vm.ratingLabel, "৪.৯");
  assert.equal(vm.extraPhotoCount, 3);
  assert.equal(vm.extraPhotoBadge, "+৩");
});

test("formatCompactRelativeTime handles invalid dates safely", () => {
  assert.equal(formatCompactRelativeTime("invalid-date", "en", FIXED_NOW), "now");
  assert.equal(formatCompactRelativeTime("invalid-date", "bn", FIXED_NOW), "এখন");
});
