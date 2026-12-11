import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { headlineFontSize } from "../src/lib/layout.ts";

describe("headlineFontSize", () => {
  test("shrinks as the headline gets longer", () => {
    const short = headlineFontSize("नमस्ते दोस्तों");
    const medium = headlineFontSize("क्षत्रिय, श्रेष्ठ, ज्ञान, प्रश्न और बहुत कुछ");
    const long = headlineFontSize("यह एक बहुत लंबा शीर्षक है ".repeat(5));
    assert.ok(short > medium && medium > long, `${short} ${medium} ${long}`);
  });

  test("counts Hindi conjuncts as one character", () => {
    // 8 code points but 3 visible characters
    assert.equal(headlineFontSize("क्षत्रिय"), 140);
  });
});
