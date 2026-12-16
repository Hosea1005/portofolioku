"use client";

import { twoFactorClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

// Klien browser. Semua request lewat /api/auth, jadi rate limit server ikut berlaku.
export const authClient = createAuthClient({ plugins: [twoFactorClient()] });
