// Password login was never backed by a credential field. Use /auth/google.
export default defineEventHandler(() => {
  throw createError({ statusCode: 410, statusMessage: "Sign in with Google" });
});
