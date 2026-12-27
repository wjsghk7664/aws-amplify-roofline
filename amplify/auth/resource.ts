import { defineAuth } from '@aws-amplify/backend';

/**
 * Email-based Cognito user authentication for personal & team workspaces.
 * Unauthenticated guest access is also permitted for read-only evaluation
 * and local-first sandbox mode.
 */
export const auth = defineAuth({
  loginWith: {
    email: true,
  },
});
