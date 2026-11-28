import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { categoryLoader } from "../scripts/category-preview.mjs";

const { adminLoginEmail, ADMIN_USERNAME_DOMAIN } = categoryLoader({})("src/lib/admin-path.ts");

test("admin usernames map to the internal auth address; emails pass through", () => {
  assert.equal(adminLoginEmail("  DanielRolim2722007 "), `danielrolim2722007@${ADMIN_USERNAME_DOMAIN}`);
  assert.equal(adminLoginEmail("Pessoa@Exemplo.com"), "pessoa@exemplo.com");
});

test("invalid usernames are rejected before reaching Supabase Auth", () => {
  for (const bad of ["", "ab", "nome com espaço", "x".repeat(65), "a/b", "<script>"]) assert.equal(adminLoginEmail(bad), "", bad);
});

test("the admin login form asks for a username and the action maps it server-side", () => {
  const form = readFileSync(new URL("../src/components/credentials-form.tsx", import.meta.url), "utf8");
  assert.match(form, /Usuário<input name="email" type="text" autoComplete="username"/);
  const action = readFileSync(new URL("../src/app/daniel/olimbo@@/decpro22/actions.ts", import.meta.url), "utf8");
  assert.match(action, /const email = adminLoginEmail\(String\(data\.get\("email"\) \|\| ""\)\);/);
  assert.doesNotMatch(action, /export (async )?function adminLoginEmail/);
});
