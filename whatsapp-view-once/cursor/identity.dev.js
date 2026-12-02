// Simulated viewer for local development. The identity helper imports this file.
// A published app never uses it: the signed Cursor identity header is the only viewer it trusts.
// This viewer is invented. Do not put a real person's name or email here.

export const DEV_VIEWER = {
  sub: "user:dev",
  email: "dev@example.com",
  name: "Dev Viewer",
  teamId: 1,
  teamRole: "admin",
};
